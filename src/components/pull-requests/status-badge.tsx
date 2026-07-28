import { Badge } from "@/components/ui/badge";
import type { RequestStatus } from "@/types/pull-request";

type StatusBadgeProps = {
  status: RequestStatus;
};

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === "Reviewing") {
    return <Badge variant="reviewing">Reviewing</Badge>;
  }

  if (status === "Approved") {
    return <Badge variant="approved">Approved</Badge>;
  }

  return <Badge variant="release">Release</Badge>;
}
