import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { AppError } from "@/lib/errors";
import type { ApiResponse } from "@/types/pull-request";

export function apiSuccess<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiResponse<T>>({ success: true, data }, init);
}

export function apiError(message: string, status = 400) {
  return NextResponse.json<ApiResponse<never>>(
    { success: false, error: message },
    { status },
  );
}

export function errorToResponse(error: unknown, fallbackMessage: string) {
  if (error instanceof ZodError) {
    return apiError(error.issues[0]?.message ?? "Invalid request payload.", 422);
  }

  if (error instanceof SyntaxError) {
    return apiError("Invalid request payload.", 400);
  }

  if (error instanceof AppError) {
    return apiError(error.message, error.statusCode);
  }

  return apiError(fallbackMessage, 500);
}
