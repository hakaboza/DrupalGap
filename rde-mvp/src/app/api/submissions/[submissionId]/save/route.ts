import { ParameterType, SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  parseId,
  parseJsonBody,
  parseOptionalBoolean,
  parseOptionalInteger,
  parseOptionalNumber
} from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ submissionId: string }>;
};

type SaveValuePayload = {
  projectParameterId: unknown;
  plannedValue?: unknown;
  actualValue?: unknown;
  executedQty?: unknown;
  remainingQty?: unknown;
  percentComplete?: unknown;
  crewCount?: unknown;
  stoppageCount?: unknown;
  downtimeHoursTotal?: unknown;
  isApplicable?: unknown;
};

type NormalizedRow = {
  rowIndex: number;
  projectParameterId: number;
  plannedValue: number | null;
  actualValue: number | null;
  executedQty: number | null;
  remainingQty: number | null;
  percentComplete: number | null;
  crewCount: number | null;
  stoppageCount: number | null;
  downtimeHoursTotal: number | null;
  isApplicable: boolean | null;
};

type RowValidationError = {
  rowIndex: number;
  projectParameterId: number | null;
  errors: string[];
};

export async function POST(request: Request, context: RouteContext) {
  const params = await context.params;
  const submissionId = parseId(params.submissionId, "submissionId");
  if (submissionId.error) return jsonError(submissionId.error);

  const submission = await prisma.periodSubmission.findUnique({
    where: { id: submissionId.value }
  });

  if (!submission) {
    return jsonError("Submission not found.", 404);
  }

  if (submission.status === SubmissionStatus.locked) {
    return jsonError("Cannot save a locked submission.", 400);
  }

  const parsedBody = await parseJsonBody(request);
  if (parsedBody.error) return jsonError(parsedBody.error);

  const rawValues = parsedBody.data.values;
  if (!Array.isArray(rawValues) || rawValues.length === 0) {
    return jsonError("values is required and must be a non-empty array.");
  }

  const seenIds = new Set<number>();
  const normalized: NormalizedRow[] = [];
  const rowErrors: RowValidationError[] = [];

  for (let i = 0; i < rawValues.length; i += 1) {
    const row = rawValues[i] as SaveValuePayload;
    const errors: string[] = [];

    const id = parseId(String(row.projectParameterId), `values[${i}].projectParameterId`);
    let parsedId: number | null = null;
    if (id.error) {
      errors.push(id.error);
    } else {
      parsedId = id.value;
      if (seenIds.has(id.value)) {
        errors.push(`Duplicate projectParameterId found in values: ${id.value}.`);
      }
      seenIds.add(id.value);
    }

    const plannedValue = parseOptionalNumber(row.plannedValue, `values[${i}].plannedValue`);
    if (plannedValue.error) errors.push(plannedValue.error);
    const actualValue = parseOptionalNumber(row.actualValue, `values[${i}].actualValue`);
    if (actualValue.error) errors.push(actualValue.error);
    const executedQty = parseOptionalNumber(row.executedQty, `values[${i}].executedQty`);
    if (executedQty.error) errors.push(executedQty.error);
    const remainingQty = parseOptionalNumber(row.remainingQty, `values[${i}].remainingQty`);
    if (remainingQty.error) errors.push(remainingQty.error);
    const percentComplete = parseOptionalNumber(row.percentComplete, `values[${i}].percentComplete`);
    if (percentComplete.error) errors.push(percentComplete.error);
    const crewCount = parseOptionalInteger(row.crewCount, `values[${i}].crewCount`);
    if (crewCount.error) errors.push(crewCount.error);
    const stoppageCount = parseOptionalInteger(row.stoppageCount, `values[${i}].stoppageCount`);
    if (stoppageCount.error) errors.push(stoppageCount.error);
    const downtimeHoursTotal = parseOptionalNumber(row.downtimeHoursTotal, `values[${i}].downtimeHoursTotal`);
    if (downtimeHoursTotal.error) errors.push(downtimeHoursTotal.error);
    const isApplicable = parseOptionalBoolean(row.isApplicable, `values[${i}].isApplicable`);
    if (isApplicable.error) errors.push(isApplicable.error);

    if (errors.length > 0 || parsedId === null) {
      rowErrors.push({ rowIndex: i, projectParameterId: parsedId, errors });
      continue;
    }

    normalized.push({
      rowIndex: i,
      projectParameterId: parsedId,
      plannedValue: plannedValue.value,
      actualValue: actualValue.value,
      executedQty: executedQty.value,
      remainingQty: remainingQty.value,
      percentComplete: percentComplete.value,
      crewCount: crewCount.value,
      stoppageCount: stoppageCount.value,
      downtimeHoursTotal: downtimeHoursTotal.value,
      isApplicable: isApplicable.value
    });
  }

  if (rowErrors.length > 0) {
    return NextResponse.json(
      {
        message: "Validation failed for one or more rows.",
        errors: rowErrors
      },
      { status: 400 }
    );
  }

  const projectParameters = await prisma.projectParameter.findMany({
    where: {
      id: { in: normalized.map((item) => item.projectParameterId) }
    },
    include: {
      template: {
        select: { parameterType: true }
      }
    }
  });

  if (projectParameters.length !== normalized.length) {
    return jsonError("One or more projectParameterId values do not exist.");
  }

  const projectParameterById = new Map(projectParameters.map((item) => [item.id, item]));

  const invalidProjectLink = projectParameters.find((item) => item.projectId !== submission.projectId);
  if (invalidProjectLink) {
    return jsonError("All projectParameterId values must belong to the submission project.");
  }

  const existingValues = await prisma.submissionParameterValue.findMany({
    where: {
      submissionId: submission.id,
      projectParameterId: { in: normalized.map((item) => item.projectParameterId) }
    },
    select: {
      projectParameterId: true,
      isApplicable: true
    }
  });

  const existingByProjectParameterId = new Map(
    existingValues.map((item) => [item.projectParameterId, item])
  );

  const businessRuleErrors: RowValidationError[] = [];

  for (const row of normalized) {
    const projectParameter = projectParameterById.get(row.projectParameterId);
    if (!projectParameter) {
      businessRuleErrors.push({
        rowIndex: row.rowIndex,
        projectParameterId: row.projectParameterId,
        errors: ["projectParameterId was not found."]
      });
      continue;
    }

    const existing = existingByProjectParameterId.get(row.projectParameterId);
    const effectiveApplicable = row.isApplicable ?? existing?.isApplicable ?? true;

    if (!effectiveApplicable) {
      continue;
    }

    const errors: string[] = [];

    if (projectParameter.template.parameterType === ParameterType.performance) {
      if (row.actualValue === null) errors.push("actualValue is required when applicable for performance parameters.");
      if (row.executedQty === null) errors.push("executedQty is required when applicable for performance parameters.");
      if (row.remainingQty === null) errors.push("remainingQty is required when applicable for performance parameters.");
      if (row.crewCount === null) errors.push("crewCount is required when applicable for performance parameters.");
    }

    if (projectParameter.template.parameterType === ParameterType.stoppage) {
      if (row.stoppageCount === null) errors.push("stoppageCount is required when applicable for stoppage parameters.");
      if (row.downtimeHoursTotal === null) {
        errors.push("downtimeHoursTotal is required when applicable for stoppage parameters.");
      }
    }

    if (errors.length > 0) {
      businessRuleErrors.push({
        rowIndex: row.rowIndex,
        projectParameterId: row.projectParameterId,
        errors
      });
    }
  }

  if (businessRuleErrors.length > 0) {
    return NextResponse.json(
      {
        message: "Submission value validation failed.",
        errors: businessRuleErrors
      },
      { status: 400 }
    );
  }

  await prisma.$transaction(
    normalized.map((row) => {
      const existing = existingByProjectParameterId.get(row.projectParameterId);
      const effectiveApplicable = row.isApplicable ?? existing?.isApplicable ?? true;
      const clearValues = !effectiveApplicable;

      return prisma.submissionParameterValue.upsert({
        where: {
          submissionId_projectParameterId: {
            submissionId: submission.id,
            projectParameterId: row.projectParameterId
          }
        },
        create: {
          submissionId: submission.id,
          projectParameterId: row.projectParameterId,
          plannedValue: clearValues ? null : row.plannedValue,
          actualValue: clearValues ? null : row.actualValue,
          executedQty: clearValues ? null : row.executedQty,
          remainingQty: clearValues ? null : row.remainingQty,
          percentComplete: clearValues ? null : row.percentComplete,
          crewCount: clearValues ? null : row.crewCount,
          stoppageCount: clearValues ? null : row.stoppageCount,
          downtimeHoursTotal: clearValues ? null : row.downtimeHoursTotal,
          isApplicable: effectiveApplicable
        },
        update: {
          plannedValue: clearValues ? null : row.plannedValue,
          actualValue: clearValues ? null : row.actualValue,
          executedQty: clearValues ? null : row.executedQty,
          remainingQty: clearValues ? null : row.remainingQty,
          percentComplete: clearValues ? null : row.percentComplete,
          crewCount: clearValues ? null : row.crewCount,
          stoppageCount: clearValues ? null : row.stoppageCount,
          downtimeHoursTotal: clearValues ? null : row.downtimeHoursTotal,
          isApplicable: effectiveApplicable
        }
      });
    })
  );

  const updated = await prisma.periodSubmission.findUnique({
    where: { id: submission.id },
    include: {
      submissionValues: {
        include: {
          projectParameter: {
            include: { template: true }
          }
        },
        orderBy: { id: "asc" }
      }
    }
  });

  return NextResponse.json({ data: updated });
}
