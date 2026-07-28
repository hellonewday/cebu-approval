import { REQUEST_STATUSES, type RequestStatus } from "@/types/pull-request";

const allowedTransitions: Record<RequestStatus, RequestStatus[]> = {
  Reviewing: ["Approved"],
  Approved: ["Release"],
  Release: [],
};

export function isRequestStatus(value: unknown): value is RequestStatus {
  return (
    typeof value === "string" &&
    REQUEST_STATUSES.includes(value as RequestStatus)
  );
}

export function canTransitionStatus(
  currentStatus: RequestStatus,
  nextStatus: RequestStatus,
) {
  return allowedTransitions[currentStatus].includes(nextStatus);
}
