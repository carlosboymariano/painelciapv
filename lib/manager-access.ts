import { env } from "cloudflare:workers";

// This header must be supplied by the authenticated institutional gateway.
export function canManageLocations(headers: Headers): boolean {
  const email = headers.get("oai-authenticated-user-email")?.trim().toLowerCase();
  const managers = env.LOCATION_MANAGER_EMAILS?.split(",").map(item => item.trim().toLowerCase()) ?? [];
  return Boolean(headers.get("oai-authenticated-user-id") && email && managers.includes(email));
}
