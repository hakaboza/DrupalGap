import { ExpeditingStatus, ProcurementUpdateStatus, SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, parseId, parseJsonBody, parseOptionalString } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ submissionId: string }>;
};

type UpdatePayload = {
  procurementItemId: unknown;
  forecastDeliveryDate?: unknown;
  status?: unknown;
  expeditingStatus?: unknown;
  openIssuesText?: unknown;
  keyActionText?: unknown;
  notes?: unknown;
};

type NormalizedUpdate = {
  rowIndex: number;
  procurementItemId: number;
  forecastDeliveryDate: Date | null;
  status: ProcurementUpdateStatus | null;
  expeditingStatus: ExpeditingStatus | null;
  openIssuesText: string | null;
  keyActionText: string | null;
  notes: string | null;
};

function parseOptionalDate(value: unknown, fieldName: string) {
  if (value === undefined || value === null) return { value: null as Date | null };
  if (typeof value !== "string") return { error: `${fieldName} must be an ISO date string when provided.` };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: `${fieldName} must be a valid ISO date string.` };
  return { value: date };
}

export async function POST(request: Request, context: RouteContext) {
  const params = await context.params;
  const submissionId = parseId(params.submissionId, "submissionId");
  if (submissionId.error) return jsonError(submissionId.error);

  const submission = await prisma.periodSubmission.findUnique({ where: { id: submissionId.value } });
  if (!submission) return jsonError("Submission not found.", 404);

  if (submission.status === SubmissionStatus.locked) {
    return jsonError("Cannot edit procurement updates for a locked submission.", 400);
  }

  const parsedBody = await parseJsonBody(request);
  if (parsedBody.error) return jsonError(parsedBody.error);

  const rawUpdates = parsedBody.data.updates;
  if (!Array.isArray(rawUpdates) || rawUpdates.length === 0) {
    return jsonError("updates is required and must be a non-empty array.");
  }

  const seenIds = new Set<number>();
  const normalized: NormalizedUpdate[] = [];
  const rowErrors: Array<{ rowIndex: number; procurementItemId: number | null; errors: string[] }> = [];

  for (let i = 0; i < rawUpdates.length; i += 1) {
    const row = rawUpdates[i] as UpdatePayload;
    const errors: string[] = [];

    const procurementItemId = parseId(String(row.procurementItemId), `updates[${i}].procurementItemId`);
    let parsedId: number | null = null;
    if (procurementItemId.error) {
      errors.push(procurementItemId.error);
    } else {
      parsedId = procurementItemId.value;
      if (seenIds.has(parsedId)) {
        errors.push(`Duplicate procurementItemId found in updates: ${parsedId}.`);
      }
      seenIds.add(parsedId);
    }

    const forecastDeliveryDate = parseOptionalDate(row.forecastDeliveryDate, `updates[${i}].forecastDeliveryDate`);
    if (forecastDeliveryDate.error) errors.push(forecastDeliveryDate.error);

    const status = row.status;
    if (
      status !== undefined &&
      status !== null &&
      status !== ProcurementUpdateStatus.on_track &&
      status !== ProcurementUpdateStatus.at_risk &&
      status !== ProcurementUpdateStatus.delayed &&
      status !== ProcurementUpdateStatus.delivered
    ) {
      errors.push(`updates[${i}].status must be one of: on_track, at_risk, delayed, delivered.`);
    }

    const expeditingStatus = row.expeditingStatus;
    if (
      expeditingStatus !== undefined &&
      expeditingStatus !== null &&
      expeditingStatus !== ExpeditingStatus.not_started &&
      expeditingStatus !== ExpeditingStatus.in_progress &&
      expeditingStatus !== ExpeditingStatus.blocked &&
      expeditingStatus !== ExpeditingStatus.escalated &&
      expeditingStatus !== ExpeditingStatus.resolved
    ) {
      errors.push(
        `updates[${i}].expeditingStatus must be one of: not_started, in_progress, blocked, escalated, resolved.`
      );
    }

    const openIssuesText = parseOptionalString(row.openIssuesText, `updates[${i}].openIssuesText`);
    if (openIssuesText.error) errors.push(openIssuesText.error);

    const keyActionText = parseOptionalString(row.keyActionText, `updates[${i}].keyActionText`);
    if (keyActionText.error) errors.push(keyActionText.error);

    const notes = parseOptionalString(row.notes, `updates[${i}].notes`);
    if (notes.error) errors.push(notes.error);

    if (errors.length > 0 || parsedId === null) {
      rowErrors.push({ rowIndex: i, procurementItemId: parsedId, errors });
      continue;
    }

    normalized.push({
      rowIndex: i,
      procurementItemId: parsedId,
      forecastDeliveryDate: forecastDeliveryDate.value,
      status: (status as ProcurementUpdateStatus | null) ?? null,
      expeditingStatus: (expeditingStatus as ExpeditingStatus | null) ?? null,
      openIssuesText: openIssuesText.value,
      keyActionText: keyActionText.value,
      notes: notes.value
    });
  }

  if (rowErrors.length > 0) {
    return NextResponse.json(
      {
        message: "Validation failed for one or more procurement update rows.",
        errors: rowErrors
      },
      { status: 400 }
    );
  }

  const items = await prisma.procurementItem.findMany({
    where: {
      id: { in: normalized.map((row) => row.procurementItemId) }
    },
    select: { id: true, projectId: true }
  });

  if (items.length !== normalized.length) {
    return jsonError("One or more procurementItemId values do not exist.");
  }

  const invalidProjectItem = items.find((item) => item.projectId !== submission.projectId);
  if (invalidProjectItem) {
    return jsonError("All procurementItemId values must belong to the submission project.");
  }

  await prisma.$transaction(
    normalized.map((row) =>
      prisma.submissionProcurementUpdate.upsert({
        where: {
          submissionId_procurementItemId: {
            submissionId: submission.id,
            procurementItemId: row.procurementItemId
          }
        },
        create: {
          submissionId: submission.id,
          procurementItemId: row.procurementItemId,
          forecastDeliveryDate: row.forecastDeliveryDate,
          status: row.status ?? ProcurementUpdateStatus.on_track,
          expeditingStatus: row.expeditingStatus ?? ExpeditingStatus.not_started,
          openIssuesText: row.openIssuesText,
          keyActionText: row.keyActionText,
          notes: row.notes
        },
        update: {
          forecastDeliveryDate: row.forecastDeliveryDate,
          ...(row.status !== null ? { status: row.status } : {}),
          ...(row.expeditingStatus !== null ? { expeditingStatus: row.expeditingStatus } : {}),
          openIssuesText: row.openIssuesText,
          keyActionText: row.keyActionText,
          notes: row.notes
        }
      })
    )
  );

  const updates = await prisma.submissionProcurementUpdate.findMany({
    where: { submissionId: submission.id },
    include: { procurementItem: true },
    orderBy: { id: "asc" }
  });

  return NextResponse.json({ data: updates });
}
