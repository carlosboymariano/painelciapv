import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '@/db';
import { inspections } from '@/db/schema';
import { reusableLocations, locationNotes } from './location-matching';
export async function reuseConfirmedLocations(){
 const db=getDb();const rows=await db.select().from(inspections);const assignments=reusableLocations(rows);let count=0;
 for(const {target,source} of assignments){const updated=await db.update(inspections).set({latitude:source.latitude,longitude:source.longitude,notes:locationNotes(target.notes,`[Localização conferida] Reaproveitada da edificação já conferida pelo gestor (registro ${source.id}).`)}).where(and(eq(inspections.id,target.id),isNull(inspections.latitude),isNull(inspections.longitude),eq(inspections.notes,target.notes))).returning({id:inspections.id});count+=updated.length;}
 return count;
}
