export const REQUEST_STATUSES = ["Reviewing", "Approved", "Release"] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type TicketWorkstream = {
  ticket_reference: number;
  workstream: string;
};

export type PullRequestItem = {
  url: string;
  ticket_reference: number;
  workstream: string;
};

export type PullRequest = {
  id: string;
  author_name: string;
  service_names: string[];
  pull_request_urls: string[];
  pull_request_items: PullRequestItem[];
  description: string;
  ticket_references: number[];
  ticket_workstreams: TicketWorkstream[];
  is_urgent: boolean;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
  released_at: string | null;
  release_workstreams: string[];
};

export type CreatePullRequestPayload = {
  authorName: string;
  serviceNames: string[];
  description: string;
  pullRequestItems: Array<{
    url: string;
    ticketReference: number;
    workstream: string;
  }>;
};

export type ReleasePullRequestsPayload = {
  pipelineUrls: string[];
  workstreams: string[];
};

export type CreatePullRequestResult = {
  request: PullRequest;
  notificationSent: boolean;
  warning?: string;
};

export type ReleasePullRequestsResult = {
  releasedRequests: PullRequest[];
  releaseMessageText: string;
  teamsReleaseMessageText: string;
};

export type DashboardCounts = {
  total: number;
  reviewing: number;
  approved: number;
  released: number;
  urgent: number;
};

export type DashboardData = {
  counts: DashboardCounts;
  windows: DashboardWindowMetric[];
  dailyActivity: DashboardDailyActivity[];
  statusBreakdown: DashboardStatusMetric[];
  serviceBreakdown: DashboardServiceMetric[];
  releaseWorkstreams: DashboardWorkstreamMetric[];
  authorProductivity: DashboardAuthorMetric[];
  recentRequests: PullRequest[];
};

export type DashboardWindowMetric = {
  days: 3 | 7 | 30;
  label: string;
  submitted: number;
  approved: number;
  released: number;
  urgent: number;
};

export type DashboardDailyActivity = {
  date: string;
  label: string;
  submitted: number;
  approved: number;
  released: number;
};

export type DashboardStatusMetric = {
  status: RequestStatus;
  count: number;
  percentage: number;
};

export type DashboardServiceMetric = {
  name: string;
  total: number;
  reviewing: number;
  approved: number;
  released: number;
  urgent: number;
};

export type DashboardWorkstreamMetric = {
  name: string;
  released: number;
};

export type DashboardAuthorMetric = {
  authorName: string;
  handle: string;
  submitted: number;
  reviewing: number;
  approved: number;
  released: number;
  urgent: number;
};

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};
