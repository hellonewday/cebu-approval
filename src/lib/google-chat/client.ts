import { AppError } from "@/lib/errors";
import {
  buildApprovalMessage,
  buildReleaseMessage,
  buildUrgentMessage,
} from "@/lib/google-chat/messages";
import type { PullRequest } from "@/types/pull-request";

async function postGoogleChatMessage(
  webhookUrl: string | undefined,
  payload: { text: string },
) {
  if (!webhookUrl) {
    throw new AppError("Google Chat webhook is not configured.", 500);
  }

  let response: Response;

  try {
    response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    throw new AppError("Google Chat could not be reached.", 502);
  }

  if (!response.ok) {
    throw new AppError("Google Chat rejected the notification.", 502);
  }
}

export async function sendApprovalNotification(request: PullRequest) {
  await postGoogleChatMessage(
    process.env.GOOGLE_CHAT_APPROVAL_WEBHOOK_URL,
    buildApprovalMessage(request),
  );
}

export async function sendUrgentNotification(request: PullRequest) {
  await postGoogleChatMessage(
    process.env.GOOGLE_CHAT_URGENT_WEBHOOK_URL,
    buildUrgentMessage(request),
  );
}

export async function sendReleaseNotification(
  requests: PullRequest[],
  pipelineUrls: string[],
  workstreams: string[],
) {
  const message = buildReleaseMessage(requests, pipelineUrls, workstreams);

  await postGoogleChatMessage(
    process.env.GOOGLE_CHAT_RELEASE_WEBHOOK_URL,
    message,
  );

  return message;
}
