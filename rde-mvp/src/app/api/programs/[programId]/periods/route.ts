import { PeriodType } from "@prisma/client";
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

  const periods = await prisma.period.findMany({
    where: { programId: programId.value },
    orderBy: { startDate: "asc" }
  });

  return NextResponse.json({ data: periods });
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

  const periodType = parsedBody.data.periodType;
  if (periodType !== PeriodType.weekly && periodType !== PeriodType.monthly) {
    return jsonError("periodType must be either 'weekly' or 'monthly'.");
  }

  const startDateRaw = parsedBody.data.startDate;
  const endDateRaw = parsedBody.data.endDate;

  if (typeof startDateRaw !== "string" || typeof endDateRaw !== "string") {
    return jsonError("startDate and endDate are required as ISO date strings.");
  }

  const startDate = new Date(startDateRaw);
  const endDate = new Date(endDateRaw);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return jsonError("startDate and endDate must be valid ISO date strings.");
  }

  if (endDate < startDate) {
    return jsonError("endDate must be greater than or equal to startDate.");
  }

  try {
    const period = await prisma.period.create({
      data: {
        programId: programId.value,
        name: name.value,
        periodType,
        startDate,
        endDate
      }
    });

    return NextResponse.json({ data: period }, { status: 201 });
  } catch {
    return jsonError("Unable to create period. Ensure period name is unique within the program.", 400);
  }
}
