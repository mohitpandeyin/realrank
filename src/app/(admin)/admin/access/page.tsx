import type { Metadata } from "next";

import { FoundationPage } from "@/components/ui/FoundationPage";
import { AccessForm } from "@/features/staff/AccessForm";
import { staffAuthConfigured } from "@/server/auth/staff";

export const metadata: Metadata = { title: "Admin access" };

export default function AdminAccessPage() {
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
