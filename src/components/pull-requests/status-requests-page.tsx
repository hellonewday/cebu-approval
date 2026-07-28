"use client";

import { useCallback, useEffect, useState } from "react";
import { Inbox, RotateCw } from "lucide-react";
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
import { EmptyState } from "@/components/ui/empty-state";
import type { ApiResponse, PullRequest, RequestStatus } from "@/types/pull-request";

type StatusRequestsPageProps = {
  title: string;
  description: string;
  emptyMessage: string;
  status: RequestStatus;
  showApprove?: boolean;
  readOnly?: boolean;
};

async function readApiResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
}

export function StatusRequestsPage({
  title,
  description,
  emptyMessage,
  status,
  showApprove,
}: StatusRequestsPageProps) {
  const [requests, setRequests] = useState<PullRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [requestToApprove, setRequestToApprove] = useState<PullRequest | null>(
    null,
  );

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/pull-requests?status=${status}`, {
        cache: "no-store",
      });
      const payload = await readApiResponse<PullRequest[]>(response);
      setRequests(payload.data ?? []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Requests could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function approveRequest(request: PullRequest) {
    setApprovingId(request.id);

    try {
      const response = await fetch(
        `/api/pull-requests/${request.id}/approve`,
        {
          method: "PATCH",
        },
      );
      await readApiResponse<PullRequest>(response);
      toast.success("Request approved.");
      setRequestToApprove(null);
      await loadRequests();
    } catch (approveError) {
      toast.error(
        approveError instanceof Error
          ? approveError.message
          : "The request could not be approved.",
      );
    } finally {
      setApprovingId(null);
    }
  }

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">{title}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-normal">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
        <Button
          variant="outline"
          className="gap-2 self-start sm:self-auto"
          onClick={() => void loadRequests()}
          disabled={loading}
        >
          <RotateCw className="h-4 w-4" />
          Retry
        </Button>
      </div>

      {loading ? <RequestListSkeleton /> : null}

      {!loading && error ? (
        <EmptyState
          icon={Inbox}
          title="Unable to load requests"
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
        <EmptyState icon={Inbox} title={emptyMessage} description={description} />
      ) : null}

      {!loading && !error && requests.length > 0 ? (
        <div className="grid gap-4">
          {requests.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              showApprove={showApprove}
              approving={approvingId === request.id}
              onApprove={setRequestToApprove}
            />
          ))}
        </div>
      ) : null}

      <AlertDialog
        open={Boolean(requestToApprove)}
        onOpenChange={(open) => {
          if (!open && !approvingId) {
            setRequestToApprove(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm approval</AlertDialogTitle>
            <AlertDialogDescription>
              Please ensure that the PR has been merged and approved by the tech
              leads and/or technical manager.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(approvingId)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(approvingId)}
              onClick={(event) => {
                event.preventDefault();

                if (requestToApprove) {
                  void approveRequest(requestToApprove);
                }
              }}
            >
              {approvingId ? "Approving..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
