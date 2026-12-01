import type { NextRequest } from "next/server";
import { handleError, jsonResponse, workspaceFrom } from "@/lib/server/http";
import { fetchDashboard } from "@/lib/server/repository";

export async function GET(request: NextRequest) {
  const workspace = workspaceFrom(request);
  try {
    return jsonResponse(await fetchDashboard(workspace.id), 200, workspace);
  } catch (error) {
    return handleError(error);
  }
}
