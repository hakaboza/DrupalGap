import { SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, parseId } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ submissionId: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const params = await context.params;
  const submissionId = parseId(params.submissionId, "submissionId");
  if (submissionId.error) return jsonError(submissionId.error);

  const submission = await prisma.periodSubmission.findUnique({ where: { id: submissionId.value } });
  if (!submission) return jsonError("Submission not found.", 404);

  if (submission.status === SubmissionStatus.draft) {
    return jsonError("Cannot lock a draft submission. Submit it first.", 400);
  }

  if (submission.status === SubmissionStatus.locked) {
    return jsonError("Submission is already locked.", 400);
  }

  const updated = await prisma.periodSubmission.update({
    where: { id: submission.id },
    data: {
      status: SubmissionStatus.locked,
      lockedAt: new Date()
    }
  });

  return NextResponse.json({ data: updated });
}
