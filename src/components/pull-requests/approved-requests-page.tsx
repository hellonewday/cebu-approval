"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Inbox,
  Info,
  Rocket,
  RotateCw,
} from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RELEASE_WORKSTREAMS } from "@/lib/pull-requests/options";
import { getServicePipelineRequirements } from "@/lib/pull-requests/services";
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
  pipelineUrls: [],
  workstreams: [],
};

export function ApprovedRequestsPage() {
  const [requests, setRequests] = useState<PullRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [releasing, setReleasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [releaseMessageText, setReleaseMessageText] = useState("");
  const [releasedCount, setReleasedCount] = useState(0);
  const {
    register,
    control,
    setValue,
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
    replace: replacePipelines,
  } = useFieldArray({
    control,
    name: "pipelineUrls",
  });
  const pipelineValues =
    useWatch({
      control,
      name: "pipelineUrls",
    }) ?? [];
  const selectedWorkstreams =
    useWatch({
      control,
      name: "workstreams",
    }) ?? [];
  const serviceRequirements = useMemo(
    () => getServicePipelineRequirements(requests),
    [requests],
  );
  const completedPipelineCount = pipelineValues.filter((pipeline) =>
    pipeline.value.trim(),
  ).length;
  const requiredPipelineCount = serviceRequirements.length;
  const teamsReleaseMessageText = releaseMessageText.replaceAll("*", "");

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

  useEffect(() => {
    const currentPipelinesByService = new Map(
      getValues("pipelineUrls").map((pipeline) => [
        pipeline.serviceName,
        pipeline.value,
      ]),
    );

    replacePipelines(
      serviceRequirements.map((service) => ({
        serviceName: service.name,
        value: currentPipelinesByService.get(service.name) ?? "",
      })),
    );
  }, [getValues, replacePipelines, serviceRequirements]);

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
      const nextReleasedCount = result.data?.releasedRequests.length ?? 0;
      toast.success(
        `${nextReleasedCount} request(s) sent to release.`,
      );
      setReleasedCount(nextReleasedCount);
      setReleaseMessageText(result.data?.releaseMessageText ?? "");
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

  async function copyReleaseMessage() {
    try {
      await navigator.clipboard.writeText(teamsReleaseMessageText);
      toast.success("Release message copied.");
      setReleaseMessageText("");
      setReleasedCount(0);
    } catch {
      toast.error("The release message could not be copied.");
    }
  }

  function showPipelineUrlReminder() {
    toast.warning("Use the latest service pipeline URL.", {
      description:
        "Do not paste the pipeline URL from an individual request. Pick the latest pipeline run for the service being released.",
      duration: 8000,
    });
  }

  return (
    <div>
      <form
        onSubmit={handleSubmit(
          () => setConfirmOpen(true),
          () =>
            toast.error(
              `Select at least one workstream and enter ${requiredPipelineCount} valid service pipeline URL(s).`,
            ),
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
              disabled={
                loading ||
                releasing ||
                requests.length === 0 ||
                completedPipelineCount !== requiredPipelineCount
              }
            >
              <Rocket className="h-4 w-4" />
              {releasing ? "Sending..." : "Send All to Release"}
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Pipeline URLs</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  One latest pipeline URL is required for each approved service.
                </p>
              </div>
              <div className="rounded-md border bg-background px-3 py-2 text-sm font-medium">
                {completedPipelineCount}/{requiredPipelineCount} service
                pipelines ready
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="info" className="pl-11">
              <Info className="absolute left-4 top-3.5 h-4 w-4 text-sky-700" />
              <AlertTitle>Microsoft Teams follow-up</AlertTitle>
              <AlertDescription>
                After the release note is sent, mention all QA members and
                Project Coordinators, then send the release note to the{" "}
                <strong>QA Env Deployment Notifications group chat</strong> in
                Microsoft Teams.
              </AlertDescription>
            </Alert>

            <Alert variant="warning" className="pl-11">
              <AlertTriangle className="absolute left-4 top-3.5 h-4 w-4 text-amber-700" />
              <AlertTitle>Pipeline URL check</AlertTitle>
              <AlertDescription>
                Paste exactly one{" "}
                <strong>latest pipeline URL for each service below</strong>,
                not the pipeline URL from a pull request or request-specific
                build. Cebu Approval derives this list from the currently
                approved requests.
              </AlertDescription>
            </Alert>

            <div className="grid gap-3 rounded-md border bg-background p-4">
              <Label>Workstream</Label>
              <div className="flex flex-wrap gap-4">
                {RELEASE_WORKSTREAMS.map((workstream) => {
                  const checked = selectedWorkstreams.includes(workstream);

                  return (
                    <label
                      key={workstream}
                      className="flex items-center gap-2 text-sm font-medium"
                    >
                      <Checkbox
                        checked={checked}
                        disabled={releasing}
                        onCheckedChange={(nextChecked) => {
                          const nextWorkstreams = nextChecked
                            ? [...selectedWorkstreams, workstream]
                            : selectedWorkstreams.filter(
                                (selected) => selected !== workstream,
                              );

                          setValue("workstreams", nextWorkstreams, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                        }}
                      />
                      {workstream}
                    </label>
                  );
                })}
              </div>
              {errors.workstreams ? (
                <p className="text-sm text-destructive">
                  {errors.workstreams.message ??
                    "Select at least one workstream."}
                </p>
              ) : null}
            </div>

            <div className="rounded-md border bg-background">
              {pipelineFields.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">
                  Approved service pipelines will appear here when there are
                  requests ready for release.
                </div>
              ) : (
                pipelineFields.map((field, index) => {
                  const service = serviceRequirements[index];
                  const ready = Boolean(pipelineValues[index]?.value?.trim());

                  return (
                    <div
                      key={field.id}
                      className="grid gap-3 border-b p-4 last:border-b-0 lg:grid-cols-[minmax(0,0.55fr)_minmax(0,1fr)] lg:items-start"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Label
                            htmlFor={`pipeline-${index}`}
                            className="truncate text-sm font-semibold"
                          >
                            {service?.name ?? field.serviceName}
                          </Label>
                          {ready ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Ready
                            </span>
                          ) : (
                            <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                              Required
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {service?.requestCount ?? 0} approved request(s) use
                          this service.
                        </p>
                      </div>

                      <div className="grid gap-2">
                        <input
                          type="hidden"
                          {...register(`pipelineUrls.${index}.serviceName`)}
                        />
                        <Label htmlFor={`pipeline-${index}`} className="sr-only">
                          Latest pipeline URL for{" "}
                          {service?.name ?? field.serviceName}
                        </Label>
                        <Input
                          id={`pipeline-${index}`}
                          placeholder={`Latest service pipeline URL for ${service?.name ?? field.serviceName}`}
                          disabled={releasing}
                          onPaste={showPipelineUrlReminder}
                          {...register(`pipelineUrls.${index}.value`)}
                        />
                        <p className="text-xs text-muted-foreground">
                          Use the newest successful pipeline run for this
                          service.
                        </p>
                        {errors.pipelineUrls?.[index]?.value ? (
                          <p className="text-sm text-destructive">
                            {errors.pipelineUrls[index]?.value?.message}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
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
          <Alert variant="warning" className="pl-11">
            <AlertTriangle className="absolute left-4 top-3.5 h-4 w-4 text-amber-700" />
            <AlertTitle>Final pipeline check</AlertTitle>
            <AlertDescription>
              Confirm there is exactly one latest service pipeline URL for each
              approved service: {requiredPipelineCount} service(s),{" "}
              {requiredPipelineCount} pipeline URL(s).
            </AlertDescription>
          </Alert>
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

      <AlertDialog
        open={Boolean(releaseMessageText)}
        onOpenChange={() => undefined}
      >
        <AlertDialogContent className="max-w-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Release note ready for Teams</AlertDialogTitle>
            <AlertDialogDescription>
              {releasedCount} request(s) were marked as Release. Copy this
              release note and send it to the QA Env Deployment Notifications
              group chat in Microsoft Teams.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-[55vh] overflow-auto rounded-md border bg-muted/40 p-4">
            <pre className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
              {teamsReleaseMessageText}
            </pre>
          </div>
          <AlertDialogFooter>
            <Button type="button" className="gap-2" onClick={copyReleaseMessage}>
              <Copy className="h-4 w-4" />
              Copy
            </Button>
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
