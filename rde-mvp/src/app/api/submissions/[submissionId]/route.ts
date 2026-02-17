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
      project: true,
      period: true,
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

  if (!submission) {
    return jsonError("Submission not found.", 404);
  }

  return NextResponse.json({ data: submission });
}
