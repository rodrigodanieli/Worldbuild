import React from "react";
import { AcceptInviteClient } from "@/components/auth/AcceptInviteClient";

export const dynamic = "force-dynamic";

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: InvitePageProps): Promise<React.JSX.Element> {
  const { token } = await params;
  return <AcceptInviteClient token={token} />;
}
