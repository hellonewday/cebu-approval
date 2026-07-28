import { StatusRequestsPage } from "@/components/pull-requests/status-requests-page";

export default function ReleasedPage() {
  return (
    <StatusRequestsPage
      title="Released"
      description="Previously released requests."
      emptyMessage="No released requests have been recorded yet."
      status="Release"
      readOnly
    />
  );
}
