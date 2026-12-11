import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { getDatabase } from "@/server/db/client";
import { decideStaff, teamMember, teamMembers, teamActivity } from "@/server/db/queries/staff-team";
import { staffAccount, staffAccessRequestMessage } from "@/server/auth/staff";

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "enforces the staff lifecycle and invalidates old sessions",
  async () => {
    const db = getDatabase();
    const accounts = (
      await db.execute<{
        id: string;
        auth_user_id: string;
      }>(sql`INSERT INTO staff_accounts(auth_user_id,email,role,status) VALUES
    (gen_random_uuid(),'qa-team-admin@example.test','administrator','ACTIVE'),
    (gen_random_uuid(),'qa-team-pending@example.test','reviewer','PENDING'),
    (gen_random_uuid(),'qa-team-finance@example.test','finance','ACTIVE') RETURNING id,auth_user_id`)
    ).rows;
    const admin = accounts[0].id,
      target = accounts[1].id,
      finance = accounts[2].id;
    const current = async () => (await teamMember(admin, target))!;
    const decision = async (
      action: Parameters<typeof decideStaff>[3],
      role: Parameters<typeof decideStaff>[4],
      reason = "QA",
    ) => decideStaff(admin, target, (await current()).updated, action, role, reason);
    expect((await teamMembers(admin, "qa-team-pending", 1)).map((m) => m.id)).toEqual([target]);
    expect(await teamMember(finance, target)).toBeNull();
    expect(
      await decideStaff(finance, target, (await current()).updated, "APPROVE", "finance", "QA"),
    ).toBe(false);
    expect(
      await decideStaff(
        admin,
        admin,
        (await teamMember(admin, admin))!.updated,
        "DISABLE",
        "administrator",
        "QA",
      ),
    ).toBe(false);
    expect(await decision("APPROVE", "finance", " ")).toBe(false);
    const stale = (await current()).updated;
    expect(await decision("REQUEST_INFO", "reviewer", "Please identify your team.")).toBe(true);
    expect(await staffAccessRequestMessage(target)).toBe("Please identify your team.");
    expect(await decideStaff(admin, target, stale, "APPROVE", "finance", "Stale")).toBe(false);
    expect(await decision("APPROVE", "finance")).toBe(true);
    expect(await staffAccessRequestMessage(target)).toBeNull();
    expect(await staffAccount(accounts[1].auth_user_id, 1)).toBeNull();
    expect(await staffAccount(accounts[1].auth_user_id)).toMatchObject({
      role: "finance",
      status: "ACTIVE",
    });
    expect(await decision("CHANGE_ROLE", "reviewer")).toBe(true);
    expect(await decision("DISABLE", "reviewer")).toBe(true);
    expect(await staffAccount(accounts[1].auth_user_id)).toMatchObject({ status: "DISABLED" });
    expect(await decision("REACTIVATE", "reviewer")).toBe(true);
    expect(await staffAccount(accounts[1].auth_user_id, 1)).toBeNull();
    expect(await decision("REQUIRE_SIGN_IN", "reviewer")).toBe(true);
    expect((await teamActivity(admin, target)).map((a) => a.action)).toEqual([
      "REQUIRE_SIGN_IN",
      "REACTIVATE",
      "DISABLE",
      "CHANGE_ROLE",
      "APPROVE",
      "REQUEST_INFO",
    ]);
    await expect(
      db.execute(sql`DELETE FROM staff_access_decisions WHERE staff_id=${target}::uuid`),
    ).rejects.toThrow();
  },
);
