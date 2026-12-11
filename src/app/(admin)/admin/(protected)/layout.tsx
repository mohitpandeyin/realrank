import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { StaffNavigation } from "@/components/navigation/StaffNavigation";
import { can } from "@/features/auth/policy";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";

export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  const items = [];
  if (can(staff.role, "moderation:manage"))
    items.push({ href: "/admin", label: "Queue" }, { href: "/admin/entities", label: "Entities" });
  if (can(staff.role, "payment:reconcile"))
    items.push({ href: "/admin/payments", label: "Payments" });
  if (can(staff.role, "moderation:manage")) items.push({ href: "/admin/cities", label: "Cities" });
  items.push({ href: "/admin/support", label: "Support" });
  if (staff.role === "administrator") items.push({ href: "/admin/team", label: "Team" });
  return (
    <div className={styles.staffShell}>
      <StaffNavigation items={items} />
      {children}
    </div>
  );
}
