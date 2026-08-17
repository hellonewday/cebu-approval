"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  GitPullRequestArrow,
  Link2,
  ListChecks,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { BadgeInput } from "@/components/ui/badge-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AUTHOR_NAMES,
  RELEASE_WORKSTREAMS,
  SERVICE_NAMES,
} from "@/lib/pull-requests/options";
import { cn } from "@/lib/utils";
import {
  pullRequestFormSchema,
  type PullRequestFormValues,
  toCreatePullRequestPayload,
} from "@/lib/validations/pull-request";
import type { ApiResponse, CreatePullRequestResult } from "@/types/pull-request";

const defaultValues: PullRequestFormValues = {
  authorName: "",
  serviceNames: [],
  pullRequestItems: [{ url: "", workstream: "", ticketReference: "" }],
  description: "",
};

async function readApiResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
}

function FieldGroup({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof GitPullRequestArrow;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-background text-primary shadow-sm">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {detail}
        </p>
      </div>
    </div>
  );
}

export function SubmitRequestForm() {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<PullRequestFormValues>({
    resolver: zodResolver(pullRequestFormSchema),
    defaultValues,
  });

  const {
    fields: pullRequestFields,
    append: appendPullRequest,
    remove: removePullRequest,
  } = useFieldArray({
    control,
    name: "pullRequestItems",
  });
  const pullRequestItems =
    useWatch({
      control,
      name: "pullRequestItems",
    }) ?? [];
  const completedPullRequestCount = pullRequestItems.filter(
    (item) =>
      item.url.trim() && item.workstream.trim() && item.ticketReference.trim(),
  ).length;

  async function onSubmit(values: PullRequestFormValues) {
    const payload = toCreatePullRequestPayload(values);

    const response = await fetch("/api/pull-requests", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = await readApiResponse<CreatePullRequestResult>(response);

    if (result.data?.notificationSent) {
      toast.success("Request submitted and approval notification sent.");
    } else {
      toast.warning(
        result.data?.warning ??
          "Request saved, but the approval notification could not be sent.",
      );
    }

    reset(defaultValues);
    router.push("/reviewing");
    router.refresh();
  }

  return (
    <Card className="overflow-hidden border-slate-200 shadow-md shadow-slate-200/70">
      <CardHeader className="border-b bg-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              Request details
            </CardTitle>
            <p className="mt-2 text-sm text-muted-foreground">
              Build a clean approval packet from the PRs you want reviewed.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {completedPullRequestCount}/{pullRequestFields.length} PR ready
          </div>
        </div>
      </CardHeader>
      <form
        onSubmit={handleSubmit((values) =>
          onSubmit(values).catch((error) => {
            toast.error(
              error instanceof Error
                ? error.message
                : "The request could not be submitted.",
            );
          }),
        )}
      >
        <CardContent className="space-y-8 pt-6">
          <div className="grid gap-5 lg:grid-cols-[0.3fr_0.7fr] lg:items-start">
            <FieldGroup
              icon={GitPullRequestArrow}
              title="Developer"
              detail="Pick the author that should be tagged in the approval message."
            />
            <div className="grid gap-2">
              <Label htmlFor="authorName">Author name</Label>
              <Input
                id="authorName"
                list="authorNameOptions"
                placeholder="Type to search author"
                autoComplete="off"
                className={cn(
                  "h-11 bg-background",
                  errors.authorName && "border-destructive",
                )}
                disabled={isSubmitting}
                {...register("authorName")}
              />
              <datalist id="authorNameOptions">
                {AUTHOR_NAMES.map((author) => (
                  <option key={author} value={author}>
                    {author}
                  </option>
                ))}
              </datalist>
              {errors.authorName ? (
                <p className="text-sm text-destructive">
                  {errors.authorName.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.3fr_0.7fr] lg:items-start">
            <FieldGroup
              icon={ListChecks}
              title="Services"
              detail="Select every backend service touched by this request."
            />
            <div className="grid gap-2">
              <Label htmlFor="serviceNames">Services</Label>
              <Controller
                name="serviceNames"
                control={control}
                render={({ field }) => (
                  <BadgeInput
                    values={field.value}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                    options={SERVICE_NAMES}
                    placeholder="service-a, service-b"
                  />
                )}
              />
              {errors.serviceNames ? (
                <p className="text-sm text-destructive">
                  {errors.serviceNames.message ??
                    errors.serviceNames[0]?.message ??
                    "Choose at least one supported service."}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.3fr_0.7fr] lg:items-start">
            <FieldGroup
              icon={Link2}
              title="Pull request packets"
              detail="Each row keeps the PR link, workstream, and ticket ID together."
            />
            <div className="grid gap-3">
              <div className="flex items-center justify-between gap-3">
                <Label>Pull requests</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={isSubmitting}
                  onClick={() =>
                    appendPullRequest({
                      url: "",
                      workstream: "",
                      ticketReference: "",
                    })
                  }
                >
                  <Plus className="h-4 w-4" />
                  Add PR
                </Button>
              </div>
              <div className="space-y-3">
                {pullRequestFields.map((field, index) => {
                  const row = pullRequestItems[index];
                  const rowReady = Boolean(
                    row?.url.trim() &&
                      row?.workstream.trim() &&
                      row?.ticketReference.trim(),
                  );

                  return (
                    <div
                      key={field.id}
                      className={cn(
                        "grid gap-3 rounded-md border bg-background p-3 shadow-sm transition-colors",
                        rowReady && "border-emerald-200 bg-emerald-50/40",
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary text-xs">
                            {index + 1}
                          </span>
                          PR packet
                        </div>
                        {rowReady ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Ready
                          </span>
                        ) : null}
                      </div>
                      <div className="grid gap-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_auto]">
                        <Input
                          placeholder="https://github.com/org/repo/pull/123"
                          disabled={isSubmitting}
                          className="bg-card"
                          {...register(`pullRequestItems.${index}.url`)}
                        />
                        <select
                          className={cn(
                            "flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm ring-offset-background",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                            "disabled:cursor-not-allowed disabled:opacity-50",
                          )}
                          disabled={isSubmitting}
                          {...register(`pullRequestItems.${index}.workstream`)}
                        >
                          <option value="">Workstream</option>
                          {RELEASE_WORKSTREAMS.map((workstream) => (
                            <option key={workstream} value={workstream}>
                              {workstream}
                            </option>
                          ))}
                        </select>
                        <Input
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="Ticket ID"
                          disabled={isSubmitting}
                          className="bg-card"
                          {...register(
                            `pullRequestItems.${index}.ticketReference`,
                          )}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Remove pull request"
                          disabled={
                            isSubmitting || pullRequestFields.length === 1
                          }
                          onClick={() => removePullRequest(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      {errors.pullRequestItems?.[index]?.url ? (
                        <p className="text-sm text-destructive">
                          {errors.pullRequestItems[index]?.url?.message}
                        </p>
                      ) : null}
                      {errors.pullRequestItems?.[index]?.workstream ? (
                        <p className="text-sm text-destructive">
                          {errors.pullRequestItems[index]?.workstream?.message}
                        </p>
                      ) : null}
                      {errors.pullRequestItems?.[index]?.ticketReference ? (
                        <p className="text-sm text-destructive">
                          {
                            errors.pullRequestItems[index]?.ticketReference
                              ?.message
                          }
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.3fr_0.7fr] lg:items-start">
            <FieldGroup
              icon={Send}
              title="Reviewer context"
              detail="Write the summary that becomes the release note later."
            />
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Summarize the change and what reviewers should know."
                disabled={isSubmitting}
                className="min-h-32 bg-background"
                {...register("description")}
              />
              {errors.description ? (
                <p className="text-sm text-destructive">
                  {errors.description.message}
                </p>
              ) : null}
            </div>
          </div>
        </CardContent>

        <CardFooter className="justify-between gap-4 border-t bg-muted/40">
          <p className="hidden text-sm text-muted-foreground sm:block">
            {completedPullRequestCount > 0
              ? `${completedPullRequestCount} PR packet ready for review.`
              : "Add a PR packet to start the review flow."}
          </p>
          <Button type="submit" className="gap-2" disabled={isSubmitting}>
            <Send className="h-4 w-4" />
            {isSubmitting ? "Submitting..." : "Submit Request"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
