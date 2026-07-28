import { AppError } from "@/lib/errors";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { isRequestStatus } from "@/lib/status";
import type { CreatePullRequestInput } from "@/lib/validations/pull-request";
import type {
  DashboardData,
  PullRequest,
  RequestStatus,
} from "@/types/pull-request";

type PullRequestRow = {
  id: string;
  author_name: string;
  service_names: unknown;
  pull_request_urls: unknown;
  description: string;
  ticket_references: unknown;
  is_urgent: boolean;
  status: string;
  created_at: string;
  updated_at: string;
};

const pullRequestColumns =
  "id, author_name, service_names, pull_request_urls, description, ticket_references, is_urgent, status, created_at, updated_at";

function jsonStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function jsonNumberArray(value: unknown): number[] {
  return Array.isArray(value)
    ? value.filter((item): item is number => typeof item === "number")
    : [];
}

function mapPullRequest(row: PullRequestRow): PullRequest {
  if (!isRequestStatus(row.status)) {
    throw new AppError("A request has an unsupported status.", 500);
  }

  return {
    id: row.id,
    author_name: row.author_name,
    service_names: jsonStringArray(row.service_names),
    pull_request_urls: jsonStringArray(row.pull_request_urls),
    description: row.description,
    ticket_references: jsonNumberArray(row.ticket_references),
    is_urgent: row.is_urgent,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function createPullRequestRecord(input: CreatePullRequestInput) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("pull_requests")
    .insert({
      author_name: input.authorName,
      service_names: input.serviceNames,
      pull_request_urls: input.pullRequestUrls,
      description: input.description,
      ticket_references: input.ticketReferences,
      is_urgent: input.isUrgent,
      status: "Reviewing",
    })
    .select(pullRequestColumns)
    .single<PullRequestRow>();

  if (error || !data) {
    throw new AppError("The request could not be saved. Please try again.", 500);
  }

  return mapPullRequest(data);
}

export async function getPullRequests(status?: RequestStatus) {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("pull_requests")
    .select(pullRequestColumns)
    .order("created_at", { ascending: false });

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query.returns<PullRequestRow[]>();

  if (error) {
    throw new AppError("Requests could not be loaded. Please try again.", 500);
  }

  return (data ?? []).map(mapPullRequest);
}

export async function approvePullRequest(id: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("pull_requests")
    .update({ status: "Approved" })
    .eq("id", id)
    .eq("status", "Reviewing")
    .select(pullRequestColumns)
    .maybeSingle<PullRequestRow>();

  if (error) {
    throw new AppError(
      "The request could not be approved. Please try again.",
      500,
    );
  }

  if (!data) {
    throw new AppError(
      "Only requests currently in Reviewing status can be approved.",
      409,
    );
  }

  return mapPullRequest(data);
}

async function countRequests(status?: RequestStatus, urgentOnly = false) {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("pull_requests")
    .select("id", { count: "exact", head: true });

  if (status) {
    query = query.eq("status", status);
  }

  if (urgentOnly) {
    query = query.eq("is_urgent", true);
  }

  const { count, error } = await query;

  if (error) {
    throw new AppError("Dashboard counts could not be loaded.", 500);
  }

  return count ?? 0;
}

export async function getDashboardData(): Promise<DashboardData> {
  const [total, reviewing, approved, released, urgent, recentRequests] =
    await Promise.all([
      countRequests(),
      countRequests("Reviewing"),
      countRequests("Approved"),
      countRequests("Release"),
      countRequests(undefined, true),
      getRecentPullRequests(),
    ]);

  return {
    counts: {
      total,
      reviewing,
      approved,
      released,
      urgent,
    },
    recentRequests,
  };
}

async function getRecentPullRequests() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("pull_requests")
    .select(pullRequestColumns)
    .order("created_at", { ascending: false })
    .limit(6)
    .returns<PullRequestRow[]>();

  if (error) {
    throw new AppError("Recent requests could not be loaded.", 500);
  }

  return (data ?? []).map(mapPullRequest);
}

export async function getApprovedPullRequestsForRelease() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("pull_requests")
    .select(pullRequestColumns)
    .eq("status", "Approved")
    .order("created_at", { ascending: true })
    .returns<PullRequestRow[]>();

  if (error) {
    throw new AppError("Approved requests could not be loaded.", 500);
  }

  return (data ?? []).map(mapPullRequest);
}

export async function markPullRequestsReleased(ids: string[]) {
  if (ids.length === 0) {
    throw new AppError("There are no approved requests ready for release.", 409);
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .rpc("mark_pull_requests_released", { request_ids: ids })
    .returns<PullRequestRow[]>();

  if (error) {
    throw new AppError(
      "The release was announced, but the included requests could not be marked released. Refresh and try again.",
      409,
    );
  }

  if (!Array.isArray(data)) {
    throw new AppError(
      "The release was announced, but the included requests could not be marked released. Refresh and try again.",
      409,
    );
  }

  return (data as PullRequestRow[]).map(mapPullRequest);
}
