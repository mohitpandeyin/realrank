import type { ReactNode } from "react";
import { PublicShell } from "@/components/navigation/Shells";
import { FoundationPage } from "@/components/ui/FoundationPage";

export function PublicInfoPage({
  title,
  description,
  children,
}: Readonly<{ title: string; description: string; children?: ReactNode }>) {
  return (
    <PublicShell>
      <FoundationPage eyebrow="Realrank" title={title} description={description}>
        {children}
      </FoundationPage>
    </PublicShell>
  );
}
