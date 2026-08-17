import { eachDayOfInterval, format, startOfDay, subDays } from "date-fns";

import {
  REQUEST_STATUSES,
  type DashboardAuthorMetric,
  type DashboardData,
  type DashboardServiceMetric,
  type DashboardWindowMetric,
  type DashboardWorkstreamMetric,
  type PullRequest,
  type RequestStatus,
} from "@/types/pull-request";

export const DASHBOARD_WINDOWS = [3, 7, 30] as const;

type CountableMetric = {
  reviewing: number;
  approved: number;
  released: number;
};

function dateOrNull(value: string | null) {
  return value ? new Date(value) : null;
}

function isWithinWindow(value: string | null, cutoff: Date) {
  const date = dateOrNull(value);
  return date ? date >= cutoff : false;
}

function percentage(value: number, total: number) {
  if (total === 0) {
    return 0;
  }

  return Math.round((value / total) * 100);
}

function statusKey(status: RequestStatus): keyof CountableMetric {
  if (status === "Release") {
    return "released";
  }

  return status.toLowerCase() as keyof CountableMetric;
}

function uniqueValues(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

export function authorHandle(authorName: string) {
  return authorName.match(/\(([^)]+)\)\s*$/)?.[1] ?? authorName;
}

function approvalTimestamp(request: PullRequest) {
  if (request.approved_at) {
    return request.approved_at;
  }

  return request.status === "Reviewing" ? null : request.updated_at;
}

function releaseTimestamp(request: PullRequest) {
  if (request.released_at) {
    return request.released_at;
  }

  return request.status === "Release" ? request.updated_at : null;
}

function buildWindowMetrics(
  requests: PullRequest[],
  now: Date,
): DashboardWindowMetric[] {
  return DASHBOARD_WINDOWS.map((days) => {
    const cutoff = startOfDay(subDays(now, days - 1));

    return {
      days,
      label: `${days} days`,
      submitted: requests.filter((request) =>
        isWithinWindow(request.created_at, cutoff),
      ).length,
      approved: requests.filter((request) =>
        isWithinWindow(approvalTimestamp(request), cutoff),
      ).length,
      released: requests.filter((request) =>
        isWithinWindow(releaseTimestamp(request), cutoff),
      ).length,
      urgent: requests.filter(
        (request) =>
          request.is_urgent && isWithinWindow(request.created_at, cutoff),
      ).length,
    };
  });
}

function buildDailyActivity(requests: PullRequest[], now: Date) {
  const days = eachDayOfInterval({
    start: startOfDay(subDays(now, 29)),
    end: startOfDay(now),
  });
  const buckets = new Map(
    days.map((day) => [
      format(day, "yyyy-MM-dd"),
      {
        date: format(day, "yyyy-MM-dd"),
        label: format(day, "MMM d"),
        submitted: 0,
        approved: 0,
        released: 0,
      },
    ]),
  );

  requests.forEach((request) => {
    const submitted = buckets.get(format(new Date(request.created_at), "yyyy-MM-dd"));
    const approvedAt = approvalTimestamp(request);
    const releasedAt = releaseTimestamp(request);

    if (submitted) {
      submitted.submitted += 1;
    }

    if (approvedAt) {
      const approved = buckets.get(format(new Date(approvedAt), "yyyy-MM-dd"));
      if (approved) {
        approved.approved += 1;
      }
    }

    if (releasedAt) {
      const released = buckets.get(format(new Date(releasedAt), "yyyy-MM-dd"));
      if (released) {
        released.released += 1;
      }
    }
  });

  return Array.from(buckets.values());
}

function incrementStatus(metric: CountableMetric, status: RequestStatus) {
  metric[statusKey(status)] += 1;
}

function buildServiceBreakdown(requests: PullRequest[]) {
  const services = new Map<string, DashboardServiceMetric>();

  requests.forEach((request) => {
    const serviceNames = uniqueValues(
      request.service_names.length > 0
        ? request.service_names
        : ["Unassigned service"],
    );

    serviceNames.forEach((serviceName) => {
      const metric =
        services.get(serviceName) ??
        {
          name: serviceName,
          total: 0,
          reviewing: 0,
          approved: 0,
          released: 0,
          urgent: 0,
        };

      metric.total += 1;
      incrementStatus(metric, request.status);

      if (request.is_urgent) {
        metric.urgent += 1;
      }

      services.set(serviceName, metric);
    });
  });

  return Array.from(services.values()).sort(
    (left, right) => right.total - left.total || left.name.localeCompare(right.name),
  );
}

function buildReleaseWorkstreams(requests: PullRequest[]) {
  const workstreams = new Map<string, DashboardWorkstreamMetric>();

  requests
    .filter((request) => request.status === "Release")
    .forEach((request) => {
      const names = uniqueValues(
        request.release_workstreams.length > 0
          ? request.release_workstreams
          : ["Unassigned workstream"],
      );

      names.forEach((name) => {
        const metric = workstreams.get(name) ?? { name, released: 0 };
        metric.released += 1;
        workstreams.set(name, metric);
      });
    });

  return Array.from(workstreams.values()).sort(
    (left, right) =>
      right.released - left.released || left.name.localeCompare(right.name),
  );
}

function buildAuthorProductivity(requests: PullRequest[]) {
  const authors = new Map<string, DashboardAuthorMetric>();

  requests.forEach((request) => {
    const handle = authorHandle(request.author_name);
    const metric =
      authors.get(handle) ??
      {
        authorName: request.author_name,
        handle,
        submitted: 0,
        reviewing: 0,
        approved: 0,
        released: 0,
        urgent: 0,
      };

    metric.submitted += 1;
    incrementStatus(metric, request.status);

    if (request.is_urgent) {
      metric.urgent += 1;
    }

    authors.set(handle, metric);
  });

  return Array.from(authors.values()).sort(
    (left, right) =>
      right.submitted - left.submitted || left.handle.localeCompare(right.handle),
  );
}

export function buildDashboardData(
  requests: PullRequest[],
  now = new Date(),
): DashboardData {
  const counts = {
    total: requests.length,
    reviewing: requests.filter((request) => request.status === "Reviewing").length,
    approved: requests.filter((request) => request.status === "Approved").length,
    released: requests.filter((request) => request.status === "Release").length,
    urgent: requests.filter((request) => request.is_urgent).length,
  };
  const recentRequests = [...requests]
    .sort(
      (left, right) =>
        new Date(right.created_at).getTime() -
        new Date(left.created_at).getTime(),
    )
    .slice(0, 6);

  return {
    counts,
    windows: buildWindowMetrics(requests, now),
    dailyActivity: buildDailyActivity(requests, now),
    statusBreakdown: REQUEST_STATUSES.map((status) => {
      const count =
        status === "Release"
          ? counts.released
          : counts[status.toLowerCase() as "reviewing" | "approved"];

      return {
        status,
        count,
        percentage: percentage(count, counts.total),
      };
    }),
    serviceBreakdown: buildServiceBreakdown(requests),
    releaseWorkstreams: buildReleaseWorkstreams(requests),
    authorProductivity: buildAuthorProductivity(requests),
    recentRequests,
  };
}
