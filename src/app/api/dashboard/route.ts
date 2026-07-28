import { apiSuccess, errorToResponse } from "@/lib/http";
import { getDashboardData } from "@/lib/pull-requests/repository";
import type { DashboardData } from "@/types/pull-request";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET() {
  try {
    const dashboardData = await getDashboardData();
    return apiSuccess<DashboardData>(dashboardData);
  } catch (error) {
    return errorToResponse(error, "Dashboard data could not be loaded.");
  }
}
