import { NextRequest } from "next/server";

import { sendReleaseNotification } from "@/lib/google-chat/client";
import { AppError } from "@/lib/errors";
import { apiSuccess, errorToResponse } from "@/lib/http";
import {
  getApprovedPullRequestsForRelease,
  markPullRequestsReleased,
} from "@/lib/pull-requests/repository";
import { releasePullRequestsSchema } from "@/lib/validations/pull-request";
import type { ReleasePullRequestsResult } from "@/types/pull-request";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = releasePullRequestsSchema.parse(body);
    const approvedRequests = await getApprovedPullRequestsForRelease();

    if (approvedRequests.length === 0) {
      throw new AppError("There are no approved requests ready for release.", 409);
    }

    const releaseMessage = await sendReleaseNotification(
      approvedRequests,
      input.pipelineUrls,
      input.workstreams,
    );

    const releasedRequests = await markPullRequestsReleased(
      approvedRequests.map((request) => request.id),
      input.workstreams,
    );

    return apiSuccess<ReleasePullRequestsResult>({
      releasedRequests,
      releaseMessageText: releaseMessage.text,
    });
  } catch (error) {
    return errorToResponse(
      error,
      "The release request could not be sent. No requests were marked released.",
    );
  }
}
