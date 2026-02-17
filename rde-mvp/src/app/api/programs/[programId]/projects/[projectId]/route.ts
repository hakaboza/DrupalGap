import { prisma } from "@/lib/prisma";
import { jsonError, parseId } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ programId: string; projectId: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const params = await context.params;
  const programId = parseId(params.programId, "programId");
  if (programId.error) {
    return jsonError(programId.error);
  }

  const projectId = parseId(params.projectId, "projectId");
  if (projectId.error) {
    return jsonError(projectId.error);
  }

  const [program, project] = await Promise.all([
    prisma.program.findUnique({ where: { id: programId.value } }),
    prisma.project.findUnique({ where: { id: projectId.value } })
  ]);

  if (!program) {
    return jsonError("Program not found.", 404);
  }
  if (!project) {
    return jsonError("Project not found.", 404);
  }

  try {
    const assignment = await prisma.programProject.create({
      data: {
        programId: programId.value,
        projectId: projectId.value
      }
    });
    return NextResponse.json({ data: assignment }, { status: 201 });
  } catch {
    return jsonError("Project is already assigned to this program.", 400);
  }
}
