import { SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, parseId } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ projectId: string; periodId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const params = await context.params;
  const projectId = parseId(params.projectId, "projectId");
  if (projectId.error) return jsonError(projectId.error);

  const periodId = parseId(params.periodId, "periodId");
  if (periodId.error) return jsonError(periodId.error);

  const submission = await prisma.periodSubmission.findUnique({
    where: {
      projectId_periodId: {
        projectId: projectId.value,
        periodId: periodId.value
      }
    },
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

  if (!submission) {
    return NextResponse.json({ data: null });
  }

  return NextResponse.json({ data: submission });
}

export async function POST(_request: Request, context: RouteContext) {
  const params = await context.params;
  const projectId = parseId(params.projectId, "projectId");
  if (projectId.error) return jsonError(projectId.error);

  const periodId = parseId(params.periodId, "periodId");
  if (periodId.error) return jsonError(periodId.error);

  const [project, period] = await Promise.all([
    prisma.project.findUnique({ where: { id: projectId.value } }),
    prisma.period.findUnique({ where: { id: periodId.value } })
  ]);

  if (!project) return jsonError("Project not found.", 404);
  if (!period) return jsonError("Period not found.", 404);

  const assignment = await prisma.programProject.findUnique({
    where: {
      programId_projectId: {
        programId: period.programId,
        projectId: projectId.value
      }
    }
  });

  if (!assignment) {
    return jsonError("Project is not assigned to the program that owns this period.", 400);
  }

  const existing = await prisma.periodSubmission.findUnique({
    where: {
      projectId_periodId: {
        projectId: projectId.value,
        periodId: periodId.value
      }
    },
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

  if (existing) {
    return NextResponse.json({ data: existing, created: false });
  }

  const created = await prisma.periodSubmission.create({
    data: {
      projectId: projectId.value,
      periodId: periodId.value,
      status: SubmissionStatus.draft
    },
    include: {
      submissionValues: true
    }
  });

  return NextResponse.json({ data: created, created: true }, { status: 201 });
}
