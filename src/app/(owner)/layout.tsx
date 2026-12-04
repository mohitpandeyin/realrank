import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { OwnerShell } from "@/components/navigation/Shells";

import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { isPaymentToken } from "@/server/payments/session-token";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function OwnerLayout({ children }: Readonly<{ children: ReactNode }>) {
  const token = (await cookies()).get(ownerCookie)?.value;
  if (!isPaymentToken(token) || !(await readOwnerSession(token))) redirect("/access");
  return <OwnerShell>{children}</OwnerShell>;
}
