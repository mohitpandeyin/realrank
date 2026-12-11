"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { HelpCircle } from "lucide-react";
import Link from "next/link";

import styles from "./Shells.module.css";

type HelpMenuProps = {
  context?: "public" | "owner";
  iconOnly?: boolean;
  reportType?: "listing" | "content";
};

export function HelpMenu({ context = "public", iconOnly, reportType }: HelpMenuProps) {
  const help = context === "owner" ? "/help?context=owner" : "/help";
  const report = `/help?context=${context}&intent=report${reportType ? "&type=" + reportType : ""}#rr-report-issue`;

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={iconOnly ? styles.rrIconLink : styles.rrHelpLink}
        aria-label="Help"
      >
        <HelpCircle aria-hidden="true" size={iconOnly ? 20 : 18} />
        {iconOnly ? null : <span>Help</span>}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={styles.rrHelpMenu}
          align="end"
          sideOffset={8}
          collisionPadding={14}
        >
          <DropdownMenu.Item className={styles.rrHelpMenuItem} asChild>
            <Link href={`${help}#rr-help-topics`}>Get help</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item className={styles.rrHelpMenuItem} asChild>
            <Link href={report}>Report an issue</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item className={styles.rrHelpMenuItem} asChild>
            <Link href="/ranking-policy">Ranking policy</Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
