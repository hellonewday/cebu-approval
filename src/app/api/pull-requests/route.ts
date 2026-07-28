import { NextRequest } from "next/server";
import { z } from "zod";

import { sendApprovalNotification } from "@/lib/google-chat/client";
import { apiError, apiSuccess, errorToResponse } from "@/lib/http";
import {
  createPullRequestRecord,
  getPullRequests,
} from "@/lib/pull-requests/repository";
import { isRequestStatus } from "@/lib/status";
import { createPullRequestSchema } from "@/lib/validations/pull-request";
import type {
  CreatePullRequestResult,
  PullRequest,
  RequestStatus,
} from "@/types/pull-request";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const statusParam = request.nextUrl.searchParams.get("status");
    let status: RequestStatus | undefined;

    if (statusParam) {
      if (!isRequestStatus(statusParam)) {
        return apiError("Unsupported request status.", 422);
      }

      status = statusParam;
    }

    const requests = await getPullRequests(status);
    return apiSuccess<PullRequest[]>(requests);
  } catch (error) {
    return errorToResponse(error, "Requests could not be loaded.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = createPullRequestSchema.parse(body);
    const createdRequest = await createPullRequestRecord(input);

    let notificationSent = true;
    let warning: string | undefined;

    try {
      await sendApprovalNotification(createdRequest);
    } catch {
      notificationSent = false;
      warning =
        "Request saved, but the Google Chat approval notification could not be sent.";
    }

    return apiSuccess<CreatePullRequestResult>(
      {
        request: createdRequest,
        notificationSent,
        warning,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof z.ZodError) {
      return errorToResponse(error, "Invalid request payload.");
    }

    return errorToResponse(error, "The request could not be created.");
  }
}
