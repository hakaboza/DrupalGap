import { prisma } from "@/lib/prisma";
import { jsonError, parseId } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ submissionId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const params = await context.params;
  const submissionId = parseId(params.submissionId, "submissionId");
  if (submissionId.error) return jsonError(submissionId.error);

  const submission = await prisma.periodSubmission.findUnique({
    where: { id: submissionId.value },
    include: {
      period: true
    }
  });
  if (!submission) return jsonError("Submission not found.", 404);

  const previousSubmission = await prisma.periodSubmission.findFirst({
    where: {
      projectId: submission.projectId,
      period: {
        startDate: {
          lt: submission.period.startDate
        }
      }
    },
    include: {
      period: true
    },
    orderBy: {
      period: {
        startDate: "desc"
      }
    }
  });

  const previousUpdates = previousSubmission
    ? await prisma.submissionProcurementUpdate.findMany({
        where: {
          submissionId: previousSubmission.id
        },
        select: {
          procurementItemId: true,
          forecastDeliveryDate: true
        }
      })
    : [];

  const previousForecastByItemId = new Map(
    previousUpdates.map((item) => [item.procurementItemId, item.forecastDeliveryDate])
  );

  const updates = await prisma.submissionProcurementUpdate.findMany({
    where: { submissionId: submission.id },
    include: { procurementItem: true },
    orderBy: { id: "asc" }
  });

  return NextResponse.json({
    data: updates.map((update) => ({
      ...update,
      lastPeriodForecastDate: previousForecastByItemId.get(update.procurementItemId) ?? null
    }))
  });
}
