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
            {request.pull_request_urls.map((url) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm text-primary no-underline hover:bg-accent"
              >
                <ExternalLink className="h-4 w-4 shrink-0" />
                <span className="truncate">{url}</span>
              </a>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium">Description</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {request.description}
          </p>
        </div>

        <div>
          <p className="text-sm font-medium">Ticket numbers</p>
          {request.ticket_references.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {request.ticket_references.map((ticket, index) => (
                <Badge key={`${ticket}-${index}`} variant="secondary" className="gap-1">
                  <Ticket className="h-3 w-3" />
                  {ticket}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">None</p>
          )}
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
