import { prisma } from "@/lib/prisma";
import { jsonError, parseJsonBody, requireString } from "@/server/api-utils";
import { NextResponse } from "next/server";

export async function GET() {
  const projects = await prisma.project.findMany({
    orderBy: { id: "asc" }
  });
  return NextResponse.json({ data: projects });
}

export async function POST(request: Request) {
  const parsedBody = await parseJsonBody(request);
  if (parsedBody.error) {
    return jsonError(parsedBody.error);
  }

  const name = requireString(parsedBody.data.name, "name");
  if (name.error) {
    return jsonError(name.error);
  }

  const code = parsedBody.data.code;
  if (code !== undefined && (typeof code !== "string" || code.trim().length === 0)) {
    return jsonError("code must be a non-empty string when provided.");
  }

  try {
    const project = await prisma.project.create({
      data: {
        name: name.value,
        code: typeof code === "string" ? code.trim() : null
      }
    });
    return NextResponse.json({ data: project }, { status: 201 });
  } catch {
    return jsonError("Unable to create project. Ensure code is unique.", 400);
  }
}
