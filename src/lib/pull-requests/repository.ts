import { AppError } from "@/lib/errors";
import { buildDashboardData } from "@/lib/dashboard/analytics";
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
  approved_at: string | null;
  released_at: string | null;
  release_workstreams: unknown;
};

const pullRequestColumns =
  "id, author_name, service_names, pull_request_urls, description, ticket_references, is_urgent, status, created_at, updated_at, approved_at, released_at, release_workstreams";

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
    approved_at: row.approved_at,
    released_at: row.released_at,
    release_workstreams: jsonStringArray(row.release_workstreams),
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

export async function getDashboardData(): Promise<DashboardData> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("pull_requests")
    .select(pullRequestColumns)
    .order("created_at", { ascending: false })
    .returns<PullRequestRow[]>();

  if (error) {
    throw new AppError("Dashboard data could not be loaded.", 500);
  }

  return buildDashboardData((data ?? []).map(mapPullRequest));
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

export async function markPullRequestsReleased(
  ids: string[],
  workstreams: string[],
) {
  if (ids.length === 0) {
    throw new AppError("There are no approved requests ready for release.", 409);
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .rpc("mark_pull_requests_released", {
      request_ids: ids,
      selected_workstreams: workstreams,
    })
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
