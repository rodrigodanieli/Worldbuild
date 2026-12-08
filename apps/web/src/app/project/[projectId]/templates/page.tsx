import React from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { evaluateProjectAccess } from "@/lib/permissions";
import { ProjectHeader } from "@/components/layout/ProjectHeader";
import { TemplatesManagerClient } from "@/components/templates/TemplatesManagerClient";

export const dynamic = "force-dynamic";

interface ProjectTemplatesPageProps {
  params: Promise<{ projectId: string }>;
}

export default async function ProjectTemplatesPage({
  params,
}: ProjectTemplatesPageProps): Promise<React.JSX.Element> {
  const { projectId } = await params;
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  const project = await prisma.world.findUnique({
    where: { id: projectId },
    include: {
      shares: true,
      cardTags: {
        include: {
          templates: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const access = evaluateProjectAccess(currentUser, project);
  if (!access.hasAccess) {
    notFound();
  }

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#090b10]">
      <ProjectHeader
        projectId={project.id}
        projectName={project.name}
        user={currentUser}
      />
      <TemplatesManagerClient
        projectId={project.id}
        projectName={project.name}
        initialTags={project.cardTags}
        canEdit={access.canEdit}
      />
    </div>
  );
}
