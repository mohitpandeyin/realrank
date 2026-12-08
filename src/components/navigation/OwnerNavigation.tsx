"use client";

import { BarChart3, ChartNoAxesColumn, CircleUserRound, Home, IdCard } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import styles from "./Shells.module.css";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/manage", label: "Profile", icon: IdCard },
  { href: "/manage#realrank-index", label: "Position", icon: ChartNoAxesColumn },
  { href: "/manage/insights", label: "Insights", icon: BarChart3 },
  { href: "/manage?panel=account", label: "Account", icon: CircleUserRound },
] as const;

export function OwnerNavigation() {
  const pathname = usePathname();

  return (
    <nav className={styles.rrOwnerNavigation} aria-label="Owner navigation">
      <div className={styles.rrOwnerNavItems}>
        {items.map(({ href, label, icon: Icon }) => (
          <Link href={href} key={label} aria-current={pathname === href ? "page" : undefined}>
            <Icon aria-hidden="true" size={18} />
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
