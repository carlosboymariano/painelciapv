import { and, eq, isNull, lte } from 'drizzle-orm';
import { getDb } from '@/db';
import { inspections, locationGeocodeCache, locationGeocodeControl } from '@/db/schema';
import { buildingLocationKey, chooseLocation, locationNotes, locationQueries, normLocation, type GeoResult } from './location-matching';
import { reuseConfirmedLocations } from './reuse-locations';
export async function runLocationStep(selectedId?:number){
 const reused=await reuseConfirmedLocations(),db=getDb();
 const rows=await db.select().from(inspections);
 const groups=new Map<string,typeof rows>();
 for(const row of rows){if(selectedId ? row.id!==selectedId : row.latitude!==null||row.longitude!==null)continue;const key=buildingLocationKey(row)||`record:${row.id}`;const list=groups.get(key)||[];list.push(row);groups.set(key,list);}
 const cached=new Map((await db.select().from(locationGeocodeCache)).map(c=>[c.queryKey,JSON.parse(c.payload) as GeoResult[]]));
 let unresolved=0;let candidate:{group:typeof rows;query:string;byName:boolean}|null=null;
 const pending=[...groups.values()];
 // Reuse cached successful searches before sending another external request.
 for(const group of pending){if(!selectedId&&group.some(r=>r.notes.includes("Múltiplos endereços cadastrais"))){unresolved++;continue;}const row=group[0],queries=locationQueries(row);let resolved=false,unknown=false;
  for(let index=0;index<queries.length;index++){const {query,byName}=queries[index],results=cached.get(normLocation(query));if(!results){unknown=true;if(!candidate)candidate={group,query,byName};break;}const suggestion=chooseLocation(row,results,byName);if(suggestion&&(selectedId||suggestion.score>1)){const updated=selectedId?0:await applySuggestion(group,suggestion);return {done:Boolean(selectedId),candidate:selectedId?suggestion:undefined,reused,located:updated,remaining:pending.length-1,missingBuildings:pending.length-1,unresolved,waitMs:0};}}
  if(!resolved&&!unknown)unresolved++;
 }
 if(!candidate)return {done:true,reused,located:0,remaining:0,missingBuildings:pending.length,unresolved:pending.length,waitMs:0};
 const now=Date.now();await db.insert(locationGeocodeControl).values({id:'nominatim',nextAllowedAt:0}).onConflictDoNothing();
 const lease=await db.update(locationGeocodeControl).set({nextAllowedAt:now+15500}).where(and(eq(locationGeocodeControl.id,'nominatim'),lte(locationGeocodeControl.nextAllowedAt,now))).returning();
 if(!lease.length){const [control]=await db.select().from(locationGeocodeControl).where(eq(locationGeocodeControl.id,'nominatim'));return {done:false,reused,located:0,remaining:pending.length-unresolved,missingBuildings:pending.length,unresolved,waitMs:Math.max(1000,control.nextAllowedAt-now)};}
 const url=new URL('https://nominatim.openstreetmap.org/search');url.searchParams.set('q',candidate.query);url.searchParams.set('format','jsonv2');url.searchParams.set('limit','5');url.searchParams.set('addressdetails','1');url.searchParams.set('countrycodes','br');
 const response=await fetch(url,{headers:{'User-Agent':'ControleVistorias3Cia/1.1 (+https://controle-vistorias-3cia.carlosapolinarioboym.chatgpt.site)','Accept-Language':'pt-BR,pt;q=0.9'},signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('O serviço de localização está indisponível. A fila foi pausada; os dados já salvos foram preservados.');
 const results=await response.json() as GeoResult[];if(!Array.isArray(results))throw new Error('Resposta de localização inválida.');
 await db.insert(locationGeocodeCache).values({queryKey:normLocation(candidate.query),payload:JSON.stringify(results),queriedAt:now}).onConflictDoNothing();
 const suggestion=chooseLocation(candidate.group[0],results,candidate.byName);const located=suggestion&&suggestion.score>1&&!selectedId?await applySuggestion(candidate.group,suggestion):0;
 return {done:Boolean(selectedId&&suggestion),candidate:selectedId?suggestion:undefined,reused,located,remaining:pending.length-unresolved-(located?1:0),missingBuildings:pending.length-(located?1:0),unresolved,waitMs:15500};
}
async function applySuggestion(rows:typeof inspections.$inferSelect[],point:{latitude:number;longitude:number;precision:string;label:string}){
 const db=getDb();let count=0;for(const row of rows){const changed=await db.update(inspections).set({latitude:point.latitude,longitude:point.longitude,notes:locationNotes(row.notes,`[Localização aproximada] Fonte: OpenStreetMap/Nominatim; precisão: ${point.precision}. Sugestão: ${point.label}. Conferência gerencial pendente.`)}).where(and(eq(inspections.id,row.id),isNull(inspections.latitude),isNull(inspections.longitude),eq(inspections.notes,row.notes))).returning({id:inspections.id});count+=changed.length;}return count;
}
