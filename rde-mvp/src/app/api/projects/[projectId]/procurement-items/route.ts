import { ProcurementItemStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  parseId,
  parseJsonBody,
  parseOptionalBoolean,
  parseOptionalString,
  requireString
} from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

function parseOptionalDate(value: unknown, fieldName: string) {
  if (value === undefined || value === null) return { value: null as Date | null };
  if (typeof value !== "string") return { error: `${fieldName} must be an ISO date string when provided.` };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: `${fieldName} must be a valid ISO date string.` };
  return { value: date };
}

export async function GET(request: Request, context: RouteContext) {
  const params = await context.params;
  const projectId = parseId(params.projectId, "projectId");
  if (projectId.error) return jsonError(projectId.error);

  const project = await prisma.project.findUnique({ where: { id: projectId.value } });
  if (!project) return jsonError("Project not found.", 404);

  const url = new URL(request.url);
  const includeAll = url.searchParams.get("includeAll") === "true";

  const items = await prisma.procurementItem.findMany({
    where: {
      projectId: projectId.value,
      ...(includeAll ? {} : { isCritical: true })
    },
    orderBy: { id: "asc" }
  });

  return NextResponse.json({ data: items });
}

export async function POST(request: Request, context: RouteContext) {
  const params = await context.params;
  const projectId = parseId(params.projectId, "projectId");
  if (projectId.error) return jsonError(projectId.error);

  const project = await prisma.project.findUnique({ where: { id: projectId.value } });
  if (!project) return jsonError("Project not found.", 404);

  const parsedBody = await parseJsonBody(request);
  if (parsedBody.error) return jsonError(parsedBody.error);

  const itemCode = requireString(parsedBody.data.itemCode, "itemCode");
  if (itemCode.error) return jsonError(itemCode.error);
  const itemName = requireString(parsedBody.data.itemName, "itemName");
  if (itemName.error) return jsonError(itemName.error);

  const vendorName = parseOptionalString(parsedBody.data.vendorName, "vendorName");
  if (vendorName.error) return jsonError(vendorName.error);

  const packageName = parseOptionalString(parsedBody.data.packageName, "packageName");
  if (packageName.error) return jsonError(packageName.error);

  const notes = parseOptionalString(parsedBody.data.notes, "notes");
  if (notes.error) return jsonError(notes.error);

  const baselineDeliveryDate = parseOptionalDate(parsedBody.data.baselineDeliveryDate, "baselineDeliveryDate");
  if (baselineDeliveryDate.error) return jsonError(baselineDeliveryDate.error);

  const needByDate = parseOptionalDate(parsedBody.data.needByDate, "needByDate");
  if (needByDate.error) return jsonError(needByDate.error);

  const isCritical = parseOptionalBoolean(parsedBody.data.isCritical, "isCritical");
  if (isCritical.error) return jsonError(isCritical.error);

  const status = parsedBody.data.status;
  if (
    status !== undefined &&
    status !== null &&
    status !== ProcurementItemStatus.active &&
    status !== ProcurementItemStatus.closed
  ) {
    return jsonError("status must be either 'active' or 'closed' when provided.");
  }

  try {
    const created = await prisma.procurementItem.create({
      data: {
        projectId: projectId.value,
        itemCode: itemCode.value,
        itemName: itemName.value,
        vendorName: vendorName.value,
        packageName: packageName.value,
        baselineDeliveryDate: baselineDeliveryDate.value,
        needByDate: needByDate.value,
        isCritical: isCritical.value ?? false,
        status: (status as ProcurementItemStatus | null) ?? ProcurementItemStatus.active,
        notes: notes.value
      }
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch {
    return jsonError("Unable to create procurement item. Ensure itemCode is unique per project.", 400);
  }
}
