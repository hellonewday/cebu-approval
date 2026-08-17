import { describe, expect, it } from "vitest";

import { AUTHOR_NAMES } from "@/lib/pull-requests/options";
import {
  createPullRequestSchema,
  releasePullRequestsSchema,
} from "@/lib/validations/pull-request";

const AUTHOR = AUTHOR_NAMES[0];

describe("createPullRequestSchema", () => {
  it("trims text, filters empty dynamic fields, and normalizes PR items", () => {
    const result = createPullRequestSchema.parse({
      authorName: `  ${AUTHOR} `,
      serviceNames: [" lift-be-initial-booking "],
      description: "  Release approval for API changes. ",
      pullRequestItems: [
        {
          url: "  https://github.com/acme/app/pull/42  ",
          workstream: " Initial Booking ",
          ticketReference: "  123 ",
        },
        { url: "", workstream: "", ticketReference: "" },
      ],
    });

    expect(result).toEqual({
      authorName: AUTHOR,
      serviceNames: ["lift-be-initial-booking"],
      description: "Release approval for API changes.",
      pullRequestItems: [
        {
          url: "https://github.com/acme/app/pull/42",
          workstream: "Initial Booking",
          ticketReference: 123,
        },
      ],
    });
  });

  it("requires at least one valid HTTP or HTTPS pull request URL", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: AUTHOR,
        serviceNames: ["lift-be-initial-booking"],
        description: "Release approval for API changes.",
        pullRequestItems: [
          {
            url: "ftp://github.com/acme/app/pull/42",
            workstream: "Initial Booking",
            ticketReference: 123,
          },
        ],
      }),
    ).toThrow("Enter a valid HTTP or HTTPS pull request URL.");
  });

  it("rejects duplicate pull request URLs after trimming", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: AUTHOR,
        serviceNames: ["lift-be-initial-booking"],
        description: "Release approval for API changes.",
        pullRequestItems: [
          {
            url: "https://github.com/acme/app/pull/42",
            workstream: "Initial Booking",
            ticketReference: 123,
          },
          {
            url: " https://github.com/acme/app/pull/42 ",
            workstream: "Ancillary",
            ticketReference: 456,
          },
        ],
      }),
    ).toThrow("Duplicate pull request URLs are not allowed.");
  });

  it("requires each PR item to have a numeric ticket and supported workstream", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: AUTHOR,
        serviceNames: ["lift-be-initial-booking"],
        description: "Release approval for API changes.",
        pullRequestItems: [
          {
            url: "https://github.com/acme/app/pull/42",
            workstream: "Initial Booking",
            ticketReference: "CEBU-123",
          },
        ],
      }),
    ).toThrow("Ticket number must contain digits only.");

    expect(() =>
      createPullRequestSchema.parse({
        authorName: AUTHOR,
        serviceNames: ["lift-be-initial-booking"],
        description: "Release approval for API changes.",
        pullRequestItems: [],
      }),
    ).toThrow("At least one pull request is required.");

    expect(() =>
      createPullRequestSchema.parse({
        authorName: AUTHOR,
        serviceNames: ["lift-be-initial-booking"],
        description: "Release approval for API changes.",
        pullRequestItems: [
          {
            url: "https://github.com/acme/app/pull/42",
            workstream: "Trip",
            ticketReference: 123,
          },
        ],
      }),
    ).toThrow("Choose a workstream from the supported list.");
  });

  it("requires an approved author and at least one approved service", () => {
    expect(() =>
      createPullRequestSchema.parse({
        authorName: "Ada Lovelace",
        serviceNames: ["lift-be-initial-booking"],
        description: "Release approval for API changes.",
        pullRequestItems: [
          {
            url: "https://github.com/acme/app/pull/42",
            workstream: "Initial Booking",
            ticketReference: 123,
          },
        ],
      }),
    ).toThrow("Choose an author from the list.");

    expect(() =>
      createPullRequestSchema.parse({
        authorName: AUTHOR,
        serviceNames: ["unknown-service"],
        description: "Release approval for API changes.",
        pullRequestItems: [
          {
            url: "https://github.com/acme/app/pull/42",
            workstream: "Initial Booking",
            ticketReference: 123,
          },
        ],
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
