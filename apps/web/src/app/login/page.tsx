import React from "react";
import { redirect } from "next/navigation";
import { getSystemSetupState } from "@/lib/setup";
import { getCurrentUser } from "@/lib/auth";
import { LoginClient } from "@/components/auth/LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage(): Promise<React.JSX.Element> {
  const setupState = await getSystemSetupState();

  // No primeiro deploy (sem administrador criado), redireciona automaticamente para /setup
  if (setupState.needsSetup) {
    redirect("/setup");
  }

  const currentUser = await getCurrentUser();
  if (currentUser) {
    redirect("/");
  }

  return (
    <LoginClient
      siteName={setupState.siteName}
      siteSubtitle={setupState.siteSubtitle}
      allowRegistration={setupState.allowRegistration}
    />
  );
}
