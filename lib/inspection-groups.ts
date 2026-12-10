import type { Inspection } from "@/app/types";
const normalize = (value:string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g," ").replace(/\s+/g," ").trim();
const road = (value:string) => normalize(value).replace(/^(rua|r) /,"rua ").replace(/^(avenida|av) /,"avenida ").replace(/^(praca|pca) /,"praca ").replace(/^(rodovia|rod) /,"rodovia ");
export type InspectionGroup={key:string;items:Inspection[];latest:Inspection;point:Inspection|null};
export function groupInspections(rows:Inspection[]):InspectionGroup[]{
 const groups=new Map<string,Inspection[]>();
 for(const row of rows){const name=normalize(row.placeName),address=road(row.address),city=normalize(row.city);const key=name&&address&&city?`${name}|${address}|${city}`:`record:${row.id}`;const list=groups.get(key)||[];list.push(row);groups.set(key,list);}
 return [...groups].map(([key,items])=>{items.sort((a,b)=>b.inspectedAt.localeCompare(a.inspectedAt)||b.id-a.id);const located=items.filter(r=>r.latitude!==null&&r.longitude!==null);return {key,items,latest:items[0],point:located.find(r=>r.notes.includes('[Localização conferida]'))||located[0]||null};}).sort((a,b)=>b.latest.inspectedAt.localeCompare(a.latest.inspectedAt)||b.latest.id-a.latest.id);
}
export function groupProcesses(items:Inspection[]){const groups=new Map<string,Inspection[]>();for(const row of items){const key=row.referenceNumber||'Sem PAF informado';const list=groups.get(key)||[];list.push(row);groups.set(key,list);}return [...groups];}
