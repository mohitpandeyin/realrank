import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { signOutStaff } from "@/features/staff/actions";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";

export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  return (
    <>
      <nav aria-label="Staff navigation" className={styles.jump}>
        <Link href="/admin/support">Support</Link>
        {staff.role === "administrator" && <Link href="/admin/team">Team</Link>}
        <form action={signOutStaff}>
          <Button variant="outline" type="submit">
            Sign out
          </Button>
        </form>
      </nav>
      {children}
    </>
  );
}
