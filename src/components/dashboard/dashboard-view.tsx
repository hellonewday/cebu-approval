"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  CheckCircle2,
  Flame,
  GitPullRequestArrow,
  Inbox,
  Rocket,
  RotateCw,
  Timer,
} from "lucide-react";

import { StatusBadge } from "@/components/pull-requests/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ApiResponse, DashboardData } from "@/types/pull-request";

const summaryCards = [
  {
    key: "total",
    label: "Total requests",
    icon: GitPullRequestArrow,
  },
  {
    key: "reviewing",
    label: "Reviewing",
    icon: Timer,
  },
  {
    key: "approved",
    label: "Approved",
    icon: CheckCircle2,
  },
  {
    key: "released",
    label: "Released",
    icon: Rocket,
  },
  {
    key: "urgent",
    label: "Urgent",
    icon: Flame,
  },
] as const;

async function readApiResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Card key={index}>
            <CardHeader className="pb-3">
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

export function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      const payload = await readApiResponse<DashboardData>(response);
      setData(payload.data ?? null);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Dashboard data could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Dashboard</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-normal">
            Pull request approvals
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Track approval requests as they move from review into release.
          </p>
        </div>
        <Button
          variant="outline"
          className="gap-2 self-start sm:self-auto"
          onClick={() => void loadDashboard()}
          disabled={loading}
        >
          <RotateCw className="h-4 w-4" />
          Retry
        </Button>
      </div>

      {loading ? <DashboardSkeleton /> : null}

      {!loading && error ? (
        <EmptyState
          icon={Inbox}
          title="Unable to load dashboard"
          description={error}
          action={
            <Button className="gap-2" onClick={() => void loadDashboard()}>
              <RotateCw className="h-4 w-4" />
              Retry
            </Button>
          }
        />
      ) : null}

      {!loading && !error && data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.key}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {card.label}
                    </CardTitle>
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-semibold">
                      {data.counts[card.key]}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent requests</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentRequests.length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title="No requests have been submitted yet."
                  description="Submitted pull request approval requests will appear here."
                  className="min-h-56"
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Author</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Urgency</TableHead>
                      <TableHead>Submitted</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell className="font-medium">
                          {request.author_name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {request.service_names.join(", ")}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={request.status} />
                        </TableCell>
                        <TableCell>
                          {request.is_urgent ? (
                            <Badge variant="urgent">Urgent</Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              Normal
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(request.created_at), "MMM d, yyyy")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
