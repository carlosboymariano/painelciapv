import { activeInfoscipReview } from "@/lib/active-infoscip-review";
import { getDb } from "@/db";
import { infoscipEvents, inspections } from "@/db/schema";
import { canManageLocations } from "@/lib/manager-access";
export async function GET(request: Request) {
  if (!canManageLocations(request.headers)) return Response.json({error:"Acesso gerencial necessário."},{status:403});
  const db = getDb();
  const rows = await db.select().from(infoscipEvents);
  const locations = new Map((await db.select().from(inspections)).map(row => [row.id,row]));
  return Response.json({events:rows.map(r=>({...JSON.parse(r.payload),inspectionId:r.inspectionId,review:activeInfoscipReview(r.review,r.inspectionId ? locations.get(r.inspectionId) : undefined)}))},{headers:{"Cache-Control":"private, no-store"}});
}
