import { SubmitRequestForm } from "@/components/pull-requests/submit-request-form";

export default function SubmitRequestPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-8">
        <p className="text-sm font-medium text-primary">Submit Request</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-normal">
          Pull request approval
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Submit one or more pull requests for review. New requests always start
          in Reviewing status.
        </p>
      </div>
      <SubmitRequestForm />
    </div>
  );
}
