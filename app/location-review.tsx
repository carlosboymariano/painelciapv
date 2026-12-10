"use client";
import { groupInspections } from "@/lib/inspection-groups";
import { buildingLocationKey } from "@/lib/location-matching";
import { formatCityName } from "@/lib/city-name";
import { useEffect, useRef, useState } from "react";
import { Bell, MapPinned, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Inspection } from "./types";

export function needsLocationReview(item: Inspection) {
  return item.latitude === null || item.longitude === null || item.notes.includes("[Localização aproximada]");
}
export function LocationAlerts({ inspections, onSaved, request }: { inspections: Inspection[]; onSaved: () => Promise<void>; request?: {id:number;sequence:number}|null }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Inspection | null>(null);
  const [lat, setLat] = useState(""); const [lng, setLng] = useState("");
  const [busy, setBusy] = useState(false);
  const [applyBuilding,setApplyBuilding]=useState(true);
  const [batchRunning,setBatchRunning]=useState(false);
  const [batchMessage,setBatchMessage]=useState("");
  const stopBatch=useRef(false);
  useEffect(()=>{if(!open)stopBatch.current=true;},[open]);
  useEffect(()=>()=>{stopBatch.current=true;},[]);
  async function runBatch(){
    stopBatch.current=false;setBatchRunning(true);let located=0,reused=0;
    try{while(!stopBatch.current){
      const response=await fetch('/api/location-job',{method:'POST'});const data=await response.json() as {error?:string;located:number;reused:number;remaining:number;done:boolean;unresolved:number;waitMs:number};if(!response.ok)throw Error(data.error||'Busca pausada.');located+=data.located||0;reused+=data.reused||0;
      setBatchMessage(`${located} registro(s) localizados · ${reused} reaproveitados · ${data.remaining} edificação(ões) na fila.`);
      if(data.located||data.reused)await onSaved();
      if(data.done){setBatchMessage(`Busca concluída. ${located} registro(s) localizados, ${reused} reaproveitados. ${data.unresolved} edificação(ões) precisam de pesquisa manual.`);break;}
      if(data.waitMs)await new Promise(resolve=>setTimeout(resolve,data.waitMs));
    }}catch(e){setBatchMessage(e instanceof Error?e.message:'Busca pausada.');}finally{setBatchRunning(false);await onSaved();}
  }
  const [category, setCategory] = useState("pending");
  const handledRequest = useRef<number>(0);
  useEffect(() => {
    if (!request || handledRequest.current === request.sequence) return;
    const item = inspections.find(item => item.id === request.id);
    if (!item) return;
    handledRequest.current = request.sequence;
    setApplyBuilding(true);setSelected(item);setLat(item.latitude?.toString() ?? "");setLng(item.longitude?.toString() ?? "");setOpen(true);
  }, [request,inspections]);
  const missing = inspections.filter(item => item.latitude === null || item.longitude === null);
  const approximate = inspections.filter(item => item.latitude !== null && item.longitude !== null && item.notes.includes("[Localização aproximada]"));
  const pendingCount = missing.length + approximate.length;
  const pending = category === "missing" ? missing : category === "approximate" ? approximate : category === "all" ? inspections : [...missing, ...approximate];
  function select(item: Inspection) { setApplyBuilding(true);setSelected(item); setLat(item.latitude?.toString() ?? ""); setLng(item.longitude?.toString() ?? ""); }
  async function search() {
    if (!selected) return;
    setBusy(true);
    try {
      for(let attempt=0;attempt<8;attempt++){
        const response=await fetch('/api/location-job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:selected.id})});
        const data=await response.json() as {error?:string;candidate?:{latitude:number;longitude:number};done:boolean;waitMs:number};
        if(!response.ok)throw Error(data.error||'Busca indisponível.');
        if(data.candidate){setLat(String(data.candidate.latitude));setLng(String(data.candidate.longitude));break;}
        if(data.done||attempt===7)throw Error('Não houve correspondência segura por endereço ou nome. Ajuste o ponto manualmente.');
        if(data.waitMs)await new Promise(resolve=>setTimeout(resolve,data.waitMs));
      }
      toast.info("Ponto sugerido. Confira a posição antes de confirmar.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Falha ao buscar endereço."); }
    finally { setBusy(false); }
  }
  async function save(confirmed: boolean) {
    if (!selected) return;
    if (!lat.trim() || !lng.trim() || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) { toast.error("Selecione um ponto no mapa ou informe coordenadas válidas."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/inspections", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selected.id, latitude: Number(lat), longitude: Number(lng), confirmed, applyBuilding }) });
      const data = await response.json() as { error?: string; updated?: number };
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
      await onSaved(); setSelected(null);
      toast.success(`${confirmed ? "Localização conferida." : "Ponto aproximado salvo."} ${data.updated || 1} vistoria(s) atualizadas.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Falha ao salvar."); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="outline" onClick={() => {setCategory("pending");setSelected(null);setOpen(true);}} title="Alertas e edição de localizações" aria-label={`Alertas de localização: ${missing.length} sem ponto, ${approximate.length} aproximados`} className="relative h-10 shrink-0 border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100 hover:text-orange-900"><Bell className="size-5"/><span className="hidden md:inline">Localizações</span><span className="rounded-full bg-panel-brand px-2 text-xs font-bold text-foreground" aria-live="polite">{pendingCount}</span></Button>
    <Dialog open={open} onOpenChange={(value) => { if (!busy) { setOpen(value); if (!value) setSelected(null); } }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Bell className="size-5 text-panel-accent"/>Conferência de localização</DialogTitle><DialogDescription>{missing.length} sem localização · {approximate.length} localizados automaticamente ou salvos como aproximados. Confira os aproximados quando precisar.</DialogDescription></DialogHeader>
        {selected ? <div className="space-y-4"><Button variant="ghost" disabled={busy} onClick={() => setSelected(null)}>← Voltar aos alertas</Button><div><h3 className="font-bold">{selected.placeName}</h3><p className="text-sm text-slate-600">{selected.address} · {selected.district} · {formatCityName(selected.city)}</p><p className="mt-1 text-xs text-slate-500">{selected.referenceNumber} · {selected.inspectedAt}</p></div>
          <Button variant="outline" disabled={busy} onClick={search}><Search/>Buscar por endereço ou nome</Button>
          <p className="text-sm text-slate-600">Clique no mapa ou arraste o marcador até o local desejado. Sem um ponto escolhido, o mapa mostra apenas a região de referência.</p>
          <ReviewMap lat={lat} lng={lng} onChange={(a,b) => { setLat(a.toFixed(6)); setLng(b.toFixed(6)); }}/>
          <div className="grid grid-cols-2 gap-3"><label className="text-sm">Latitude<Input aria-label="Latitude da vistoria" value={lat} onChange={e => setLat(e.target.value)} inputMode="decimal"/></label><label className="text-sm">Longitude<Input aria-label="Longitude da vistoria" value={lng} onChange={e => setLng(e.target.value)} inputMode="decimal"/></label></div>
          {buildingLocationKey(selected) ? <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={applyBuilding} onChange={e=>setApplyBuilding(e.target.checked)} className="mt-1"/>Aplicar às outras vistorias desta edificação que ainda não têm localização conferida. Pontos já confirmados serão preservados.</label> : null}
          <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => save(false)}>Salvar como aproximado</Button><Button className="bg-panel-brand text-white hover:bg-panel-brand-hover" disabled={busy} onClick={() => save(true)}><MapPinned/>Confirmar localização</Button></div>
          <p className="text-xs text-slate-500">Salvar como aproximado mantém o alerta. Confirmar localização encerra a pendência para todos os usuários.</p>
        </div> : <div className="space-y-2"><div className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3"><div className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={batchRunning||busy} onClick={runBatch}>Localizar pendentes automaticamente</Button>{batchRunning ? <Button variant="ghost" onClick={()=>{stopBatch.current=true;setBatchMessage("Pausando após a consulta atual. Você poderá continuar depois.");}}>Pausar busca</Button> : null}</div><p className="mt-2 text-xs text-slate-600">Pesquisa por endereço e nome. Sugestões ficam como aproximadas. Locais já conferidos são reaproveitados. Você pode pausar e continuar.</p>{batchMessage ? <p role="status" className="mt-2 text-sm">{batchMessage}</p> : null}</div><div className="mb-4 flex flex-wrap gap-2"><Button variant={category === "pending" ? "default" : "outline"} onClick={() => setCategory("pending")}>Pendentes ({pendingCount})</Button><Button variant={category === "missing" ? "default" : "outline"} onClick={() => setCategory("missing")}>Sem ponto ({missing.length})</Button><Button variant={category === "approximate" ? "default" : "outline"} onClick={() => setCategory("approximate")}>Aproximados ({approximate.length})</Button><Button variant={category === "all" ? "default" : "outline"} onClick={() => setCategory("all")}>Todos os locais ({inspections.length})</Button></div>{pending.length === 0 ? <p className="rounded-xl bg-background p-6 text-center">Nenhum registro nesta categoria.</p> : groupInspections(pending).map(group => { const item=group.latest; return <button key={item.id} onClick={() => select(item)} className="w-full rounded-xl border border-slate-200 p-4 text-left hover:border-[#ef7d22] hover:bg-panel-tint"><span className="text-xs font-semibold text-panel-accent">{item.latitude === null || item.longitude === null ? "Sem localização" : item.notes.includes("[Localização aproximada]") ? "Localização aproximada" : "Localização cadastrada"}</span><strong className="mt-1 block">{item.placeName}</strong><span className="block text-sm text-slate-600">{item.address} · {formatCityName(item.city)}</span><span className="mt-2 block text-xs text-slate-500">{group.items.length} vistoria(s) nesta edificação · Conferir e ajustar →</span></button>;})}</div>}
      </DialogContent>
    </Dialog>
  </>;
}
function ReviewMap({ lat, lng, onChange }: { lat: string; lng: string; onChange: (lat: number, lng: number) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<import("leaflet").Map | null>(null);
  const marker = useRef<import("leaflet").Marker | null>(null);
  const change = useRef(onChange); change.current = onChange;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void import("leaflet").then(L => {
      if (!active || !container.current) return;
      const m = L.map(container.current).setView([-18.8529, -41.9494], 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 19 }).addTo(m);
      m.on("click", e => change.current(e.latlng.lat, e.latlng.lng));
      map.current = m; setReady(true); m.invalidateSize();
    });
    return () => { active = false; map.current?.remove(); map.current = null; marker.current = null; };
  }, []);
  useEffect(() => {
    let active = true;
    void import("leaflet").then(L => {
      if (!active || !ready || !map.current || !lat.trim() || !lng.trim()) return;
      const a = Number(lat), b = Number(lng);
      if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return;
      if (!marker.current) {
        marker.current = L.marker([a,b], { draggable: true, icon: L.divIcon({ className: "inspection-marker-shell", html: '<span class="inspection-marker"><span></span></span>', iconSize: [30,36], iconAnchor: [15,34] }) }).addTo(map.current);
        marker.current.on("dragend", () => { const p = marker.current!.getLatLng(); change.current(p.lat,p.lng); });
      } else marker.current.setLatLng([a,b]);
      map.current.setView([a,b], Math.max(map.current.getZoom(),16));
    });
    return () => { active = false; };
  }, [lat,lng,ready]);
  return <div ref={container} className="h-[300px] rounded-xl border border-slate-200" aria-label="Mapa para ajuste manual da localização"/>;
}
