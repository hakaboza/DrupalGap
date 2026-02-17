import { prisma } from "@/lib/prisma";
import { jsonError, parseJsonBody, requireString } from "@/server/api-utils";
import { NextResponse } from "next/server";

export async function GET() {
  const programs = await prisma.program.findMany({
    orderBy: { id: "asc" }
  });
  return NextResponse.json({ data: programs });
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
    const program = await prisma.program.create({
      data: {
        name: name.value,
        code: typeof code === "string" ? code.trim() : null
      }
    });
    return NextResponse.json({ data: program }, { status: 201 });
  } catch {
    return jsonError("Unable to create program. Ensure code is unique.", 400);
  }
}
