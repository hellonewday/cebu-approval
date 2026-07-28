export const REQUEST_STATUSES = ["Reviewing", "Approved", "Release"] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type PullRequest = {
  id: string;
  author_name: string;
  service_names: string[];
  pull_request_urls: string[];
  description: string;
  ticket_references: number[];
  is_urgent: boolean;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
};

export type CreatePullRequestPayload = {
  authorName: string;
  serviceNames: string[];
  pullRequestUrls: string[];
  description: string;
  ticketReferences: number[];
  isUrgent: boolean;
};

export type ReleasePullRequestsPayload = {
  pipelineUrls: string[];
};

export type CreatePullRequestResult = {
  request: PullRequest;
  notificationSent: boolean;
  warning?: string;
};

export type ReleasePullRequestsResult = {
  releasedRequests: PullRequest[];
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
  recentRequests: PullRequest[];
};

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};
