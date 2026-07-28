import type { PullRequest } from "@/types/pull-request";

export type ServicePipelineRequirement = {
  name: string;
  requestCount: number;
};

export function getUniqueServiceNames(requests: PullRequest[]) {
  return Array.from(
    new Set(requests.flatMap((request) => request.service_names)),
  ).sort((left, right) => left.localeCompare(right));
}

export function getServicePipelineRequirements(requests: PullRequest[]) {
  const serviceCounts = new Map<string, number>();

  requests.forEach((request) => {
    const serviceNames = Array.from(new Set(request.service_names));

    serviceNames.forEach((serviceName) => {
      serviceCounts.set(serviceName, (serviceCounts.get(serviceName) ?? 0) + 1);
    });
  });

  return Array.from(serviceCounts.entries())
    .map<ServicePipelineRequirement>(([name, requestCount]) => ({
      name,
      requestCount,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}
