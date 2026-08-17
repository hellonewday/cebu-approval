import { AppError } from "@/lib/errors";
import { buildDashboardData } from "@/lib/dashboard/analytics";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { isRequestStatus } from "@/lib/status";
import type { CreatePullRequestInput } from "@/lib/validations/pull-request";
import type {
  DashboardData,
  PullRequestItem,
  PullRequest,
  RequestStatus,
  TicketWorkstream,
} from "@/types/pull-request";

type PullRequestRow = {
  id: string;
  author_name: string;
  service_names: unknown;
  pull_request_urls: unknown;
  pull_request_items: unknown;
  description: string;
  ticket_references: unknown;
  ticket_workstreams: unknown;
  is_urgent: boolean;
  status: string;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
  released_at: string | null;
  release_workstreams: unknown;
};

const pullRequestColumns =
  "id, author_name, service_names, pull_request_urls, pull_request_items, description, ticket_references, ticket_workstreams, is_urgent, status, created_at, updated_at, approved_at, released_at, release_workstreams";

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

function jsonTicketWorkstreamArray(value: unknown): TicketWorkstream[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("ticket_reference" in item) ||
      !("workstream" in item)
    ) {
      return [];
    }

    const record = item as Record<string, unknown>;
    const ticketReference = record.ticket_reference;
    const workstream = record.workstream;

    if (typeof ticketReference !== "number" || typeof workstream !== "string") {
      return [];
    }

    return [{ ticket_reference: ticketReference, workstream }];
  });
}

function jsonPullRequestItemArray(value: unknown): PullRequestItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("url" in item) ||
      !("ticket_reference" in item) ||
      !("workstream" in item)
    ) {
      return [];
    }

    const record = item as Record<string, unknown>;
    const url = record.url;
    const ticketReference = record.ticket_reference;
    const workstream = record.workstream;

    if (
      typeof url !== "string" ||
      typeof ticketReference !== "number" ||
      typeof workstream !== "string"
    ) {
      return [];
    }

    return [{ url, ticket_reference: ticketReference, workstream }];
  });
}

function legacyPullRequestItems(
  urls: string[],
  ticketWorkstreams: TicketWorkstream[],
  ticketReferences: number[],
): PullRequestItem[] {
  return urls.map((url, index) => {
    const ticketWorkstream = ticketWorkstreams[index];

    return {
      url,
      ticket_reference:
        ticketWorkstream?.ticket_reference ?? ticketReferences[index] ?? 0,
      workstream: ticketWorkstream?.workstream ?? "",
    };
  });
}

function mapPullRequest(row: PullRequestRow): PullRequest {
  if (!isRequestStatus(row.status)) {
    throw new AppError("A request has an unsupported status.", 500);
  }

  const ticketReferences = jsonNumberArray(row.ticket_references);
  const ticketWorkstreams = jsonTicketWorkstreamArray(row.ticket_workstreams);
  const pullRequestUrls = jsonStringArray(row.pull_request_urls);
  const pullRequestItems = jsonPullRequestItemArray(row.pull_request_items);

  return {
    id: row.id,
    author_name: row.author_name,
    service_names: jsonStringArray(row.service_names),
    pull_request_urls: pullRequestUrls,
    pull_request_items:
      pullRequestItems.length > 0
        ? pullRequestItems
        : legacyPullRequestItems(
            pullRequestUrls,
            ticketWorkstreams,
            ticketReferences,
          ),
    description: row.description,
    ticket_references: ticketReferences,
    ticket_workstreams:
      ticketWorkstreams.length > 0
        ? ticketWorkstreams
        : ticketReferences.map((ticket) => ({
            ticket_reference: ticket,
            workstream: "",
          })),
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
  const pullRequestUrls = input.pullRequestItems.map((item) => item.url);
  const ticketReferences = input.pullRequestItems.map(
    (ticket) => ticket.ticketReference,
  );
  const ticketWorkstreams = input.pullRequestItems.map((ticket) => ({
    ticket_reference: ticket.ticketReference,
    workstream: ticket.workstream,
  }));
  const pullRequestItems = input.pullRequestItems.map((item) => ({
    url: item.url,
    ticket_reference: item.ticketReference,
    workstream: item.workstream,
  }));

  const { data, error } = await supabase
    .from("pull_requests")
    .insert({
      author_name: input.authorName,
      service_names: input.serviceNames,
      pull_request_urls: pullRequestUrls,
      pull_request_items: pullRequestItems,
      description: input.description,
      ticket_references: ticketReferences,
      ticket_workstreams: ticketWorkstreams,
      is_urgent: false,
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
