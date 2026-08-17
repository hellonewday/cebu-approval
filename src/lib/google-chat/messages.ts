import { addHours, format } from "date-fns";

import { getUniqueServiceNames } from "@/lib/pull-requests/services";
import type { PullRequest } from "@/types/pull-request";

type GoogleChatMessage = {
  text: string;
};

const APPROVAL_MENTIONS = [
  "<users/110747127843619780155>",
  "<users/113083852474689642770>",
];
const RELEASE_MENTIONS = [
  "<users/118215213075961745479>",
  "<users/112179395380014391730>",
];
const WORKSTREAM_RELEASE_MENTIONS: Record<string, string[]> = {
  "Initial Booking": [
    "<users/104729348118482811551>",
    "<users/103718994506729733409>",
  ],
  Ancillary: [
    "<users/117978582060814375009>",
    "<users/104312640433024229736>",
  ],
};
const AUTHOR_MENTIONS_BY_HANDLE: Record<string, string> = {
  dongmtt: "<users/116290636676747438957>",
  khoilv: "<users/111716787570375899191>",
  binhnt4: "<users/100844611428621795199>",
  duydt2: "<users/111892744790852513626>",
  minhnh1: "<users/114497586838710467093>",
  duchqm: "<users/113695365366071255270>",
  tuannd4: "<users/109871620134878611386>",
  hungnq1: "<users/113083852474689642770>",
  nghianb: "<users/103701116100407533668>",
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

function authorMention(authorName: string) {
  return AUTHOR_MENTIONS_BY_HANDLE[authorHandle(authorName)];
}

function authorDisplay(authorName: string) {
  return authorMention(authorName) ?? `[${authorHandle(authorName)}]`;
}

function listPullRequestsWithDetails(
  requests: PullRequest[],
  options: { includeAuthor: boolean },
) {
  const seenUrls = new Set<string>();
  const items: string[] = [];

  requests.forEach((request) => {
    const author = authorDisplay(request.author_name);
    const pullRequestItems =
      request.pull_request_items.length > 0
        ? request.pull_request_items
        : request.pull_request_urls.map((url, index) => ({
            url,
            ticket_reference: request.ticket_references[index] ?? 0,
            workstream: request.ticket_workstreams[index]?.workstream ?? "",
          }));

    pullRequestItems.forEach((item) => {
      if (seenUrls.has(item.url)) {
        return;
      }

      seenUrls.add(item.url);

      const parts = [
        item.url,
        `[${item.workstream || "None"}]`,
        `[${item.ticket_reference || "None"}]`,
      ];

      if (options.includeAuthor) {
        parts.push(author);
      }

      items.push(parts.join(" - "));
    });
  });

  return listItems(items);
}

function listDescriptions(requests: PullRequest[]) {
  return listItems(uniqueValues(requests.map((request) => request.description)));
}

function listPipelineUrlsByService(services: string[], pipelineUrls: string[]) {
  const items = pipelineUrls.map((pipelineUrl, index) => {
    const serviceName = services[index];

    return serviceName ? `${serviceName}: ${pipelineUrl}` : pipelineUrl;
  });

  return listItems(items);
}

function buildReleaseMentions(requests: PullRequest[], workstreams: string[]) {
  return uniqueValues([
    ...RELEASE_MENTIONS,
    ...workstreams.flatMap((workstream) => {
      const mentions = WORKSTREAM_RELEASE_MENTIONS[workstream];

      return mentions ?? [];
    }),
    ...requests.flatMap((request) => {
      const mention = authorMention(request.author_name);

      return mention ? [mention] : [];
    }),
  ]).join(" ");
}

export function buildApprovalMessage(request: PullRequest): GoogleChatMessage {
  return {
    text: [
      "*Pull Request Approval Needed*",
      `*Author*: ${authorMention(request.author_name) ?? request.author_name}`,
      `*Service*: ${request.service_names.join(", ")}`,
      "*Pull Requests:*",
      listPullRequestsWithDetails([request], { includeAuthor: false }),
      "*Description:*",
      request.description,
      APPROVAL_MENTIONS.join(" "),
    ].join("\n"),
  };
}

function buildReleaseMessageText(
  requests: PullRequest[],
  pipelineUrls: string[],
  workstreams: string[],
  options: { includePrAuthor: boolean; markdown: boolean },
) {
  const bold = (value: string) => (options.markdown ? `*${value}*` : value);
  const services = getUniqueServiceNames(requests);
  const proposedTime = format(addHours(new Date(), 2), "hh:mm a");

  return [
    bold(`[QA Approval Request] QA Deployment ${workstreams.join(" & ")}`),
    "",
    "Hi QA team,",
    `We are planning a deployment to the ${bold(
      "QA environment",
    )} and would like to request your approval.`,
    "--------------------------------",
    bold("Deployment Details:"),
    `${bold("Platform")}: Back-end`,
    `${bold("Service")}: ${services.join(", ")}`,
    `${bold("Environment")}: QA`,
    `${bold("Proposed time")}: ${proposedTime}`,
    `${bold("Developer self-test")}: Completed`,
    bold("Release Notes:"),
    listDescriptions(requests),
    bold("PRs:"),
    listPullRequestsWithDetails(requests, {
      includeAuthor: options.includePrAuthor,
    }),
    bold("Pipelines:"),
    listPipelineUrlsByService(services, pipelineUrls),
  ].join("\n");
}

export function buildReleaseMessage(
  requests: PullRequest[],
  pipelineUrls: string[],
  workstreams: string[],
): GoogleChatMessage {
  const releaseText = buildReleaseMessageText(
    requests,
    pipelineUrls,
    workstreams,
    {
      includePrAuthor: true,
      markdown: true,
    },
  );
  const mentions = buildReleaseMentions(requests, workstreams);

  return {
    text: [releaseText, mentions].join("\n"),
  };
}

export function buildTeamsReleaseMessage(
  requests: PullRequest[],
  pipelineUrls: string[],
  workstreams: string[],
): GoogleChatMessage {
  return {
    text: buildReleaseMessageText(requests, pipelineUrls, workstreams, {
      includePrAuthor: false,
      markdown: false,
    }),
  };
}
