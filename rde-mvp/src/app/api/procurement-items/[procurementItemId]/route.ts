import { ProcurementItemStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, parseId, parseJsonBody, parseOptionalBoolean, parseOptionalString } from "@/server/api-utils";
import { NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ procurementItemId: string }>;
};

function parseOptionalDate(value: unknown, fieldName: string) {
  if (value === undefined) return { value: undefined as Date | undefined };
  if (value === null) return { value: null as Date | null };
  if (typeof value !== "string") return { error: `${fieldName} must be an ISO date string when provided.` };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: `${fieldName} must be a valid ISO date string.` };
  return { value: date };
}

export async function PATCH(request: Request, context: RouteContext) {
  const params = await context.params;
  const procurementItemId = parseId(params.procurementItemId, "procurementItemId");
  if (procurementItemId.error) return jsonError(procurementItemId.error);

  const existing = await prisma.procurementItem.findUnique({ where: { id: procurementItemId.value } });
  if (!existing) return jsonError("Procurement item not found.", 404);

  const parsedBody = await parseJsonBody(request);
  if (parsedBody.error) return jsonError(parsedBody.error);

  const itemCode = parsedBody.data.itemCode;
  if (itemCode !== undefined && (typeof itemCode !== "string" || itemCode.trim().length === 0)) {
    return jsonError("itemCode must be a non-empty string when provided.");
  }

  const itemName = parsedBody.data.itemName;
  if (itemName !== undefined && (typeof itemName !== "string" || itemName.trim().length === 0)) {
    return jsonError("itemName must be a non-empty string when provided.");
  }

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
    const updated = await prisma.procurementItem.update({
      where: { id: procurementItemId.value },
      data: {
        ...(typeof itemCode === "string" ? { itemCode: itemCode.trim() } : {}),
        ...(typeof itemName === "string" ? { itemName: itemName.trim() } : {}),
        ...(parsedBody.data.vendorName !== undefined ? { vendorName: vendorName.value } : {}),
        ...(parsedBody.data.packageName !== undefined ? { packageName: packageName.value } : {}),
        ...(baselineDeliveryDate.value !== undefined ? { baselineDeliveryDate: baselineDeliveryDate.value } : {}),
        ...(needByDate.value !== undefined ? { needByDate: needByDate.value } : {}),
        ...(isCritical.value !== null ? { isCritical: isCritical.value } : {}),
        ...(status !== undefined && status !== null ? { status: status as ProcurementItemStatus } : {}),
        ...(parsedBody.data.notes !== undefined ? { notes: notes.value } : {})
      }
    });

    return NextResponse.json({ data: updated });
  } catch {
    return jsonError("Unable to update procurement item. Ensure itemCode remains unique per project.", 400);
  }
}
