import { z } from "zod";

import {
  AUTHOR_NAMES,
  RELEASE_WORKSTREAMS,
  SERVICE_NAMES,
} from "@/lib/pull-requests/options";

const requiredString = (fieldName: string) =>
  z.string().trim().min(1, `${fieldName} is required.`);

const dynamicFieldSchema = z.object({
  value: z.string(),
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
    pullRequestUrls: pullRequestUrlsSchema,
    description: requiredString("Description"),
    ticketReferences: ticketReferencesSchema,
    isUrgent: z.boolean().optional().default(false),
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
    pullRequestUrls: z.array(dynamicFieldSchema).min(1),
    description: requiredString("Description"),
    ticketReferences: z.array(z.string()).min(1),
    isUrgent: z.boolean().default(false),
  })
  .superRefine((values, ctx) => {
    const normalizedUrls = values.pullRequestUrls
      .map((field) => field.value.trim())
      .filter(Boolean);
    const indexByUrl = new Map<string, number>();

    if (normalizedUrls.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one pull request URL is required.",
        path: ["pullRequestUrls", 0, "value"],
      });
      return;
    }

    values.pullRequestUrls.forEach((field, index) => {
      const url = field.value.trim();

      if (!url) {
        return;
      }

      if (!isHttpUrl(url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter a valid HTTP or HTTPS pull request URL.",
          path: ["pullRequestUrls", index, "value"],
        });
        return;
      }

      if (indexByUrl.has(url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Duplicate pull request URLs are not allowed.",
          path: ["pullRequestUrls", index, "value"],
        });
        return;
      }

      indexByUrl.set(url, index);
    });

    const normalizedTickets = values.ticketReferences
      .map((ticket) => ticket.trim())
      .filter(Boolean);

    if (normalizedTickets.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one ticket number is required.",
        path: ["ticketReferences"],
      });
      return;
    }

    values.ticketReferences.forEach((value) => {
      const ticket = value.trim();

      if (!ticket) {
        return;
      }

      if (!/^\d+$/.test(ticket)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ticket number must contain digits only.",
          path: ["ticketReferences"],
        });
        return;
      }

      if (Number(ticket) <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ticket number must be greater than zero.",
          path: ["ticketReferences"],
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
    pullRequestUrls: values.pullRequestUrls.map((field) => field.value),
    description: values.description,
    ticketReferences: values.ticketReferences,
    isUrgent: values.isUrgent,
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
