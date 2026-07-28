import { describe, expect, it, vi } from "vitest";

import { buildReleaseMessage } from "@/lib/google-chat/messages";
import type { PullRequest } from "@/types/pull-request";

function request(overrides: Partial<PullRequest>): PullRequest {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    author_name: "Ada Lovelace",
    service_names: ["lift-be-initial-booking"],
    pull_request_urls: ["https://github.com/acme/app/pull/42"],
    description: "Release approval for API changes.",
    ticket_references: [123],
    is_urgent: false,
    status: "Approved",
    created_at: "2026-07-28T10:00:00.000Z",
    updated_at: "2026-07-28T10:00:00.000Z",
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
          service_names: ["lift-be-initial-booking"],
          pull_request_urls: [
            "https://github.com/acme/app/pull/42",
            "https://github.com/acme/app/pull/43",
          ],
          ticket_references: [123, 456],
        }),
      ],
      ["https://console.cloud.google.com/cloud-build/builds/1"],
    ).text;

    expect(message).toContain("*[QA Approval Request] QA Deployment*");
    expect(message).toContain("*Service*: lift-be-initial-booking");
    expect(message).toContain("*Proposed time*: 10:15 AM");
    expect(message.match(/- 123/g)).toHaveLength(1);
    expect(message.match(/- https:\/\/github.com\/acme\/app\/pull\/42/g)).toHaveLength(1);
    expect(message).toContain("- https://github.com/acme/app/pull/43");
    expect(message).toContain("- https://console.cloud.google.com/cloud-build/builds/1");

    vi.useRealTimers();
  });
});
