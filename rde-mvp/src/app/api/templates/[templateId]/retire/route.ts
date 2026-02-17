import { TemplateStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, parseId } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ templateId: string }>;
};

export async function PATCH(_request: Request, context: RouteContext) {
  const params = await context.params;
  const templateId = parseId(params.templateId, "templateId");
  if (templateId.error) {
    return jsonError(templateId.error);
  }

  const template = await prisma.parameterTemplate.findUnique({ where: { id: templateId.value } });
  if (!template) {
    return jsonError("Template not found.", 404);
  }

  const updated = await prisma.parameterTemplate.update({
    where: { id: templateId.value },
    data: { status: TemplateStatus.retired }
  });

  return NextResponse.json({ data: updated });
}
