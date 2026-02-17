import { NextResponse } from "next/server";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ message }, { status });
}

export function sanitizeText(value: string) {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

export function parseId(value: string, fieldName: string) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return { error: `${fieldName} must be a positive integer.` };
  }
  return { value: parsed };
}

export async function parseJsonBody(request: Request) {
  try {
    return { data: (await request.json()) as Record<string, unknown> };
  } catch {
    return { error: "Request body must be valid JSON." };
  }
}

export function requireString(value: unknown, fieldName: string) {
  if (typeof value !== "string") {
    return { error: `${fieldName} is required and must be a non-empty string.` };
  }
  const sanitized = sanitizeText(value);
  if (sanitized.length === 0) {
    return { error: `${fieldName} is required and must be a non-empty string.` };
  }
  return { value: sanitized };
}

export function parseOptionalString(value: unknown, fieldName: string) {
  if (value === undefined || value === null) {
    return { value: null };
  }
  if (typeof value !== "string") {
    return { error: `${fieldName} must be a string when provided.` };
  }
  return { value: sanitizeText(value) };
}

export function parseOptionalNumber(value: unknown, fieldName: string) {
  if (value === undefined || value === null) {
    return { value: null };
  }
  if (typeof value !== "number" || Number.isNaN(value)) {
    return { error: `${fieldName} must be a number when provided.` };
  }
  return { value };
}

export function parseOptionalInteger(value: unknown, fieldName: string) {
  if (value === undefined || value === null) {
    return { value: null };
  }
  if (!Number.isInteger(value)) {
    return { error: `${fieldName} must be an integer when provided.` };
  }
  return { value };
}

export function parseOptionalBoolean(value: unknown, fieldName: string) {
  if (value === undefined || value === null) {
    return { value: null };
  }
  if (typeof value !== "boolean") {
    return { error: `${fieldName} must be a boolean when provided.` };
  }
  return { value };
}
