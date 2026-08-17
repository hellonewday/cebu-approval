import { SubmitRequestForm } from "@/components/pull-requests/submit-request-form";
import { Badge } from "@/components/ui/badge";

export default function SubmitRequestPage() {
  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Submit Request</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-normal">
            Pull request approval
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Package PRs with their workstream and ticket IDs, then send one
            clean approval message to reviewers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">Reviewing</Badge>
          <Badge variant="secondary">Tagged author</Badge>
          <Badge variant="secondary">Release-ready notes</Badge>
        </div>
      </div>

      <SubmitRequestForm />
    </div>
  );
}
