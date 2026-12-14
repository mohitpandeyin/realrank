import { DiscoveryCityMenu } from "@/features/discovery/DiscoveryCityMenu";
import type { LiveCityOption } from "@/features/discovery/city-preference";
import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand/BrandLogo";

import { HelpMenu } from "./HelpMenu.client";
import { OwnerNavigation } from "./OwnerNavigation";
import styles from "./Shells.module.css";

type ShellProps = Readonly<{ children: ReactNode }>;

export function PublicShell({
  children,
  home = false,
  profile = false,
  currentCity = { slug: "indore", name: "Indore" },
  cities = [],
  contentReport = false,
}: ShellProps & {
  home?: boolean;
  profile?: boolean;
  currentCity?: LiveCityOption;
  cities?: LiveCityOption[];
  contentReport?: boolean;
}) {
  return (
    <div className={profile ? styles.rrProfileShell : styles.rrAppShell}>
      <header className={home ? styles.rrHomeHeader : styles.rrStickyHeader}>
        <nav className={styles.rrHeaderInner} aria-label="Public navigation">
          <BrandLogo />
          <div className={styles.rrHeaderActions}>
            {home ? <Link href="#realrank-index">Categories</Link> : null}
            {!profile && (
              <Link className={styles.rrHowLink} href="/how-it-works">
                How it works
              </Link>
            )}
            {home ? (
              <>
                <Link className={styles.rrLoginLink} href="/access">
                  Login
                </Link>
                <DiscoveryCityMenu current={currentCity} cities={cities} />
              </>
            ) : (
              <>
                {profile && (
                  <Link className={styles.rrBrowseLink} href="/">
                    Browse index
                  </Link>
                )}
                <HelpMenu
                  reportType={contentReport ? "content" : profile ? "listing" : undefined}
                />
              </>
            )}
          </div>
        </nav>
      </header>
      <main className={styles.rrMain}>{children}</main>
      <footer className={`${styles.rrFooter} ${home ? styles.rrDiscoveryFooter : ""}`}>
        <div className={styles.rrFooterInner}>
          {home ? (
            <div className={styles.rrDiscoveryFooterBrand}>
              <strong>Realrank © 2026</strong>
              <span>Real estate discovery index.</span>
            </div>
          ) : (
            <span>© 2026 Realrank</span>
          )}
          <nav aria-label="Legal">
            {home && <Link href="/how-it-works">How it works</Link>}
            <Link href="/ranking-policy">Ranking Policy</Link>
            {home && <Link href="/help#rr-help-topics">FAQ</Link>}
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/refund-policy">Refund Policy</Link>
            {home ? (
              <Link href="/help#rr-report-issue">Contact</Link>
            ) : (
              <Link href="/help">Support</Link>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function TransactionShell({ children }: ShellProps) {
  return (
    <div className={styles.rrAppShell}>
      <header className={styles.rrStickyHeader}>
        <nav className={styles.rrHeaderInner} aria-label="Transaction navigation">
          <BrandLogo />
          <HelpMenu iconOnly />
        </nav>
      </header>
      <main className={styles.rrFocusedMain}>{children}</main>
      <footer className={styles.rrFooter}>
        <div className={styles.rrFooterInner}>
          <span>© 2026 Realrank</span>
          <nav aria-label="Legal">
            <Link href="/ranking-policy">Ranking Policy</Link>
            <Link href="/refund-policy">Refund Policy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/help">Support</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function OwnerShell({ children }: ShellProps) {
  return (
    <div className={styles.rrOwnerShell}>
      <header className={styles.rrStickyHeader}>
        <nav className={styles.rrHeaderInner} aria-label="Owner header">
          <BrandLogo />
          <HelpMenu context="owner" />
        </nav>
      </header>
      <main className={styles.rrOwnerMain}>{children}</main>
      <OwnerNavigation />
    </div>
  );
}

export function AdminShell({ children }: ShellProps) {
  return (
    <div className={styles.rrAppShell}>
      <header className={styles.rrStickyHeader}>
        <nav className={styles.rrHeaderInner} aria-label="Admin navigation">
          <BrandLogo />
          <span className={styles.rrInternalLabel}>Internal operations</span>
        </nav>
      </header>
      <main className={styles.rrAdminMain}>{children}</main>
    </div>
  );
}
