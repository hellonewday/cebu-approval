import { describe, expect, it, vi } from "vitest";

import {
  buildApprovalMessage,
  buildReleaseMessage,
  buildUrgentMessage,
} from "@/lib/google-chat/messages";
import type { PullRequest } from "@/types/pull-request";

function request(overrides: Partial<PullRequest>): PullRequest {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    author_name: "Đông Mai Thanh Trí (dongmtt)",
    service_names: ["lift-be-initial-booking"],
    pull_request_urls: ["https://github.com/acme/app/pull/42"],
    description: "Release approval for API changes.",
    ticket_references: [123],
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
  it("builds the QA approval template with unique services, tickets, and PRs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 6, 28, 8, 15));

    const message = buildReleaseMessage(
      [
        request({}),
        request({
          id: "00000000-0000-0000-0000-000000000002",
          author_name: "Nguyễn Hoàng Minh (minhnh1)",
          service_names: ["lift-be-initial-booking", "lift-be-availability"],
          pull_request_urls: [
            "https://github.com/acme/app/pull/42",
            "https://github.com/acme/app/pull/43",
          ],
          ticket_references: [123, 456],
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
    expect(message.match(/- 123/g)).toHaveLength(1);
    expect(
      message.match(/- \[dongmtt\] https:\/\/github.com\/acme\/app\/pull\/42/g),
    ).toHaveLength(1);
    expect(message).toContain(
      "- [minhnh1] https://github.com/acme/app/pull/43",
    );
    expect(message).toContain(
      "- lift-be-availability: https://console.cloud.google.com/cloud-build/builds/availability",
    );
    expect(message).toContain(
      "- lift-be-initial-booking: https://console.cloud.google.com/cloud-build/builds/booking",
    );

    vi.useRealTimers();
  });
});

describe("buildApprovalMessage", () => {
  it("prefixes pull request URLs with the author handle", () => {
    const message = buildApprovalMessage(request({ status: "Reviewing" })).text;

    expect(message).toContain(
      "- [dongmtt] https://github.com/acme/app/pull/42",
    );
  });
});

describe("buildUrgentMessage", () => {
  it("builds the direct escalation message with the author full name", () => {
    const message = buildUrgentMessage(
      request({
        author_name: "Nguyen Van A (vana)",
        pull_request_urls: ["https://github.com/acme/app/pull/99"],
        ticket_references: [789],
      }),
    ).text;

    expect(message).toBe(
      "Anh Hải ơi, check giúp Nguyen Van A PR này với: https://github.com/acme/app/pull/99, đang cần gấp rồi. ticket đây, anh check liền nhé: https://dev.azure.com/cebupacific/PR00211%20-%20Project%20Lift/_workitems/edit/789",
    );
  });
});
