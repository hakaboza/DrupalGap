import { ParameterType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, parseId, parseJsonBody, requireString } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ programId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const params = await context.params;
  const programId = parseId(params.programId, "programId");
  if (programId.error) {
    return jsonError(programId.error);
  }

  const templates = await prisma.parameterTemplate.findMany({
    where: { programId: programId.value },
    orderBy: { id: "asc" }
  });

  return NextResponse.json({ data: templates });
}

export async function POST(request: Request, context: RouteContext) {
  const params = await context.params;
  const programId = parseId(params.programId, "programId");
  if (programId.error) {
    return jsonError(programId.error);
  }

  const program = await prisma.program.findUnique({ where: { id: programId.value } });
  if (!program) {
    return jsonError("Program not found.", 404);
  }

  const parsedBody = await parseJsonBody(request);
  if (parsedBody.error) {
    return jsonError(parsedBody.error);
  }

  const name = requireString(parsedBody.data.name, "name");
  if (name.error) {
    return jsonError(name.error);
  }

  const key = requireString(parsedBody.data.key, "key");
  if (key.error) {
    return jsonError(key.error);
  }

  const parameterType = parsedBody.data.parameterType;
  if (parameterType !== ParameterType.performance && parameterType !== ParameterType.stoppage) {
    return jsonError("parameterType must be either 'performance' or 'stoppage'.");
  }

  const description = parsedBody.data.description;
  if (description !== undefined && typeof description !== "string") {
    return jsonError("description must be a string when provided.");
  }

  try {
    const template = await prisma.parameterTemplate.create({
      data: {
        programId: programId.value,
        name: name.value,
        key: key.value,
        parameterType,
        description: typeof description === "string" ? description : null
      }
    });

    return NextResponse.json({ data: template }, { status: 201 });
  } catch {
    return jsonError("Unable to create template. Ensure key is unique within the program.", 400);
  }
}
