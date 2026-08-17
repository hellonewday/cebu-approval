import { z } from "zod";

import {
  AUTHOR_NAMES,
  RELEASE_WORKSTREAMS,
  SERVICE_NAMES,
} from "@/lib/pull-requests/options";

const requiredString = (fieldName: string) =>
  z.string().trim().min(1, `${fieldName} is required.`);

const pullRequestItemFieldSchema = z.object({
  url: z.string(),
  ticketReference: z.string(),
  workstream: z.string(),
});

const releasePipelineFieldSchema = z.object({
  serviceName: z.string(),
  value: z.string(),
});

const ticketNumberValueSchema = z
  .string()
  .regex(/^\d+$/, "Ticket number must contain digits only.")
  .transform((value) => Number(value))
  .refine((value) => value > 0, "Ticket number must be greater than zero.");

function normalizeList(values: string[]) {
  return values.map((value) => value.trim()).filter(Boolean);
}

function normalizeMixedList(values: Array<number | string>) {
  return values.map((value) => String(value).trim()).filter(Boolean);
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values));
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function validateHttpUrls(
  urls: string[],
  requiredMessage: string,
  invalidMessage: string,
  addIssue: (index: number, message: string) => void,
) {
  if (urls.length === 0) {
    addIssue(0, requiredMessage);
    return;
  }

  urls.forEach((url, index) => {
    if (!isHttpUrl(url)) {
      addIssue(index, invalidMessage);
      return;
    }
  });
}

function validateUniquePullRequestUrls(
  urls: string[],
  addIssue: (index: number, message: string) => void,
) {
  const seen = new Set<string>();

  urls.forEach((url, index) => {
    if (seen.has(url)) {
      addIssue(index, "Duplicate pull request URLs are not allowed.");
      return;
    }

    seen.add(url);
  });
}

export const pullRequestUrlsSchema = z
  .array(z.string())
  .transform(normalizeList)
  .superRefine((urls, ctx) => {
    validateHttpUrls(
      urls,
      "At least one pull request URL is required.",
      "Enter a valid HTTP or HTTPS pull request URL.",
      (index, message) => {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message,
          path: [index],
        });
      },
    );
    validateUniquePullRequestUrls(urls, (index, message) => {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message,
        path: [index],
      });
    });
  });

export const ticketReferencesSchema = z
  .array(z.union([z.string(), z.number()]))
  .transform(normalizeMixedList)
  .pipe(
    z
      .array(ticketNumberValueSchema)
      .min(1, "At least one ticket number is required."),
  );

export const ticketWorkstreamsSchema = z
  .array(
    z.object({
      ticketReference: z.union([z.string(), z.number()]),
      workstream: z.string(),
    }),
  )
  .transform((tickets) =>
    tickets
      .map((ticket) => ({
        ticketReference: String(ticket.ticketReference).trim(),
        workstream: ticket.workstream.trim(),
      }))
      .filter((ticket) => ticket.ticketReference || ticket.workstream),
  )
  .pipe(
    z
      .array(
        z.object({
          ticketReference: ticketNumberValueSchema,
          workstream: z.enum(RELEASE_WORKSTREAMS, {
            message: "Choose a workstream from the supported list.",
          }),
        }),
      )
      .min(1, "At least one ticket number is required."),
  );

export const pullRequestItemsSchema = z
  .array(
    z.object({
      url: z.string(),
      ticketReference: z.union([z.string(), z.number()]),
      workstream: z.string(),
    }),
  )
  .transform((items) =>
    items
      .map((item) => ({
        url: item.url.trim(),
        ticketReference: String(item.ticketReference).trim(),
        workstream: item.workstream.trim(),
      }))
      .filter((item) => item.url || item.ticketReference || item.workstream),
  )
  .pipe(
    z
      .array(
        z.object({
          url: z
            .string()
            .refine(
              isHttpUrl,
              "Enter a valid HTTP or HTTPS pull request URL.",
            ),
          ticketReference: ticketNumberValueSchema,
          workstream: z.enum(RELEASE_WORKSTREAMS, {
            message: "Choose a workstream from the supported list.",
          }),
        }),
      )
      .min(1, "At least one pull request is required."),
  )
  .superRefine((items, ctx) => {
    validateUniquePullRequestUrls(items.map((item) => item.url), (index, message) => {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message,
        path: [index, "url"],
      });
    });
  });

export const authorNameSchema = z
  .string()
  .trim()
  .refine(
    (value) => AUTHOR_NAMES.includes(value as (typeof AUTHOR_NAMES)[number]),
    "Choose an author from the list.",
  );

export const serviceNamesSchema = z
  .array(z.string())
  .transform((values) => uniqueStrings(normalizeList(values)))
  .pipe(
    z
      .array(
        z.enum(SERVICE_NAMES, {
          message: "Choose services from the supported service list.",
        }),
      )
      .min(1, "At least one service is required."),
  );

export const pipelineUrlsSchema = z
  .array(z.string())
  .transform(normalizeList)
  .superRefine((urls, ctx) => {
    validateHttpUrls(
      urls,
      "At least one pipeline URL is required.",
      "Enter a valid HTTP or HTTPS pipeline URL.",
      (index, message) => {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message,
          path: [index],
        });
      },
    );
  });

export const releaseWorkstreamsSchema = z
  .array(z.string())
  .transform((values) => uniqueStrings(normalizeList(values)))
  .pipe(
    z
      .array(
        z.enum(RELEASE_WORKSTREAMS, {
          message: "Choose workstreams from the supported list.",
        }),
      )
      .min(1, "At least one workstream is required."),
  );

export const createPullRequestSchema = z
  .object({
    authorName: authorNameSchema,
    serviceNames: serviceNamesSchema,
    description: requiredString("Description"),
    pullRequestItems: pullRequestItemsSchema,
  })
  .strict();

export const pullRequestFormSchema = z
  .object({
    authorName: authorNameSchema,
    serviceNames: z
      .array(z.string())
      .min(1, "At least one service is required.")
      .superRefine((values, ctx) => {
        values.forEach((value, index) => {
          if (!SERVICE_NAMES.includes(value as (typeof SERVICE_NAMES)[number])) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Choose services from the supported service list.",
              path: [index],
            });
          }
        });
      }),
    pullRequestItems: z.array(pullRequestItemFieldSchema).min(1),
    description: requiredString("Description"),
  })
  .superRefine((values, ctx) => {
    const normalizedItems = values.pullRequestItems.filter(
      (item) =>
        item.url.trim() ||
        item.ticketReference.trim() ||
        item.workstream.trim(),
    );
    const indexByUrl = new Map<string, number>();

    if (normalizedItems.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one pull request is required.",
        path: ["pullRequestItems", 0, "url"],
      });
      return;
    }

    values.pullRequestItems.forEach((field, index) => {
      const url = field.url.trim();
      const ticket = field.ticketReference.trim();
      const workstream = field.workstream.trim();

      if (!url && !ticket && !workstream) {
        return;
      }

      if (!url) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pull request URL is required.",
          path: ["pullRequestItems", index, "url"],
        });
      } else if (!isHttpUrl(url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter a valid HTTP or HTTPS pull request URL.",
          path: ["pullRequestItems", index, "url"],
        });
      } else if (indexByUrl.has(url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Duplicate pull request URLs are not allowed.",
          path: ["pullRequestItems", index, "url"],
        });
      } else {
        indexByUrl.set(url, index);
      }

      if (!ticket) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ticket number is required.",
          path: ["pullRequestItems", index, "ticketReference"],
        });
      } else if (!/^\d+$/.test(ticket)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ticket number must contain digits only.",
          path: ["pullRequestItems", index, "ticketReference"],
        });
      } else if (Number(ticket) <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ticket number must be greater than zero.",
          path: ["pullRequestItems", index, "ticketReference"],
        });
      }

      if (!workstream) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Workstream is required.",
          path: ["pullRequestItems", index, "workstream"],
        });
      } else if (
        !RELEASE_WORKSTREAMS.includes(
          workstream as (typeof RELEASE_WORKSTREAMS)[number],
        )
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Choose a workstream from the supported list.",
          path: ["pullRequestItems", index, "workstream"],
        });
      }
    });
  });

export const releasePullRequestsSchema = z
  .object({
    pipelineUrls: pipelineUrlsSchema,
    workstreams: releaseWorkstreamsSchema,
  })
  .strict();

export const releasePullRequestsFormSchema = z
  .object({
    pipelineUrls: z.array(releasePipelineFieldSchema).min(1),
    workstreams: z
      .array(z.string())
      .min(1, "At least one workstream is required.")
      .superRefine((values, ctx) => {
        values.forEach((value, index) => {
          if (
            !RELEASE_WORKSTREAMS.includes(
              value as (typeof RELEASE_WORKSTREAMS)[number],
            )
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Choose workstreams from the supported list.",
              path: [index],
            });
          }
        });
      }),
  })
  .superRefine((values, ctx) => {
    const filledUrls = values.pipelineUrls
      .map((field, index) => ({
        index,
        value: field.value.trim(),
      }))
      .filter((field) => field.value);
    const normalizedUrls = filledUrls
      .map((field) => field.value.trim())
      .filter(Boolean);

    validateHttpUrls(
      normalizedUrls,
      "At least one pipeline URL is required.",
      "Enter a valid HTTP or HTTPS pipeline URL.",
      (index, message) => {
        const originalIndex = filledUrls[index]?.index ?? 0;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message,
          path: ["pipelineUrls", originalIndex, "value"],
        });
      },
    );
  });

export type PullRequestFormValues = z.infer<typeof pullRequestFormSchema>;
export type CreatePullRequestInput = z.infer<typeof createPullRequestSchema>;
export type ReleasePullRequestsFormValues = z.infer<
  typeof releasePullRequestsFormSchema
>;
export type ReleasePullRequestsInput = z.infer<typeof releasePullRequestsSchema>;

export function toCreatePullRequestPayload(
  values: PullRequestFormValues,
): CreatePullRequestInput {
  return createPullRequestSchema.parse({
    authorName: values.authorName,
    serviceNames: values.serviceNames,
    description: values.description,
    pullRequestItems: values.pullRequestItems,
  });
}

export function toReleasePullRequestsPayload(
  values: ReleasePullRequestsFormValues,
): ReleasePullRequestsInput {
  return releasePullRequestsSchema.parse({
    pipelineUrls: values.pipelineUrls.map((field) => field.value),
    workstreams: values.workstreams,
  });
}
