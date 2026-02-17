import { ProjectParameterStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, parseId } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ projectId: string; projectParameterId: string }>;
};

export async function PATCH(_request: Request, context: RouteContext) {
  const params = await context.params;

  const projectId = parseId(params.projectId, "projectId");
  if (projectId.error) {
    return jsonError(projectId.error);
  }

  const projectParameterId = parseId(params.projectParameterId, "projectParameterId");
  if (projectParameterId.error) {
    return jsonError(projectParameterId.error);
  }

  const projectParameter = await prisma.projectParameter.findFirst({
    where: {
      id: projectParameterId.value,
      projectId: projectId.value
    }
  });

  if (!projectParameter) {
    return jsonError("Project parameter not found for this project.", 404);
  }

  const updated = await prisma.projectParameter.update({
    where: { id: projectParameterId.value },
    data: {
      status:
        projectParameter.status === ProjectParameterStatus.active
          ? ProjectParameterStatus.disabled
          : ProjectParameterStatus.active
    }
  });

  return NextResponse.json({ data: updated });
}
