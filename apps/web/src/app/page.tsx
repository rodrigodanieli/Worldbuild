import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSystemSetupState } from "@/lib/setup";
import { isPlatformAdmin } from "@/lib/permissions";
import { prisma } from "@worldbuild/database";
import { ProjectsDashboard, ProjectItem } from "@/components/projects/ProjectsDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage(): Promise<React.JSX.Element> {
  const setupState = await getSystemSetupState();
  if (setupState.needsSetup) {
    redirect("/setup");
  }

  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  const userProjects = await prisma.world.findMany({
    where: isPlatformAdmin(currentUser)
      ? {}
      : {
          OR: [
            { ownerId: currentUser.id },
            {
              shares: {
                some: {
                  OR: [
                    { sharedWithEmail: currentUser.email },
                    { sharedWithUserId: currentUser.id },
                  ],
                },
              },
            },
          ],
        },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      _count: {
        select: {
          pages: true,
          maps: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <ProjectsDashboard
      user={currentUser}
      initialProjects={userProjects as unknown as ProjectItem[]}
    />
  );
}
