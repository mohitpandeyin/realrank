"use client";

import { MoreHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./DiscoveryHome.module.css";

export function MoreFilters({ children, active }: { children: ReactNode; active: boolean }) {
  const details = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  function close(restore = false) {
    setOpen(false);
    if (restore) summary.current?.focus();
  }
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (!details.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && open) {
        event.preventDefault();
        close(true);
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={details} className={styles.rrMoreFilters} data-active={active} data-open={open}>
      <button
        type="button"
        ref={summary}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        aria-label="More filters"
      >
        <MoreHorizontal size={17} aria-hidden="true" />
        <span>More</span>
      </button>
      {open && (
        <div className={styles.rrMoreIsland} aria-label="More discovery filters">
          <div className={styles.rrIslandHead}>
            <strong>Purpose &amp; specialities</strong>
            <button type="button" aria-label="Close more filters" onClick={() => close(true)}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <div
            className={styles.rrIslandGrid}
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("a")) close();
            }}
          >
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
