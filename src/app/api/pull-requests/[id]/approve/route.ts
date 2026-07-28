import { NextRequest } from "next/server";
import { z } from "zod";

import { apiSuccess, errorToResponse } from "@/lib/http";
import { approvePullRequest } from "@/lib/pull-requests/repository";
import type { PullRequest } from "@/types/pull-request";

export const runtime = "nodejs";
export const maxDuration = 30;

const paramsSchema = z.object({
  id: z.string().uuid("Invalid request id."),
});

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const params = paramsSchema.parse(await context.params);
    const approvedRequest = await approvePullRequest(params.id);
    return apiSuccess<PullRequest>(approvedRequest);
  } catch (error) {
    return errorToResponse(error, "The request could not be approved.");
  }
}
