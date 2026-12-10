export type LocationRow={id:number;placeName:string;address:string;city:string;district:string;latitude:number|null;longitude:number|null;notes:string};
export const normLocation=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,' ').replace(/\s+/g,' ').trim();
export function buildingLocationKey(r:LocationRow){
 const name=normLocation(r.placeName),city=normLocation(r.city);
 const address=normLocation(r.address).replace(/^(r|rua) /,'rua ').replace(/^(av|avenida) /,'avenida ').replace(/^(rod|rodovia) /,'rodovia ').replace(/^(pca|praca) /,'praca ');
 if(!name||/^(nao informado|sem nome|nao informada)$/.test(name)||!city||!address||!/\d/.test(address)||/\b(s n|sem numero)\b/.test(address))return null;
 return `${name}|${address}|${city}|${normLocation(r.district)}`;
}
export function reusableLocations<T extends LocationRow>(rows:T[]){
 const groups=new Map<string,T[]>();for(const row of rows){const key=buildingLocationKey(row);if(key){const list=groups.get(key)||[];list.push(row);groups.set(key,list);}}
 const assignments:{target:T;source:T}[]=[];
 for(const group of groups.values()){
  if(group.some(r=>r.notes.includes("Múltiplos endereços cadastrais")))continue;
  const confirmed=group.filter(r=>r.latitude!==null&&r.longitude!==null&&r.notes.includes('[Localização conferida]'));
  if(!confirmed.length)continue;const source=confirmed[0];
  if(confirmed.some(r=>Math.abs(r.latitude!-source.latitude!)>0.0002||Math.abs(r.longitude!-source.longitude!)>0.0002))continue;
  for(const target of group)if(target.latitude===null&&target.longitude===null)assignments.push({target,source});
 }
 return assignments;
}
export function locationNotes(notes:string,label:string){return `${notes.replace(/\[Localização (?:aproximada|conferida)\]/g,'').replace(/localização pendente/gi,'localização definida').trim()}\n${label}`.trim();}
export type GeoResult={lat:string;lon:string;display_name?:string;name?:string;type?:string;addresstype?:string;address?:Record<string,string>};
export function locationQueries(r:LocationRow){
 const proposals=[{parts:[r.address,r.city,'Minas Gerais','Brasil'],byName:false},{parts:[r.address,r.district,r.city,'Minas Gerais','Brasil'],byName:false},{parts:[r.placeName,r.city,'Minas Gerais','Brasil'],byName:true},{parts:[r.address.split(',')[0],r.city,'Minas Gerais','Brasil'],byName:false}];
 const seen=new Set<string>();return proposals.flatMap(p=>{const query=p.parts.filter(Boolean).join(', '),key=normLocation(query);if(seen.has(key))return [];seen.add(key);return [{query,byName:p.byName}];});
}
export function chooseLocation(r:LocationRow,results:GeoResult[],byName:boolean){
 const city=normLocation(r.city);const road=normLocation(r.address.split(',')[0]).replace(/^(rua|r|avenida|av|rodovia|rod|praca|pca) /,'');
 const tokens=normLocation(r.placeName).split(' ').filter(t=>t.length>2&&!['ltda','eireli','comercio','servicos'].includes(t));
 const expectedNumber=r.address.match(/,\s*(\d+[a-z]?)/i)?.[1]?.toLowerCase();
 const picks=results.flatMap(result=>{
  const a=result.address||{},lat=Number(result.lat),lng=Number(result.lon);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat< -23.5||lat> -14||lng< -51.5||lng> -39.5)return [];
  if(![a.city,a.town,a.village,a.municipality].filter(Boolean).some(v=>normLocation(v)===city))return [];
  if(['administrative','city','town','village','municipality','postcode','county','state','suburb','neighbourhood'].includes(result.addresstype||result.type||''))return [];
  const district=normLocation(r.district),actualDistrict=normLocation(a.suburb||a.neighbourhood||a.quarter||'');if(district&&actualDistrict&&district!==actualDistrict)return [];
  const actualRoad=normLocation(a.road||a.pedestrian||a.highway||'').replace(/^(rua|r|avenida|av|rodovia|rod|praca|pca) /,'');
  const roadMatches=Boolean(road&&actualRoad&&road===actualRoad);
  const text=normLocation(result.name||result.display_name||'');const nameMatches=tokens.length>0&&tokens.filter(t=>text.split(' ').includes(t)).length/tokens.length>=0.7;
  if(byName?!nameMatches:!roadMatches)return [];
  const precise=roadMatches&&Boolean(expectedNumber)&&expectedNumber===a.house_number?.toLowerCase();
  return [{latitude:lat,longitude:lng,precision:precise?'endereço com número':byName?'nome do estabelecimento':'referência da rua',label:result.display_name||result.name||r.address,score:precise?3:byName?2:1}];
 });const sorted=picks.sort((a,b)=>b.score-a.score);const best=sorted[0];if(best?.score===1){const roads=sorted.filter(p=>p.score===1);return {...best,latitude:roads.reduce((sum,p)=>sum+p.latitude,0)/roads.length,longitude:roads.reduce((sum,p)=>sum+p.longitude,0)/roads.length,precision:'referência aproximada da rua; número não identificado'};}if(best&&sorted.some(p=>p.score===best.score&&(Math.abs(p.latitude-best.latitude)>0.001||Math.abs(p.longitude-best.longitude)>0.001)))return null;return best||null;
}
