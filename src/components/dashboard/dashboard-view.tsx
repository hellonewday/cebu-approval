"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Flame,
  GitPullRequestArrow,
  Inbox,
  Layers3,
  Rocket,
  RotateCw,
  Timer,
  UsersRound,
} from "lucide-react";

import { StatusBadge } from "@/components/pull-requests/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { cn } from "@/lib/utils";
import type {
  ApiResponse,
  DashboardData,
  DashboardDailyActivity,
  DashboardServiceMetric,
  DashboardWindowMetric,
  DashboardWorkstreamMetric,
  RequestStatus,
} from "@/types/pull-request";

type DashboardWindowDays = 3 | 7 | 30;

const statusStyles: Record<
  RequestStatus,
  {
    label: string;
    barClassName: string;
    dotClassName: string;
  }
> = {
  Reviewing: {
    label: "Reviewing",
    barClassName: "bg-sky-500",
    dotClassName: "bg-sky-500",
  },
  Approved: {
    label: "Approved",
    barClassName: "bg-emerald-500",
    dotClassName: "bg-emerald-500",
  },
  Release: {
    label: "Released",
    barClassName: "bg-violet-500",
    dotClassName: "bg-violet-500",
  },
};

const productivityCards = [
  {
    key: "total",
    label: "Total Requests",
    icon: GitPullRequestArrow,
    accent: "text-blue-700",
    tone: "border-blue-200 bg-blue-50/50",
    detail: (window: DashboardWindowMetric) =>
      `${window.submitted} submitted in ${window.label}`,
  },
  {
    key: "reviewing",
    label: "Review Queue",
    icon: Timer,
    accent: "text-sky-700",
    tone: "border-sky-200 bg-sky-50/50",
    detail: () => "Waiting for approval",
  },
  {
    key: "approved",
    label: "Ready To Release",
    icon: CheckCircle2,
    accent: "text-emerald-700",
    tone: "border-emerald-200 bg-emerald-50/50",
    detail: (window: DashboardWindowMetric) =>
      `${window.approved} approved in ${window.label}`,
  },
  {
    key: "released",
    label: "Released",
    icon: Rocket,
    accent: "text-violet-700",
    tone: "border-violet-200 bg-violet-50/50",
    detail: (window: DashboardWindowMetric) =>
      `${window.released} released in ${window.label}`,
  },
  {
    key: "urgent",
    label: "Urgent",
    icon: Flame,
    accent: "text-amber-700",
    tone: "border-amber-200 bg-amber-50/50",
    detail: (window: DashboardWindowMetric) =>
      `${window.urgent} urgent in ${window.label}`,
  },
] as const;

async function readApiResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
}

function percent(value: number, max: number) {
  if (max === 0) {
    return 0;
  }

  return Math.round((value / max) * 100);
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
            <CardContent className="space-y-3">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-36" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function WindowSelector({
  windows,
  selectedDays,
  onSelect,
}: {
  windows: DashboardWindowMetric[];
  selectedDays: DashboardWindowDays;
  onSelect: (days: DashboardWindowDays) => void;
}) {
  return (
    <div className="inline-flex rounded-md border bg-muted p-1">
      {windows.map((window) => (
        <button
          key={window.days}
          type="button"
          className={cn(
            "rounded px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors",
            selectedDays === window.days &&
              "bg-card text-foreground shadow-sm",
          )}
          onClick={() => onSelect(window.days)}
        >
          {window.label}
        </button>
      ))}
    </div>
  );
}

function ProductivityCard({
  label,
  value,
  detail,
  accent,
  tone,
  icon: Icon,
}: {
  label: string;
  value: number;
  detail: string;
  accent: string;
  tone: string;
  icon: typeof GitPullRequestArrow;
}) {
  return (
    <Card className={cn("overflow-hidden shadow-sm transition-colors", tone)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-foreground/75">
          {label}
        </CardTitle>
        <div className="flex h-9 w-9 items-center justify-center rounded-md border bg-card shadow-sm">
          <Icon className={cn("h-4 w-4", accent)} />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold">{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

function StatusFlow({ data }: { data: DashboardData }) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Workflow Health
        </CardTitle>
        <CardDescription>
          Current distribution across the approval pipeline.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex h-3 overflow-hidden rounded-full bg-muted">
          {data.statusBreakdown.map((item) => (
            <div
              key={item.status}
              className={cn(
                statusStyles[item.status].barClassName,
                item.count === 0 && "hidden",
              )}
              style={{ width: `${Math.max(item.percentage, 3)}%` }}
            />
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {data.statusBreakdown.map((item) => (
            <div key={item.status} className="rounded-md border bg-background p-3">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    statusStyles[item.status].dotClassName,
                  )}
                />
                <span className="text-sm font-medium">
                  {statusStyles[item.status].label}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-semibold">{item.count}</span>
                <span className="text-xs text-muted-foreground">
                  {item.percentage}% of total
                </span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function ThroughputChart({
  activity,
  selectedWindow,
}: {
  activity: DashboardDailyActivity[];
  selectedWindow: DashboardWindowMetric;
}) {
  const metrics = [
    { key: "submitted", label: "Submitted", className: "bg-blue-500" },
    { key: "approved", label: "Approved", className: "bg-emerald-500" },
    { key: "released", label: "Released", className: "bg-violet-500" },
  ] as const;
  const maxValue = Math.max(
    ...activity.flatMap((day) => [
      day.submitted,
      day.approved,
      day.released,
    ]),
    0,
  );
  const chartTicks = [maxValue, Math.ceil(maxValue / 2), 0];
  const peakDay = activity.reduce<DashboardDailyActivity | null>(
    (peak, day) => {
      const dayTotal = day.submitted + day.approved + day.released;
      const peakTotal = peak
        ? peak.submitted + peak.approved + peak.released
        : -1;

      return dayTotal > peakTotal ? day : peak;
    },
    null,
  );

  return (
    <Card className="overflow-hidden border-slate-200 shadow-md shadow-slate-200/70">
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Throughput Trend
          </CardTitle>
          <CardDescription>
            Submitted, approved, and released activity in the selected window.
          </CardDescription>
        </div>
        <div className="grid grid-cols-3 gap-2 text-right text-xs sm:min-w-72">
          <div className="rounded-md border bg-background p-2">
            <p className="font-semibold text-foreground">
              {selectedWindow.submitted}
            </p>
            <p className="text-muted-foreground">Submitted</p>
          </div>
          <div className="rounded-md border bg-background p-2">
            <p className="font-semibold text-foreground">
              {selectedWindow.approved}
            </p>
            <p className="text-muted-foreground">Approved</p>
          </div>
          <div className="rounded-md border bg-background p-2">
            <p className="font-semibold text-foreground">
              {selectedWindow.released}
            </p>
            <p className="text-muted-foreground">Released</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {activity.length === 0 || maxValue === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No activity in this window."
            description="Submitted, approved, and released requests will appear here."
            className="min-h-64"
          />
        ) : (
          <div className="space-y-4">
            {peakDay ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-slate-50 px-3 py-2 text-sm">
                <span className="font-medium">Peak movement</span>
                <span className="text-muted-foreground">
                  {peakDay.label}:{" "}
                  {peakDay.submitted + peakDay.approved + peakDay.released}{" "}
                  total changes
                </span>
              </div>
            ) : null}
            <div className="overflow-x-auto rounded-md border bg-card shadow-inner">
              <div
                className="grid h-72 min-w-full grid-cols-[2.5rem_minmax(0,1fr)] px-3 py-4"
                style={{ minWidth: `${Math.max(activity.length * 54, 560)}px` }}
              >
                <div className="relative flex flex-col justify-between pr-2 text-right text-[10px] text-muted-foreground">
                  {chartTicks.map((tick, index) => (
                    <span key={`${tick}-${index}`}>{tick}</span>
                  ))}
                </div>
                <div className="relative">
                  <div className="absolute inset-0 flex flex-col justify-between">
                    {chartTicks.map((tick, index) => (
                      <div
                        key={`${tick}-${index}`}
                        className="border-t border-dashed border-muted"
                      />
                    ))}
                  </div>
                  <div className="relative flex h-full items-end gap-2 pb-6">
                    {activity.map((day, index) => {
                      const showLabel =
                        activity.length <= 7 ||
                        index === 0 ||
                        index === activity.length - 1 ||
                        index % 7 === 0;

                      return (
                        <div
                          key={day.date}
                          className="group relative flex min-w-10 flex-1 flex-col items-center justify-end gap-2"
                          aria-label={`${day.label}: ${day.submitted} submitted, ${day.approved} approved, ${day.released} released`}
                        >
                          <div className="flex h-full w-full max-w-14 items-end justify-center gap-1">
                            {metrics.map((metric) => {
                              const value = day[metric.key];
                              const height = value
                                ? Math.max(percent(value, maxValue), 8)
                                : 2;

                              return (
                                <div
                                  key={metric.key}
                                  className={cn(
                                    "w-full min-w-1.5 max-w-3 rounded-t",
                                    value ? metric.className : "bg-muted",
                                  )}
                                  style={{ height: `${height}%` }}
                                  title={`${metric.label}: ${value}`}
                                />
                              );
                            })}
                          </div>
                          <span className="absolute bottom-0 h-4 max-w-12 truncate text-[10px] text-muted-foreground">
                            {showLabel ? day.label : ""}
                          </span>
                          <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden w-44 rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-lg group-hover:block">
                            <p className="font-semibold">{day.label}</p>
                            <p className="mt-1 text-muted-foreground">
                              {day.submitted} submitted
                            </p>
                            <p className="text-muted-foreground">
                              {day.approved} approved
                            </p>
                            <p className="text-muted-foreground">
                              {day.released} released
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              {metrics.map((metric) => (
                <span key={metric.key} className="flex items-center gap-2">
                  <span className={cn("h-2.5 w-2.5 rounded-full", metric.className)} />
                  {metric.label}
                </span>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
function ServiceBreakdown({ services }: { services: DashboardServiceMetric[] }) {
  const maxTotal = Math.max(...services.map((service) => service.total), 0);

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Layers3 className="h-5 w-5 text-primary" />
          Service Load
        </CardTitle>
        <CardDescription>
          Request volume and queue shape by backend service.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {services.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No service activity yet."
            description="Submitted requests will populate this view."
            className="min-h-64"
          />
        ) : (
          <div className="space-y-5">
            {services.map((service) => (
              <div key={service.name} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium">{service.name}</p>
                  <span className="text-sm font-semibold">{service.total}</span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${Math.max(percent(service.total, maxTotal), 4)}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span>{service.reviewing} reviewing</span>
                  <span>{service.approved} approved</span>
                  <span>{service.released} released</span>
                  {service.urgent > 0 ? (
                    <span className="font-medium text-amber-700">
                      {service.urgent} urgent
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ReleaseWorkstreams({
  workstreams,
}: {
  workstreams: DashboardWorkstreamMetric[];
}) {
  const maxTotal = Math.max(
    ...workstreams.map((workstream) => workstream.released),
    0,
  );

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Rocket className="h-5 w-5 text-violet-700" />
          Release By Workstream
        </CardTitle>
        <CardDescription>
          Released requests grouped by the selected QA deployment workstreams.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {workstreams.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No released workstreams yet."
            description="Workstream data is recorded when approved requests are sent to release."
            className="min-h-56"
          />
        ) : (
          <div className="space-y-4">
            {workstreams.map((workstream) => (
              <div key={workstream.name} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium">
                    {workstream.name}
                  </p>
                  <span className="text-sm font-semibold">
                    {workstream.released}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-violet-500"
                    style={{
                      width: `${Math.max(percent(workstream.released, maxTotal), 4)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AuthorProductivity({ data }: { data: DashboardData }) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UsersRound className="h-5 w-5 text-primary" />
          Author Productivity
        </CardTitle>
        <CardDescription>
          Request throughput by developer handle.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.authorProductivity.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No author activity yet."
            description="Developer productivity appears after requests are submitted."
            className="min-h-56"
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Author</TableHead>
                  <TableHead className="text-right">Submitted</TableHead>
                  <TableHead className="text-right">Reviewing</TableHead>
                  <TableHead className="text-right">Approved</TableHead>
                  <TableHead className="text-right">Released</TableHead>
                  <TableHead className="text-right">Urgent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.authorProductivity.map((author) => (
                  <TableRow key={author.handle}>
                    <TableCell>
                      <div className="font-medium">{author.handle}</div>
                      <div className="max-w-52 truncate text-xs text-muted-foreground">
                        {author.authorName}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {author.submitted}
                    </TableCell>
                    <TableCell className="text-right">
                      {author.reviewing}
                    </TableCell>
                    <TableCell className="text-right">
                      {author.approved}
                    </TableCell>
                    <TableCell className="text-right">
                      {author.released}
                    </TableCell>
                    <TableCell className="text-right">
                      {author.urgent > 0 ? (
                        <Badge variant="urgent">{author.urgent}</Badge>
                      ) : (
                        <span className="text-muted-foreground">0</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RecentRequests({ data }: { data: DashboardData }) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle>Recent Requests</CardTitle>
        <CardDescription>
          The latest approval requests submitted to Cebu Approval.
        </CardDescription>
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
          <div className="overflow-x-auto">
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
                    <TableCell className="max-w-80 text-muted-foreground">
                      <div className="truncate">
                        {request.service_names.join(", ")}
                      </div>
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
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDays, setSelectedDays] = useState<DashboardWindowDays>(7);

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

  const selectedWindow = useMemo(
    () =>
      data?.windows.find((window) => window.days === selectedDays) ??
      data?.windows[0],
    [data, selectedDays],
  );
  const selectedActivity = useMemo(
    () => data?.dailyActivity.slice(-selectedDays) ?? [],
    [data, selectedDays],
  );

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Cebu Approval</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-normal">
            Productivity Dashboard
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Visualize pull request throughput, service load, release flow, and
            developer activity from one operational view.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {data ? (
            <WindowSelector
              windows={data.windows}
              selectedDays={selectedDays}
              onSelect={setSelectedDays}
            />
          ) : null}
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => void loadDashboard()}
            disabled={loading}
          >
            <RotateCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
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

      {!loading && !error && data && selectedWindow ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {productivityCards.map((card) => {
              const value = data.counts[card.key];

              return (
                <ProductivityCard
                  key={card.key}
                  label={card.label}
                  value={value}
                  detail={card.detail(selectedWindow)}
                  accent={card.accent}
                  tone={card.tone}
                  icon={card.icon}
                />
              );
            })}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
            <ThroughputChart
              activity={selectedActivity}
              selectedWindow={selectedWindow}
            />
            <StatusFlow data={data} />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <ServiceBreakdown services={data.serviceBreakdown} />
            <ReleaseWorkstreams workstreams={data.releaseWorkstreams} />
          </div>

          <AuthorProductivity data={data} />
          <RecentRequests data={data} />
        </div>
      ) : null}
    </div>
  );
}
