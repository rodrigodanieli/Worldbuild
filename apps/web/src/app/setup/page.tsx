import React from "react";
import { redirect } from "next/navigation";
import { getSystemSetupState } from "@/lib/setup";
import { InitialSetupClient } from "@/components/setup/InitialSetupClient";

export const dynamic = "force-dynamic";

export default async function SetupPage(): Promise<React.JSX.Element> {
  const state = await getSystemSetupState();

  // Exclusivo para o primeiro deploy: se já existir administrador configurado,
  // redireciona imediatamente para a raiz / login e impede acesso à tela de setup.
  if (!state.needsSetup) {
    redirect("/");
  }

  return <InitialSetupClient />;
}
