import type { Metadata } from "next";
import { connection } from "next/server";

import { FoundationPage } from "@/components/ui/FoundationPage";
import { AccessForm } from "@/features/staff/AccessForm";
import { staffAuthConfigured } from "@/server/auth/staff";

export const metadata: Metadata = { title: "Admin access" };

export default async function AdminAccessPage() {
  await connection();
  const enabled = staffAuthConfigured();
  return (
    <FoundationPage
      eyebrow="Restricted access"
      title="Realrank operations"
      description={
        enabled
          ? "Sign in with your staff account and authenticator."
          : "Staff sign-in is unavailable in this environment."
      }
    >
      {enabled && <AccessForm />}
    </FoundationPage>
  );
}
