import { prisma } from "@/lib/prisma";
import { jsonError, parseId } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const params = await context.params;
  const projectId = parseId(params.projectId, "projectId");
  if (projectId.error) {
    return jsonError(projectId.error);
  }

  const project = await prisma.project.findUnique({ where: { id: projectId.value } });
  if (!project) {
    return jsonError("Project not found.", 404);
  }

  const parameters = await prisma.projectParameter.findMany({
    where: { projectId: projectId.value },
    include: { template: true },
    orderBy: { id: "asc" }
  });

  return NextResponse.json({ data: parameters });
}
