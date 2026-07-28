"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Send, Trash2 } from "lucide-react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AUTHOR_NAMES, SERVICE_NAMES } from "@/lib/pull-requests/options";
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
  pullRequestUrls: [{ value: "" }],
  description: "",
  ticketReferences: [],
  isUrgent: false,
};

async function readApiResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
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
    name: "pullRequestUrls",
  });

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
    <Card>
      <CardHeader>
        <CardTitle>Request details</CardTitle>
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
        <CardContent className="space-y-6">
          <div className="grid gap-2">
            <Label htmlFor="authorName">Author name</Label>
            <select
              id="authorName"
              className={cn(
                "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                !errors.authorName && "text-foreground",
              )}
              disabled={isSubmitting}
              {...register("authorName")}
            >
              <option value="">Select author</option>
              {AUTHOR_NAMES.map((author) => (
                <option key={author} value={author}>
                  {author}
                </option>
              ))}
            </select>
            {errors.authorName ? (
              <p className="text-sm text-destructive">
                {errors.authorName.message}
              </p>
            ) : null}
          </div>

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

          <div className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <Label>Pull request URLs</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={isSubmitting}
                onClick={() => appendPullRequest({ value: "" })}
              >
                <Plus className="h-4 w-4" />
                Add URL
              </Button>
            </div>
            <div className="space-y-3">
              {pullRequestFields.map((field, index) => (
                <div key={field.id} className="grid gap-2">
                  <div className="flex gap-2">
                    <Input
                      placeholder="https://github.com/org/repo/pull/123"
                      disabled={isSubmitting}
                      {...register(`pullRequestUrls.${index}.value`)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Remove pull request URL"
                      disabled={isSubmitting || pullRequestFields.length === 1}
                      onClick={() => removePullRequest(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {errors.pullRequestUrls?.[index]?.value ? (
                    <p className="text-sm text-destructive">
                      {errors.pullRequestUrls[index]?.value?.message}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Summarize the change and what reviewers should know."
              disabled={isSubmitting}
              {...register("description")}
            />
            {errors.description ? (
              <p className="text-sm text-destructive">
                {errors.description.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="ticketReferences">Ticket IDs</Label>
            <Controller
              name="ticketReferences"
              control={control}
              render={({ field }) => (
                <BadgeInput
                  values={field.value}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                  inputMode="numeric"
                  pattern="[0-9,]*"
                  placeholder="12345, 67890"
                />
              )}
            />
            {errors.ticketReferences ? (
              <p className="text-sm text-destructive">
                {errors.ticketReferences.message ??
                  "Enter at least one numeric ticket ID."}
              </p>
            ) : null}
          </div>

          <Controller
            name="isUrgent"
            control={control}
            render={({ field }) => (
              <div className="flex items-center gap-3 rounded-md border bg-background p-4">
                <Checkbox
                  id="isUrgent"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isSubmitting}
                />
                <Label htmlFor="isUrgent">Urgent request</Label>
              </div>
            )}
          />
        </CardContent>

        <CardFooter className="justify-end">
          <Button type="submit" className="gap-2" disabled={isSubmitting}>
            <Send className="h-4 w-4" />
            {isSubmitting ? "Submitting..." : "Submit Request"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
