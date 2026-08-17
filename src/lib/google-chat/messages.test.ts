import { describe, expect, it, vi } from "vitest";

import { AUTHOR_NAMES } from "@/lib/pull-requests/options";
import {
  buildApprovalMessage,
  buildReleaseMessage,
  buildTeamsReleaseMessage,
} from "@/lib/google-chat/messages";
import type { PullRequest } from "@/types/pull-request";

const AUTHOR = AUTHOR_NAMES[0];

function request(overrides: Partial<PullRequest>): PullRequest {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    author_name: AUTHOR,
    service_names: ["lift-be-initial-booking"],
    pull_request_urls: ["https://github.com/acme/app/pull/42"],
    pull_request_items: [
      {
        url: "https://github.com/acme/app/pull/42",
        ticket_reference: 123,
        workstream: "Initial Booking",
      },
    ],
    description: "Release approval for API changes.",
    ticket_references: [123],
    ticket_workstreams: [
      { ticket_reference: 123, workstream: "Initial Booking" },
    ],
    is_urgent: false,
    status: "Approved",
    created_at: "2026-07-28T10:00:00.000Z",
    updated_at: "2026-07-28T10:00:00.000Z",
    approved_at: "2026-07-28T10:00:00.000Z",
    released_at: null,
    release_workstreams: [],
    ...overrides,
  };
}

describe("buildReleaseMessage", () => {
  it("builds the QA approval template with descriptions and ticketed PR details", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 6, 28, 8, 15));

    const message = buildReleaseMessage(
      [
        request({}),
        request({
          id: "00000000-0000-0000-0000-000000000002",
          author_name: "Nguyen Hoang Minh (minhnh1)",
          service_names: ["lift-be-initial-booking", "lift-be-availability"],
          pull_request_urls: [
            "https://github.com/acme/app/pull/42",
            "https://github.com/acme/app/pull/43",
          ],
          pull_request_items: [
            {
              url: "https://github.com/acme/app/pull/42",
              ticket_reference: 456,
              workstream: "Ancillary",
            },
            {
              url: "https://github.com/acme/app/pull/43",
              ticket_reference: 789,
              workstream: "Ancillary",
            },
          ],
          description: "Release approval for booking availability.",
          ticket_references: [456],
          ticket_workstreams: [
            { ticket_reference: 456, workstream: "Ancillary" },
          ],
        }),
      ],
      [
        "https://console.cloud.google.com/cloud-build/builds/availability",
        "https://console.cloud.google.com/cloud-build/builds/booking",
      ],
      ["Initial Booking", "Ancillary"],
    ).text;

    expect(message).toContain(
      "*[QA Approval Request] QA Deployment Initial Booking & Ancillary*",
    );
    expect(message).toContain(
      "*Service*: lift-be-availability, lift-be-initial-booking",
    );
    expect(message).toContain("*Proposed time*: 10:15 AM");
    expect(message).toContain("- Release approval for API changes.");
    expect(message).toContain(
      "- Release approval for booking availability.",
    );
    expect(message).toContain(
      "- https://github.com/acme/app/pull/42 - [Initial Booking] - [123] - <users/116290636676747438957>",
    );
    expect(message).toContain(
      "- https://github.com/acme/app/pull/43 - [Ancillary] - [789] - <users/114497586838710467093>",
    );
    expect(message).toContain(
      "- lift-be-availability: https://console.cloud.google.com/cloud-build/builds/availability",
    );
    expect(message).toContain(
      "- lift-be-initial-booking: https://console.cloud.google.com/cloud-build/builds/booking",
    );
    expect(message).toContain(
      "<users/118215213075961745479> <users/112179395380014391730> <users/104729348118482811551> <users/103718994506729733409> <users/117978582060814375009> <users/104312640433024229736> <users/116290636676747438957> <users/114497586838710467093>",
    );

    vi.useRealTimers();
  });
});

describe("buildTeamsReleaseMessage", () => {
  it("omits the author from PR rows", () => {
    const message = buildTeamsReleaseMessage(
      [request({})],
      ["https://console.cloud.google.com/cloud-build/builds/booking"],
      ["Initial Booking"],
    ).text;

    expect(message).toContain(
      "- https://github.com/acme/app/pull/42 - [Initial Booking] - [123]",
    );
    expect(message).not.toContain("[dongmtt]");
    expect(message).not.toContain("<users/118215213075961745479>");
    expect(message).not.toContain("<users/104729348118482811551>");
    expect(message).not.toContain("<users/103718994506729733409>");
    expect(message).not.toContain("<users/104312640433024229736>");
    expect(message).not.toContain("<users/116290636676747438957>");
  });
});

describe("buildApprovalMessage", () => {
  it("adds ticket workstreams and approval mentions", () => {
    const message = buildApprovalMessage(request({ status: "Reviewing" })).text;

    expect(message).toContain(
      "*Author*: <users/116290636676747438957>",
    );
    expect(message).toContain(
      "- https://github.com/acme/app/pull/42 - [Initial Booking] - [123]",
    );
    expect(message).toContain("<users/110747127843619780155>");
    expect(message).toContain("<users/113083852474689642770>");
    expect(message.match(/<users\/116290636676747438957>/g)).toHaveLength(1);
    expect(message).not.toContain("[URGENT]");
  });
});
