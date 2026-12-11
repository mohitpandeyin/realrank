"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { signOutStaff } from "@/features/staff/actions";
import styles from "@/features/support/Support.module.css";

export function StaffNavigation({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav className={styles.staffNav} aria-label="Staff navigation">
      <div>
        {items.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={
              pathname === href ||
              (href !== "/admin" && pathname.startsWith(href + "/")) ||
              (href === "/admin" && pathname.startsWith("/admin/review/"))
                ? "page"
                : undefined
            }
          >
            {label}
          </Link>
        ))}
      </div>
      <form action={signOutStaff}>
        <Button type="submit">Sign out</Button>
      </form>
    </nav>
  );
}
