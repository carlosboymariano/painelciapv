import { canManageLocations } from "@/lib/manager-access";
export async function GET(request: Request) {
  return Response.json({ canManageLocations: canManageLocations(request.headers) }, { headers: { "Cache-Control": "private, no-store" } });
}
