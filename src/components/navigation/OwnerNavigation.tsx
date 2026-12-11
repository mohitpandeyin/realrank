"use client";

import { BarChart3, ChartNoAxesColumn, CircleUserRound, Home, IdCard, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { signOutOwner } from "@/features/auth/sign-in-actions";

import styles from "./Shells.module.css";

export function OwnerNavigation() {
  const pathname = usePathname();
  const params = useSearchParams();
  const listing = params.get("listing");
  const query = listing ? `?listing=${encodeURIComponent(listing)}` : "";
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState("");
  useEffect(() => {
    const update = () => setAnchor(window.location.hash);
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [pathname, listing]);
  const active =
    pathname === "/manage/insights"
      ? "Insights"
      : pathname === "/manage"
        ? anchor === "#realrank-index"
          ? "Position"
          : "Profile"
        : "";
  const items = [
    { href: "/", label: "Home", icon: Home },
    { href: `/manage${query}`, label: "Profile", icon: IdCard },
    { href: `/manage${query}#realrank-index`, label: "Position", icon: ChartNoAxesColumn },
    { href: `/manage/insights${query}`, label: "Insights", icon: BarChart3 },
  ];

  return (
    <>
      <nav className={styles.rrOwnerNavigation} aria-label="Owner navigation">
        <div className={styles.rrOwnerNavItems}>
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              href={href}
              key={label}
              aria-current={active === label ? "page" : undefined}
              onClick={() => setAnchor(label === "Position" ? "#realrank-index" : "")}
            >
              <Icon aria-hidden="true" size={20} />
              <span>{label}</span>
            </Link>
          ))}
          <button ref={trigger} type="button" onClick={() => dialog.current?.showModal()}>
            <CircleUserRound size={20} aria-hidden="true" />
            <span>Account</span>
          </button>
        </div>
      </nav>
      <dialog
        ref={dialog}
        className={styles.rrAccountDialog}
        aria-labelledby="rr-account-heading"
        onClose={() => trigger.current?.focus()}
      >
        <div className={styles.rrAccountHeading}>
          <h2 id="rr-account-heading">Account</h2>
          <button
            className={styles.rrDialogClose}
            type="button"
            aria-label="Close account"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <p>Your owner account is linked to your verified mobile number.</p>
        <Link
          href="/help?context=owner&type=account#rr-report-issue"
          onClick={() => dialog.current?.close()}
        >
          Manage owner number →
        </Link>
        <form action={signOutOwner}>
          <Button type="submit">Sign out</Button>
        </form>
      </dialog>
    </>
  );
}
