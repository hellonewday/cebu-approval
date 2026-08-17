import { describe, expect, it } from "vitest";

import { buildDashboardData } from "@/lib/dashboard/analytics";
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
    description: "Dashboard analytics test request.",
    ticket_references: [101],
    ticket_workstreams: [
      { ticket_reference: 101, workstream: "Initial Booking" },
    ],
    is_urgent: false,
    status: "Reviewing",
    created_at: "2026-07-27T09:00:00.000Z",
    updated_at: "2026-07-27T09:00:00.000Z",
    approved_at: null,
    released_at: null,
    release_workstreams: [],
    ...overrides,
  };
}

describe("buildDashboardData", () => {
  it("builds productivity, service, and release workstream metrics", () => {
    const dashboard = buildDashboardData(
      [
        request({ is_urgent: true }),
        request({
          id: "00000000-0000-0000-0000-000000000002",
          author_name: "Nguyen Hoang Minh (minhnh1)",
          service_names: ["lift-be-initial-booking", "lift-be-ancillary"],
          status: "Approved",
          created_at: "2026-07-26T09:00:00.000Z",
          updated_at: "2026-07-26T11:00:00.000Z",
          approved_at: "2026-07-26T11:00:00.000Z",
        }),
        request({
          id: "00000000-0000-0000-0000-000000000003",
          service_names: ["lift-be-ancillary"],
          status: "Release",
          created_at: "2026-07-10T09:00:00.000Z",
          updated_at: "2026-07-27T12:00:00.000Z",
          approved_at: "2026-07-11T09:00:00.000Z",
          released_at: "2026-07-27T12:00:00.000Z",
          release_workstreams: ["Initial Booking", "Ancillary"],
        }),
        request({
          id: "00000000-0000-0000-0000-000000000004",
          author_name: "Nguyen Duc Tuan (tuannd4)",
          service_names: ["lift-be-trip"],
          status: "Release",
          created_at: "2026-06-20T09:00:00.000Z",
          updated_at: "2026-06-25T12:00:00.000Z",
          approved_at: "2026-06-24T09:00:00.000Z",
          released_at: "2026-06-25T12:00:00.000Z",
        }),
      ],
      new Date("2026-07-28T12:00:00.000Z"),
    );

    expect(dashboard.counts).toEqual({
      total: 4,
      reviewing: 1,
      approved: 1,
      released: 2,
      urgent: 1,
    });
    expect(dashboard.windows.find((window) => window.days === 3)).toMatchObject({
      submitted: 2,
      approved: 1,
      released: 1,
      urgent: 1,
    });
    expect(
      dashboard.statusBreakdown.find((item) => item.status === "Release"),
    ).toMatchObject({ count: 2, percentage: 50 });
    expect(
      dashboard.serviceBreakdown.find(
        (service) => service.name === "lift-be-ancillary",
      ),
    ).toMatchObject({ total: 2, approved: 1, released: 1 });
    expect(dashboard.releaseWorkstreams).toEqual([
      { name: "Ancillary", released: 1 },
      { name: "Initial Booking", released: 1 },
      { name: "Unassigned workstream", released: 1 },
    ]);
    expect(
      dashboard.authorProductivity.find((author) => author.handle === "dongmtt"),
    ).toMatchObject({ submitted: 2, reviewing: 1, released: 1, urgent: 1 });
  });
});
