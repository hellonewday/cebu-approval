"use client";

import { useCallback, useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Inbox, Plus, Rocket, RotateCw, Trash2 } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";

import { RequestCard } from "@/components/pull-requests/request-card";
import { RequestListSkeleton } from "@/components/pull-requests/request-list-skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  releasePullRequestsFormSchema,
  type ReleasePullRequestsFormValues,
  toReleasePullRequestsPayload,
} from "@/lib/validations/pull-request";
import type {
  ApiResponse,
  PullRequest,
  ReleasePullRequestsResult,
} from "@/types/pull-request";

async function readApiResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
}

const defaultReleaseValues: ReleasePullRequestsFormValues = {
  pipelineUrls: [{ value: "" }],
};

export function ApprovedRequestsPage() {
  const [requests, setRequests] = useState<PullRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [releasing, setReleasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    getValues,
    reset,
    formState: { errors },
  } = useForm<ReleasePullRequestsFormValues>({
    resolver: zodResolver(releasePullRequestsFormSchema),
    defaultValues: defaultReleaseValues,
  });
  const {
    fields: pipelineFields,
    append: appendPipeline,
    remove: removePipeline,
  } = useFieldArray({
    control,
    name: "pipelineUrls",
  });

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/pull-requests?status=Approved", {
        cache: "no-store",
      });
      const payload = await readApiResponse<PullRequest[]>(response);
      setRequests(payload.data ?? []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Approved requests could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function sendAllToRelease(values: ReleasePullRequestsFormValues) {
    const releasePayload = toReleasePullRequestsPayload(values);
    setReleasing(true);

    try {
      const response = await fetch("/api/pull-requests/release", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(releasePayload),
      });
      const result = await readApiResponse<ReleasePullRequestsResult>(response);
      toast.success(
        `${result.data?.releasedRequests.length ?? 0} request(s) sent to release.`,
      );
      setConfirmOpen(false);
      reset(defaultReleaseValues);
      await loadRequests();
    } catch (releaseError) {
      toast.error(
        releaseError instanceof Error
          ? releaseError.message
          : "The release request could not be sent.",
      );
    } finally {
      setReleasing(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={handleSubmit(
          () => setConfirmOpen(true),
          () => toast.error("Enter at least one valid pipeline URL."),
        )}
        className="mb-6 space-y-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Approved</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal">
              Approved requests
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Approved requests waiting for a consolidated release notification.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={() => void loadRequests()}
              disabled={loading || releasing}
            >
              <RotateCw className="h-4 w-4" />
              Retry
            </Button>

            <Button
              type="submit"
              className="gap-2"
              disabled={loading || releasing || requests.length === 0}
            >
              <Rocket className="h-4 w-4" />
              {releasing ? "Sending..." : "Send All to Release"}
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Pipeline URLs</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={releasing}
                onClick={() => appendPipeline({ value: "" })}
              >
                <Plus className="h-4 w-4" />
                Add URL
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {pipelineFields.map((field, index) => (
              <div key={field.id} className="grid gap-2">
                <div className="flex gap-2">
                  <div className="grid flex-1 gap-2">
                    <Label htmlFor={`pipeline-${index}`} className="sr-only">
                      Pipeline URL {index + 1}
                    </Label>
                    <Input
                      id={`pipeline-${index}`}
                      placeholder="https://console.cloud.google.com/cloud-build/builds/..."
                      disabled={releasing}
                      {...register(`pipelineUrls.${index}.value`)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Remove pipeline URL"
                    disabled={releasing || pipelineFields.length === 1}
                    onClick={() => removePipeline(index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {errors.pipelineUrls?.[index]?.value ? (
                  <p className="text-sm text-destructive">
                    {errors.pipelineUrls[index]?.value?.message}
                  </p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      </form>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!releasing) {
            setConfirmOpen(open);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send all approved requests?</AlertDialogTitle>
            <AlertDialogDescription>
              This sends one release notification for the currently approved
              requests and marks those exact records as Release after Google
              Chat accepts the message.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={releasing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={releasing}
              onClick={(event) => {
                event.preventDefault();
                void sendAllToRelease(getValues());
              }}
            >
              {releasing ? "Sending..." : "Send to Release"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {loading ? <RequestListSkeleton /> : null}

      {!loading && error ? (
        <EmptyState
          icon={Inbox}
          title="Unable to load approved requests"
          description={error}
          action={
            <Button className="gap-2" onClick={() => void loadRequests()}>
              <RotateCw className="h-4 w-4" />
              Retry
            </Button>
          }
        />
      ) : null}

      {!loading && !error && requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="There are no approved requests ready for release."
          description="Approved requests will appear here after they are approved from the Reviewing page."
        />
      ) : null}

      {!loading && !error && requests.length > 0 ? (
        <div className="grid gap-4">
          {requests.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
