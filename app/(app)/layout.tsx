import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { getSections } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const sections = await getSections();
  return (
    <AppShell
      user={{
        id: user.id,
        displayName: user.displayName,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      }}
      sections={sections.map((s) => ({ slug: s.slug, name: s.name, icon: s.icon }))}
    >
      {children}
    </AppShell>
  );
}
