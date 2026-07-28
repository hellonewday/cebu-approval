import { StatusRequestsPage } from "@/components/pull-requests/status-requests-page";

export default function ReviewingPage() {
  return (
    <StatusRequestsPage
      title="Reviewing"
      description="Requests waiting for approval."
      emptyMessage="No requests are currently waiting for review."
      status="Reviewing"
      showApprove
    />
  );
}
