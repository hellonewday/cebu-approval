import { addHours, format } from "date-fns";

import { getUniqueServiceNames } from "@/lib/pull-requests/services";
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

function authorHandle(authorName: string) {
  return authorName.match(/\(([^)]+)\)\s*$/)?.[1] ?? authorName;
}

function authorFullName(authorName: string) {
  return authorName.replace(/\s*\([^)]+\)\s*$/, "").trim();
}

function listPullRequestsWithAuthors(requests: PullRequest[]) {
  const seenUrls = new Set<string>();
  const items: string[] = [];

  requests.forEach((request) => {
    const handle = authorHandle(request.author_name);

    request.pull_request_urls.forEach((url) => {
      if (seenUrls.has(url)) {
        return;
      }

      seenUrls.add(url);
      items.push(`[${handle}] ${url}`);
    });
  });

  return listItems(items);
}

function listPipelineUrlsByService(services: string[], pipelineUrls: string[]) {
  const items = pipelineUrls.map((pipelineUrl, index) => {
    const serviceName = services[index];

    return serviceName ? `${serviceName}: ${pipelineUrl}` : pipelineUrl;
  });

  return listItems(items);
}

export function buildApprovalMessage(request: PullRequest): GoogleChatMessage {
  return {
    text: [
      `*${request.is_urgent ? "[URGENT] " : ""}Pull Request Approval Needed*`,
      `*Author*: ${request.author_name}`,
      `*Service*: ${request.service_names.join(", ")}`,
      "*Pull Requests:*",
      listPullRequestsWithAuthors([request]),
      "*Description:*",
      request.description,
      "*Ticket IDs:*",
      listItems(request.ticket_references),
    ].join("\n"),
  };
}

export function buildUrgentMessage(request: PullRequest): GoogleChatMessage {
  const pullRequestUrl = request.pull_request_urls[0] ?? "None";
  const ticketId = request.ticket_references[0] ?? "";

  return {
    text: `Anh Hải ơi, check giúp ${authorFullName(request.author_name)} PR này với: ${pullRequestUrl}, đang cần gấp rồi. ticket đây, anh check liền nhé: https://dev.azure.com/cebupacific/PR00211%20-%20Project%20Lift/_workitems/edit/${ticketId}`,
  };
}

export function buildReleaseMessage(
  requests: PullRequest[],
  pipelineUrls: string[],
  workstreams: string[],
): GoogleChatMessage {
  const services = getUniqueServiceNames(requests);
  const tickets = uniqueValues(
    requests.flatMap((request) => request.ticket_references),
  );
  const proposedTime = format(addHours(new Date(), 2), "hh:mm a");

  return {
    text: [
      `*[QA Approval Request] QA Deployment ${workstreams.join(" & ")}*`,
      "",
      "Hi QA team,",
      "We are planning a deployment to the *QA environment* and would like to request your approval.",
      "--------------------------------",
      "*Deployment Details:*",
      "*Platform*: Back-end",
      `*Service*: ${services.join(", ")}`,
      `*Environment*: QA`,
      `*Proposed time*: ${proposedTime}`,
      `*Developer self-test*: Completed`,
      `*Release Notes*:`,
      listItems(tickets),
      `*PRs*:`,
      listPullRequestsWithAuthors(requests),
      `*Pipelines*:`,
      listPipelineUrlsByService(services, pipelineUrls),
    ].join("\n"),
  };
}
