"use client";

import { format } from "date-fns";
import { CheckCircle2, ExternalLink, Server, Ticket } from "lucide-react";

import { StatusBadge } from "@/components/pull-requests/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PullRequest } from "@/types/pull-request";

type RequestCardProps = {
  request: PullRequest;
  onApprove?: (request: PullRequest) => void;
  approving?: boolean;
  showApprove?: boolean;
};

function formattedDate(value: string) {
  return format(new Date(value), "MMM d, yyyy h:mm a");
}

export function RequestCard({
  request,
  onApprove,
  approving,
  showApprove,
}: RequestCardProps) {
  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{request.author_name}</CardTitle>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5" />
                {request.service_names.join(", ")}
              </span>
              <span>Submitted {formattedDate(request.created_at)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {request.is_urgent ? <Badge variant="urgent">Urgent</Badge> : null}
            <StatusBadge status={request.status} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div>
          <p className="text-sm font-medium">Pull requests</p>
          <div className="mt-2 space-y-2">
            {request.pull_request_items.map((item, index) => (
              <div
                key={`${item.url}-${index}`}
                className="grid gap-2 rounded-md border bg-background px-3 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto]"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-0 items-center gap-2 text-primary no-underline hover:underline"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.url}</span>
                </a>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary" className="gap-1">
                    {item.workstream}
                  </Badge>
                  <Badge variant="secondary" className="gap-1">
                    <Ticket className="h-3 w-3" />
                    {item.ticket_reference}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium">Description</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {request.description}
          </p>
        </div>
      </CardContent>

      {showApprove ? (
        <CardFooter className="justify-end">
          <Button
            type="button"
            onClick={() => onApprove?.(request)}
            disabled={approving}
            className="gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            {approving ? "Approving..." : "Approve"}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}
