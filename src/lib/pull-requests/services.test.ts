import { describe, expect, it } from "vitest";

import {
  getServicePipelineRequirements,
  getUniqueServiceNames,
} from "@/lib/pull-requests/services";
import type { PullRequest } from "@/types/pull-request";

function request(overrides: Partial<PullRequest>): PullRequest {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    author_name: "Dong Mai Thanh Tri (dongmtt)",
    service_names: ["lift-be-initial-booking"],
    pull_request_urls: ["https://github.com/acme/app/pull/1"],
    pull_request_items: [
      {
        url: "https://github.com/acme/app/pull/1",
        ticket_reference: 101,
        workstream: "Initial Booking",
      },
    ],
    description: "Service helper test request.",
    ticket_references: [101],
    ticket_workstreams: [
      { ticket_reference: 101, workstream: "Initial Booking" },
    ],
    is_urgent: false,
    status: "Approved",
    created_at: "2026-07-28T09:00:00.000Z",
    updated_at: "2026-07-28T09:00:00.000Z",
    approved_at: "2026-07-28T09:00:00.000Z",
    released_at: null,
    release_workstreams: [],
    ...overrides,
  };
}

describe("service pipeline requirements", () => {
  it("requires one pipeline per unique approved service", () => {
    const requests = [
      request({ service_names: ["lift-be-initial-booking"] }),
      request({
        id: "00000000-0000-0000-0000-000000000002",
        service_names: ["lift-be-initial-booking"],
      }),
      request({
        id: "00000000-0000-0000-0000-000000000003",
        service_names: ["lift-be-availability"],
      }),
      request({
        id: "00000000-0000-0000-0000-000000000004",
        service_names: ["lift-be-availability"],
      }),
    ];

    expect(getUniqueServiceNames(requests)).toEqual([
      "lift-be-availability",
      "lift-be-initial-booking",
    ]);
    expect(getServicePipelineRequirements(requests)).toEqual([
      { name: "lift-be-availability", requestCount: 2 },
      { name: "lift-be-initial-booking", requestCount: 2 },
    ]);
  });

  it("counts a multi-service request once per service", () => {
    expect(
      getServicePipelineRequirements([
        request({
          service_names: [
            "lift-be-trip",
            "lift-be-trip",
            "lift-be-ancillary",
          ],
        }),
      ]),
    ).toEqual([
      { name: "lift-be-ancillary", requestCount: 1 },
      { name: "lift-be-trip", requestCount: 1 },
    ]);
  });
});
