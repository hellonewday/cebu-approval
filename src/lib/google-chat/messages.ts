import { addHours, format } from "date-fns";

import type { PullRequest } from "@/types/pull-request";

type GoogleChatMessage = {
  text: string;
};

function uniqueValues<T>(items: T[]) {
  return Array.from(new Set(items));
}

function listItems(items: Array<number | string>) {
  if (items.length === 0) {
    return "None";
  }

  return items.map((item) => `- ${item}`).join("\n");
}

export function buildApprovalMessage(request: PullRequest): GoogleChatMessage {
  return {
    text: [
      `*${request.is_urgent ? "[URGENT] " : ""}Pull Request Approval Needed*`,
      `*Author*: ${request.author_name}`,
      `*Service*: ${request.service_names.join(", ")}`,
      "*Pull Requests:*",
      listItems(request.pull_request_urls),
      "*Description:*",
      request.description,
      "*Ticket IDs:*",
      listItems(request.ticket_references),
    ].join("\n"),
  };
}

export function buildReleaseMessage(
  requests: PullRequest[],
  pipelineUrls: string[],
): GoogleChatMessage {
  const services = uniqueValues(
    requests.flatMap((request) => request.service_names),
  );
  const tickets = uniqueValues(
    requests.flatMap((request) => request.ticket_references),
  );
  const pullRequestUrls = uniqueValues(
    requests.flatMap((request) => request.pull_request_urls),
  );
  const proposedTime = format(addHours(new Date(), 2), "hh:mm a");

  return {
    text: [
      "*[QA Approval Request] QA Deployment*",
      "",
      "Hi QA team @all,",
      "We are planning a deployment to the *QA environment* and would like to request your approval.",
      "",
      "Deployment Details:",
      "Platform: Back-end",
      `*Service*: ${services.join(", ")}`,
      `*Environment*: QA`,
      `*Proposed time*: ${proposedTime}`,
      `*Developer self-test*: Completed`,
      `*Release Notes*:`,
      listItems(tickets),
      `*PRs*:`,
      listItems(pullRequestUrls),
      `*Pipelines*:`,
      listItems(pipelineUrls),
    ].join("\n"),
  };
}
