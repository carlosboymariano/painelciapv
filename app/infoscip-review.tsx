"use client";
import type { Inspection } from "./types";
import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
type Event = {evento_id:string;processo:string;codigo_via:string;realizada:boolean;decisao_original:string;unidade_original:string;review:string;conclusao:string;inspectionId:number|null};
export function InfoscipReview({onEditLocation,inspections}:{onEditLocation:(id:number)=>void;inspections:Inspection[]}) {
  const [events,setEvents]=useState<Event[]>([]);
  const [open,setOpen]=useState(false);
  useEffect(()=>{const abort=new AbortController();fetch('/api/infoscip',{signal:abort.signal,cache:'no-store'}).then(r=>r.ok?r.json() as Promise<{events:Event[]}>:null).then(d=>{if(d)setEvents(d.events)}).catch(()=>{});return()=>abort.abort();},[inspections]);
  const count=events.filter(e=>e.review).length;
  return <>
    <Button type="button" onClick={()=>setOpen(true)} variant="outline" className="relative h-10 w-10 border-violet-300 bg-violet-50 p-0 text-violet-700 hover:bg-violet-100 hover:text-violet-800" title="Conferência gerencial" aria-label={`Conferência gerencial: ${count} alertas`}><ShieldAlert className="size-5"/>{count>0?<span aria-hidden="true" className="absolute -right-2 -top-2 rounded-full bg-violet-600 px-1.5 text-[10px] font-bold leading-5 text-white">{count}</span>:null}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle className="flex items-center gap-2 text-violet-800"><ShieldAlert className="size-5"/>Conferência gerencial</DialogTitle><DialogDescription>Coleta INFOSCIP · julho a novembro/2025. Acessórias posteriores incluídas. Datas de conclusão no sistema.</DialogDescription></DialogHeader><p className="text-sm text-slate-600">{events.filter(e=>e.realizada).length} vistorias realizadas · {events.filter(e=>!e.realizada).length} eventos não realizados</p><div className="space-y-3">{count === 0 ? <p className="rounded-lg bg-violet-50 p-4 text-sm text-violet-800">Nenhuma pendência de conferência gerencial.</p> : null}{events.filter(e=>e.review).map(e=><div key={e.evento_id} className="rounded-lg border border-violet-100 bg-violet-50/50 p-3 text-sm"><strong>{e.processo} {e.codigo_via}</strong><p className="text-slate-600">{e.unidade_original}</p><p>{e.decisao_original || 'Em andamento'} · {e.conclusao?.slice(0,10)}</p><p className="mt-1 whitespace-pre-line text-violet-900">{e.review || 'Correspondência sem divergências detectadas.'}</p>{e.inspectionId ? <Button variant="outline" size="sm" className="mt-2 border-violet-200 text-violet-800" onClick={()=>{setOpen(false);onEditLocation(e.inspectionId!);}}>Editar localização</Button> : null}</div>)}</div></DialogContent></Dialog>
  </>;
}
