import { describe, expect, it } from "vitest";

import {
  createPullRequestSchema,
  releasePullRequestsSchema,
} from "@/lib/validations/pull-request";

describe("createPullRequestSchema", () => {
  it("trims text, filters empty dynamic fields, and normalizes numeric tickets", () => {
    const result = createPullRequestSchema.parse({
      authorName: "  Đông Mai Thanh Trí (dongmtt) ",
      serviceNames: [" lift-be-initial-booking "],
      pullRequestUrls: ["  https://github.com/acme/app/pull/42  ", ""],
      description: "  Release approval for API changes. ",
      ticketReferences: ["  123 ", ""],
      isUrgent: true,
    });

    expect(result).toEqual({
      authorName: "Đông Mai Thanh Trí (dongmtt)",
      serviceNames: ["lift-be-initial-booking"],
      pullRequestUrls: ["https://github.com/acme/app/pull/42"],
      description: "Release approval for API changes.",
      ticketReferences: [123],
      isUrgent: true,
    });
  });

  it("requires at least one valid HTTP or HTTPS pull request URL", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: "Đông Mai Thanh Trí (dongmtt)",
        serviceNames: ["lift-be-initial-booking"],
        pullRequestUrls: ["ftp://github.com/acme/app/pull/42"],
        description: "Release approval for API changes.",
        ticketReferences: [123],
        isUrgent: false,
      }),
    ).toThrow("Enter a valid HTTP or HTTPS pull request URL.");
  });

  it("rejects duplicate pull request URLs after trimming", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: "Đông Mai Thanh Trí (dongmtt)",
        serviceNames: ["lift-be-initial-booking"],
        pullRequestUrls: [
          "https://github.com/acme/app/pull/42",
          " https://github.com/acme/app/pull/42 ",
        ],
        description: "Release approval for API changes.",
        ticketReferences: [123],
        isUrgent: false,
      }),
    ).toThrow("Duplicate pull request URLs are not allowed.");
  });

  it("requires at least one numeric ticket number", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: "Đông Mai Thanh Trí (dongmtt)",
        serviceNames: ["lift-be-initial-booking"],
        pullRequestUrls: ["https://github.com/acme/app/pull/42"],
        description: "Release approval for API changes.",
        ticketReferences: ["CEBU-123"],
        isUrgent: false,
      }),
    ).toThrow("Ticket number must contain digits only.");

    expect(() =>
      createPullRequestSchema.parse({
        authorName: "Đông Mai Thanh Trí (dongmtt)",
        serviceNames: ["lift-be-initial-booking"],
        pullRequestUrls: ["https://github.com/acme/app/pull/42"],
        description: "Release approval for API changes.",
        ticketReferences: [],
        isUrgent: false,
      }),
    ).toThrow("At least one ticket number is required.");
  });

  it("requires an approved author and at least one approved service", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: "Ada Lovelace",
        serviceNames: ["lift-be-initial-booking"],
        pullRequestUrls: ["https://github.com/acme/app/pull/42"],
        description: "Release approval for API changes.",
        ticketReferences: [123],
        isUrgent: false,
      }),
    ).toThrow("Choose an author from the list.");

    expect(() =>
      createPullRequestSchema.parse({
        authorName: "Đông Mai Thanh Trí (dongmtt)",
        serviceNames: ["unknown-service"],
        pullRequestUrls: ["https://github.com/acme/app/pull/42"],
        description: "Release approval for API changes.",
        ticketReferences: [123],
        isUrgent: false,
      }),
    ).toThrow("Choose services from the supported service list.");
  });
});

describe("releasePullRequestsSchema", () => {
  it("requires at least one valid pipeline URL", () => {
    expect(
      releasePullRequestsSchema.parse({
        pipelineUrls: [" https://console.cloud.google.com/cloud-build/builds/1 "],
        workstreams: ["Initial Booking"],
      }),
    ).toEqual({
      pipelineUrls: ["https://console.cloud.google.com/cloud-build/builds/1"],
      workstreams: ["Initial Booking"],
    });

    expect(() =>
      releasePullRequestsSchema.parse({
        pipelineUrls: [],
        workstreams: ["Initial Booking"],
      }),
    ).toThrow("At least one pipeline URL is required.");
  });

  it("requires at least one supported release workstream", () => {
    expect(() =>
      releasePullRequestsSchema.parse({
        pipelineUrls: ["https://console.cloud.google.com/cloud-build/builds/1"],
        workstreams: [],
      }),
    ).toThrow("At least one workstream is required.");

    expect(() =>
      releasePullRequestsSchema.parse({
        pipelineUrls: ["https://console.cloud.google.com/cloud-build/builds/1"],
        workstreams: ["Trip"],
      }),
    ).toThrow("Choose workstreams from the supported list.");
  });
});
