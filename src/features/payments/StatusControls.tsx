"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function StatusControls({
  orderReference,
  pending,
}: Readonly<{
  orderReference: string;
  pending: boolean;
}>) {
  const router = useRouter();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!pending) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 5_000);
    const timeout = window.setTimeout(() => window.clearInterval(interval), 60_000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [pending, router]);

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(orderReference);
      setNotice("Order number copied.");
    } catch {
      setNotice("Select the order number to copy it manually.");
    }
  }

  return (
    <div>
      <p>
        Order number <code>{orderReference}</code>{" "}
        <button type="button" onClick={copyReference}>
          Copy
        </button>
      </p>
      <span role="status">{notice}</span>
      {pending && (
        <button type="button" onClick={() => router.refresh()}>
          Check status
        </button>
      )}
    </div>
  );
}
