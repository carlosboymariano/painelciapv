"use client";
import { formatCityName } from "@/lib/city-name";
import { InspectionDetail, InspectionResults } from "./inspection-results";
import { inspectionViews, type InspectionView } from "./views";
import { groupInspections } from "@/lib/inspection-groups";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Building2, CalendarDays, CheckCircle2, Crosshair, FileText, List, LocateFixed, MapPinned, Plus, RefreshCw, Search, ShieldCheck, SlidersHorizontal, Users } from "lucide-react";
import { toast } from "sonner";
import { Tabs } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { territorialUnits } from "@/data/territorial-units";

import { LocationAlerts } from "../location-review";
import type { Inspection } from "../types";

const MapPanel = lazy(() => import("../map-panel").then(module => ({ default: module.MapPanel })));

type Draft = { placeName: string; address: string; district: string; city: string; latitude: string; longitude: string; inspectedAt: string; inspectionType: string; status: string; team: string; referenceNumber: string; notes: string; duplicateReason: string };

const initialDraft = (): Draft => ({ placeName: "", address: "", district: "", city: "Governador Valadares", latitude: "", longitude: "", inspectedAt: new Date().toISOString().slice(0, 10), inspectionType: "Fiscalização", status: "", team: "", referenceNumber: "", notes: "", duplicateReason: "" });

function normalizeCity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
}

export default function InspectionWorkspace({ view }: { view: InspectionView }) {
  const searching = view === "buscas";
  const status = view === "autuadas" ? "Autuada" : view === "liberadas" ? "Liberada" : null;
  const title = inspectionViews.find(({ slug }) => slug === view)!.title;
  const [layout, setLayout] = useState<"lista" | "mapa">("lista");
  const [searchMode, setSearchMode] = useState("busca");
  const [districtFilter, setDistrictFilter] = useState("");
  const [addressFilter, setAddressFilter] = useState("");
  const [density, setDensity] = useState(false);
  const showMap = !searching && layout === "mapa";
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [canManageLocations, setCanManageLocations] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const invalidPeriod = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const [statusFilter, setStatusFilter] = useState("Todas");
  const [showTerritories, setShowTerritories] = useState(false);
  const [cityFilter, setCityFilter] = useState("all");
  const [territoryUnit, setTerritoryUnit] = useState("all");
  const [territoryView, setTerritoryView] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [duplicates, setDuplicates] = useState<Inspection[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailRegion = useRef<HTMLDivElement>(null);
  const mapRegion = useRef<HTMLElement>(null);
  const filterMode = searching && searchMode === "filtros";
  const needsSearch = searching && (filterMode
    ? cityFilter === "all" && !districtFilter.trim() && !addressFilter.trim() && !dateFrom && !dateTo && statusFilter === "Todas"
    : query.trim().length < 2);

  const selectFromMap = useCallback((id: number) => {
    setSelectedId(id);
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 1023px)").matches) detailRegion.current?.scrollIntoView({ block: "start" });
    });
  }, []);

  const loadInspections = useCallback(async () => {
    setLoading(true); setLoadError("");
    try {
      const response = await fetch("/api/inspections", { cache: "no-store" });
      const data = (await response.json()) as { inspections?: Inspection[]; error?: string };
      if (!response.ok) throw new Error(data.error);
      setInspections(data.inspections ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Não foi possível carregar.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadInspections(); }, [loadInspections]);
  useEffect(() => {
    if (view !== "vistorias") return;
    const request = new AbortController();
    void fetch("/api/profile", { cache: "no-store", signal: request.signal })
      .then(async response => response.ok ? await response.json() as { canManageLocations?: boolean } : null)
      .then(profile => setCanManageLocations(profile?.canManageLocations === true))
      .catch(() => undefined);
    return () => request.abort();
  }, [view]);
  useEffect(() => {
    const context = (document as Document & { modelContext?: { registerTool: (tool: Record<string, unknown>, options?: { signal?: AbortSignal }) => void | Promise<void> } }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    void Promise.resolve(context.registerTool({
      name: "list_inspections", title: "Listar vistorias", description: "Lista as vistorias de fiscalização visíveis no painel atual.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute: async () => ({ total: inspections.length, inspections: inspections.slice(0, 50).map((item) => ({ id: item.id, local: item.placeName, endereco: item.address, municipio: item.city, data: item.inspectedAt, situacao: item.status })) }),
    }, { signal: lifecycle.signal })).catch(() => undefined);
    return () => lifecycle.abort();
  }, [inspections]);

  const cityOptions = useMemo(() => {
    const cities = new Map<string, string>();
    for (const item of inspections) {
      const key = normalizeCity(item.city);
      if (key && !cities.has(key)) cities.set(key, formatCityName(item.city));
    }
    return [...cities].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [inspections]);

  const searchedRows = useMemo(() => {
    if (invalidPeriod || needsSearch) return [];
    const value = normalizeCity(filterMode ? "" : query);
    const referenceQuery = value.replace(/^(paf|reds)\b[\s:#-]*/i, "").replace(/[^a-z0-9]/g, "");
    const tokens = value.replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean);
    const district = normalizeCity(filterMode ? districtFilter : "");
    const address = normalizeCity(filterMode ? addressFilter : "");
    return inspections.filter((item) => {
      const fields = normalizeCity([item.placeName, item.address, item.district, item.city, item.team, item.referenceNumber, item.status].join(" ")).replace(/[^a-z0-9]+/g, " ");
      const matchesText = tokens.every(token => fields.includes(token)) || Boolean(referenceQuery && item.referenceNumber.toLowerCase().replace(/[^a-z0-9]/g, "").includes(referenceQuery));
      return matchesText && (!district || normalizeCity(item.district).includes(district))
        && (!address || normalizeCity(item.address).includes(address))
        && (status || statusFilter === "Todas" || (searching && !filterMode) || item.status === statusFilter)
        && (!dateFrom || item.inspectedAt.slice(0, 10) >= dateFrom)
        && (!dateTo || item.inspectedAt.slice(0, 10) <= dateTo)
        && (cityFilter === "all" || normalizeCity(item.city) === cityFilter);
    });
  }, [inspections, needsSearch, invalidPeriod, filterMode, query, addressFilter, districtFilter, status, statusFilter, searching, dateFrom, dateTo, cityFilter]);

  const groups = useMemo(() => {
    if (!status) return [];
    return groupInspections(searchedRows).filter(group => group.latest.status === status);
  }, [searchedRows, status]);
  const filtered = useMemo(() => status ? groups.flatMap(group => group.items) : searchedRows, [groups, searchedRows, status]);
  const hasMapped = showMap && filtered.some(item => item.latitude !== null && item.longitude !== null);
  const selected = filtered.find(item => item.id === selectedId);
  const selectedGroup = status ? groups.find(group => group.items.some(visit => visit.id === selectedId)) : undefined;

  function showInspectionOnMap() {
    setLayout("mapa");
    requestAnimationFrame(() => mapRegion.current?.focus());
  }

  function updateDraft(field: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (field !== "duplicateReason") setDuplicates([]);
  }

  async function locateAddress() {
    if (!draft.address.trim() || !draft.city.trim()) { toast.error("Informe o endereço e o município."); return; }
    setLocating(true);
    try {
      const fullQuery = [draft.address, draft.district, draft.city].filter(Boolean).join(", ");
      const response = await fetch(`/api/geocode?query=${encodeURIComponent(fullQuery)}`);
      let data = (await response.json()) as { results?: Array<{ lat: string; lon: string; address?: Record<string, string> }>; error?: string };
      if (!response.ok || !data.results?.length) {
        const directUrl = new URL("https://nominatim.openstreetmap.org/search");
        directUrl.searchParams.set("q", `${fullQuery}, Minas Gerais, Brasil`);
        directUrl.searchParams.set("format", "jsonv2");
        directUrl.searchParams.set("limit", "5");
        directUrl.searchParams.set("addressdetails", "1");
        const directResponse = await fetch(directUrl);
        const directResults = (await directResponse.json()) as NonNullable<typeof data.results>;
        data = { results: directResults };
      }
      if (!data.results?.length) throw new Error("Endereço não encontrado.");
      const result = data.results[0];
      setDraft((current) => ({ ...current, latitude: Number(result.lat).toFixed(6), longitude: Number(result.lon).toFixed(6), district: current.district || result.address?.suburb || result.address?.neighbourhood || "" }));
      toast.success("Endereço localizado no mapa.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha na busca."); }
    finally { setLocating(false); }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) { toast.error("Geolocalização indisponível neste dispositivo."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition((position) => {
      setDraft((current) => ({ ...current, latitude: position.coords.latitude.toFixed(6), longitude: position.coords.longitude.toFixed(6) }));
      setLocating(false); toast.success("Localização atual capturada.");
    }, () => { setLocating(false); toast.error("Não foi possível obter a localização atual."); }, { enableHighAccuracy: true, timeout: 12000 });
  }

  async function saveInspection(confirmDuplicate = false) {
    setSaving(true);
    try {
      const response = await fetch("/api/inspections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...draft, latitude: Number(draft.latitude), longitude: Number(draft.longitude), confirmDuplicate }) });
      const data = (await response.json()) as { inspection?: Inspection; duplicates?: Inspection[]; error?: string };
      if (response.status === 409 && data.duplicates) { setDuplicates(data.duplicates); toast.warning("Confira os registros próximos antes de continuar."); return; }
      if (!response.ok || !data.inspection) throw new Error(data.error ?? "Não foi possível salvar.");
      setInspections((current) => [data.inspection!, ...current]); setSelectedId(data.inspection.id); setDraft(initialDraft()); setDuplicates([]); setDialogOpen(false); toast.success("Vistoria registrada com sucesso.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha ao salvar."); }
    finally { setSaving(false); }
  }

  return (
    <main className="flex min-h-screen flex-col bg-background text-slate-950">
      <SiteHeader title={title} />
      <div className="mx-auto w-full max-w-[1520px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <a href="/georreferenciamento" className="rounded-lg border border-slate-200 bg-card px-3 py-2 text-sm font-semibold text-panel-accent hover:bg-orange-50">Voltar às opções</a>
          {view === "vistorias" && (canManageLocations ? (
            <LocationAlerts inspections={inspections} onSaved={loadInspections} />
          ) : (
            <a className="text-sm font-semibold text-panel-accent underline" href="/signin-with-chatgpt?return_to=%2Fgeorreferenciamento%2Fvistorias">Acesso gerencial</a>
          ))}
        </div>

        <section aria-label="Opções de consulta" className="mb-4 rounded-2xl border border-slate-200 bg-card p-3 shadow-sm sm:p-4">
          {searching ? (
            <Tabs.Root value={searchMode} onValueChange={value => {
              setSearchMode(value); setSelectedId(null); setCityFilter("all"); setDateFrom(""); setDateTo("");
            }}>
              <Tabs.List aria-label="Modo de consulta" className="mb-3 flex gap-2">
                <Tabs.Trigger value="busca" className={tabClass}><Search className="size-4" />Busca livre</Tabs.Trigger>
                <Tabs.Trigger value="filtros" className={tabClass}><SlidersHorizontal className="size-4" />Filtros</Tabs.Trigger>
              </Tabs.List>
            </Tabs.Root>
          ) : (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div role="group" aria-label="Visualização" className="flex gap-2">
                <button type="button" aria-pressed={!showMap} className={tabClass} onClick={() => { setLayout("lista"); setSelectedId(null); }}><List className="size-4" />Ver lista</button>
                <button type="button" aria-pressed={showMap} className={tabClass} onClick={() => { setLayout("mapa"); }}><MapPinned className="size-4" />Ver no mapa</button>
              </div>
              {view === "vistorias" && <span className="text-sm text-slate-600">Raio antirrepetição: 75 m</span>}
            </div>
          )}
          {(!searching || searchMode === "busca") && (
            <label className="relative block">
              <span className="sr-only">Buscar por local, endereço, bairro, cidade, REDS ou PAF</span>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input value={query} onChange={event => { setQuery(event.target.value); setSelectedId(null); }} placeholder="Local, endereço, bairro, cidade, REDS ou PAF" className="h-11 w-full bg-slate-50 pl-9" />
            </label>
          )}
          {(!searching || filterMode) && <div className="mt-3 grid min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2 xl:grid-cols-4">
            <label className="text-sm font-semibold text-slate-700">Município<select value={cityFilter} onChange={event => { setCityFilter(event.target.value); setSelectedId(null); }} className={inputClass}>
              <option value="all">Todas as cidades</option>
              {cityOptions.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select></label>
            {!status && <label className="text-sm font-semibold text-slate-700">Situação<select value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setSelectedId(null); }} className={inputClass}>
              <option value="Todas">Todas as situações</option><option value="Autuada">Autuadas</option><option value="Liberada">Liberadas</option>
            </select></label>}
            {filterMode && <>
              <label className="text-sm font-semibold text-slate-700">Bairro<Input value={districtFilter} onChange={e => { setDistrictFilter(e.target.value); setSelectedId(null); }} className={inputClass} /></label>
              <label className="text-sm font-semibold text-slate-700">Endereço<Input value={addressFilter} onChange={e => { setAddressFilter(e.target.value); setSelectedId(null); }} className={inputClass} /></label>
            </>}
            <label className="min-w-0 text-sm font-semibold text-slate-700">Data inicial<Input type="date" value={dateFrom} max={dateTo || undefined} onChange={e => { setDateFrom(e.target.value); setSelectedId(null); }} className={inputClass} /></label>
            <label className="min-w-0 text-sm font-semibold text-slate-700">Data final<Input type="date" value={dateTo} min={dateFrom || undefined} onChange={e => { setDateTo(e.target.value); setSelectedId(null); }} className={inputClass} /></label>
          </div>}
          {filterMode && !needsSearch && <Button variant="outline" size="sm" className="mt-3" onClick={() => {
            setDistrictFilter(""); setAddressFilter(""); setCityFilter("all"); setStatusFilter("Todas"); setDateFrom(""); setDateTo(""); setSelectedId(null);
          }}>Limpar filtros</Button>}
          {invalidPeriod && <p role="alert" className="mt-2 text-sm text-red-700">A data final deve ser igual ou posterior à inicial.</p>}
        </section>

        {loading || loadError || needsSearch || !filtered.length ? (
          <div role="status" className="rounded-2xl border border-slate-200 bg-card p-6 text-center text-sm text-slate-600">
            <p>{loading ? "Carregando vistorias…" : loadError || (needsSearch ? (filterMode ? "Selecione pelo menos um filtro." : "Digite ao menos 2 caracteres para buscar no painel.") : "Nenhuma vistoria encontrada na base do painel para esta consulta.")}</p>
            {loadError && <Button variant="outline" className="mt-3" onClick={loadInspections}>Tentar novamente</Button>}
          </div>
        ) : (
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.72fr)] lg:items-start">
            {showMap ? (
              <section ref={mapRegion} tabIndex={-1} aria-label="Visualização no mapa" className="min-w-0 scroll-mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-sm">
                <div className="flex flex-wrap items-center gap-2 p-3">
                  {status && <Button size="sm" variant="outline" aria-pressed={density} onClick={() => setDensity(!density)}>{density ? "Mostrar pontos" : "Mostrar mapa de calor"}</Button>}
                  <Button size="sm" variant="outline" aria-pressed={showTerritories} onClick={() => setShowTerritories(!showTerritories)}>{showTerritories ? "Ocultar áreas das cidades" : "Mostrar áreas das cidades"}</Button>
                  {showTerritories && <>
                    <select aria-label="Área territorial da fração" value={territoryUnit} onChange={e => setTerritoryUnit(e.target.value)} className="min-h-10 max-w-full rounded-lg border border-slate-200 px-3 text-sm"><option value="all">Todas as frações</option>{territorialUnits.map(unit => <option key={unit.id} value={unit.id}>{unit.name} ({unit.count})</option>)}</select>
                    <Button size="sm" variant="outline" onClick={() => setTerritoryView(value => value + 1)}>Enquadrar área</Button>
                  </>}
                </div>
                <div className="relative bg-slate-100">
                  {hasMapped || showTerritories ? <Suspense fallback={<p className="p-5 text-sm" role="status">Carregando mapa…</p>}><MapPanel view={density && status ? (status === "Autuada" ? "cited" : "liberated") : "coverage"} inspections={filtered} selectedId={selected?.id ?? null} onSelect={selectFromMap} showTerritories={showTerritories} territoryUnit={territoryUnit} territoryView={territoryView} /></Suspense> : <p className="p-5 text-sm text-slate-700">Nenhuma vistoria desta consulta possui coordenadas.</p>}
                </div>
                {filtered.some(item => item.latitude === null || item.longitude === null) && <p className="p-3 text-sm text-slate-600">Vistorias sem coordenadas podem ser consultadas na lista.</p>}
              </section>
            ) : (
              <InspectionResults key={JSON.stringify([query, cityFilter, addressFilter, districtFilter, statusFilter, dateFrom, dateTo, searchMode])} inspections={filtered} groups={status ? groups : undefined} groupedByCity={!searching} selected={selected} onSelect={setSelectedId} onShowMap={searching ? undefined : showInspectionOnMap} />
            )}
            <div ref={detailRegion} className={`min-w-0 scroll-mt-4 lg:sticky lg:top-4 ${showMap ? "" : "hidden lg:block"}`}>
              {selected ? <InspectionDetail inspection={selected} group={selectedGroup} onSelect={setSelectedId} onShowMap={searching || showMap ? undefined : showInspectionOnMap} onClose={() => setSelectedId(null)} /> : <p className="rounded-2xl border border-dashed border-slate-300 bg-card p-6 text-sm text-slate-600">{showMap ? "Selecione um ponto no mapa para ver a vistoria." : "Selecione um resultado para ver os detalhes da vistoria."}</p>}
            </div>
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setDuplicates([]); }}>
        <DialogContent className="max-h-[92vh] overflow-y-auto border-slate-200 sm:max-w-2xl">
          <DialogHeader><DialogTitle className="flex items-center gap-2 text-foreground"><span className="grid size-9 place-items-center rounded-lg bg-panel-tint"><Plus className="size-5 text-panel-accent" /></span>Registrar vistoria</DialogTitle><DialogDescription>Localize o endereço para que o sistema confira vistorias anteriores no mesmo ponto.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-1">
            <Field label="Nome do local *" icon={Building2}><Input value={draft.placeName} onChange={(event) => updateDraft("placeName", event.target.value)} placeholder="Ex.: Restaurante Central" /></Field>
            <div className="grid gap-4 sm:grid-cols-[1fr_180px]"><Field label="Endereço *" icon={MapPinned}><Input value={draft.address} onChange={(event) => updateDraft("address", event.target.value)} placeholder="Logradouro, número e complemento" /></Field><Field label="Bairro"><Input value={draft.district} onChange={(event) => updateDraft("district", event.target.value)} placeholder="Bairro" /></Field></div>
            <div className="grid gap-4 sm:grid-cols-[1fr_180px]"><Field label="Município *"><Input value={draft.city} onBlur={() => updateDraft("city", formatCityName(draft.city))} onChange={(event) => updateDraft("city", event.target.value)} /></Field><Field label="Data da vistoria *" icon={CalendarDays}><Input type="date" value={draft.inspectedAt} onChange={(event) => updateDraft("inspectedAt", event.target.value)} /></Field></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tipo de vistoria *">
                <Select value={draft.inspectionType} onValueChange={(value) => updateDraft("inspectionType", value)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Fiscalização">Fiscalização</SelectItem><SelectItem value="Acessória">Acessória</SelectItem><SelectItem value="Evento Temporário">Evento Temporário</SelectItem></SelectContent></Select>
              </Field>
              <Field label="Situação da edificação *">
                <Select value={draft.status} onValueChange={(value) => updateDraft("status", value)}><SelectTrigger className="w-full"><SelectValue placeholder="Selecione a situação" /></SelectTrigger><SelectContent><SelectItem value="Liberada"><span className="size-2.5 rounded-full bg-[#17834d]" />Liberada</SelectItem><SelectItem value="Autuada"><span className="size-2.5 rounded-full bg-[#c63838]" />Autuada</SelectItem></SelectContent></Select>
              </Field>
            </div>
            <div className="rounded-xl border border-panel-line bg-panel-tint p-3.5"><div className="flex flex-col gap-2 sm:flex-row"><Button type="button" variant="outline" onClick={locateAddress} disabled={locating} className="border-panel-line bg-card text-panel-accent">{locating ? <RefreshCw className="animate-spin" /> : <Search />}Buscar endereço no mapa</Button><Button type="button" variant="ghost" onClick={useCurrentLocation} disabled={locating} className="text-panel-accent"><LocateFixed /> Usar localização atual</Button></div><div className="mt-3 grid grid-cols-2 gap-3"><Input value={draft.latitude} onChange={(event) => updateDraft("latitude", event.target.value)} inputMode="decimal" placeholder="Latitude" className="bg-card font-mono text-xs" /><Input value={draft.longitude} onChange={(event) => updateDraft("longitude", event.target.value)} inputMode="decimal" placeholder="Longitude" className="bg-card font-mono text-xs" /></div>{draft.latitude && draft.longitude ? <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-800"><CheckCircle2 className="size-3.5" /> Coordenadas confirmadas</p> : <p className="mt-2 text-xs text-slate-500">As coordenadas são obrigatórias. Se a busca falhar, elas podem ser informadas manualmente.</p>}</div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Equipe / militar" icon={Users}><Input value={draft.team} onChange={(event) => updateDraft("team", event.target.value)} placeholder="Responsável ou composição" /></Field><Field label="REDS / PAF" icon={FileText}><Input value={draft.referenceNumber} onChange={(event) => updateDraft("referenceNumber", event.target.value)} placeholder="Número de referência" /></Field></div>
            <Field label="Observações"><Textarea value={draft.notes} onChange={(event) => updateDraft("notes", event.target.value)} placeholder="Informações relevantes da fiscalização" className="min-h-20" /></Field>
            {duplicates.length ? <div className="rounded-xl border border-amber-300 bg-amber-50 p-4"><div className="flex gap-3"><AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700" /><div className="min-w-0 flex-1"><p className="font-bold text-amber-950">Possível vistoria repetida</p><p className="mt-1 text-sm text-amber-900/80">Há {duplicates.length} registro(s) no mesmo endereço ou em um raio de 75 metros.</p><div className="my-3 space-y-2">{duplicates.map((item) => <div key={item.id} className="rounded-lg border border-amber-200 bg-card/75 p-2.5 text-sm"><span className="font-semibold">{item.placeName}</span><span className="text-slate-600"> · {formatDate(item.inspectedAt)}</span>{typeof item.distance === "number" ? <span className="text-slate-600"> · {item.distance} m</span> : null}</div>)}</div><Label htmlFor="duplicate-reason" className="text-amber-950">Justificativa para repetir a vistoria</Label><Textarea id="duplicate-reason" value={draft.duplicateReason} onChange={(event) => updateDraft("duplicateReason", event.target.value)} placeholder="Ex.: retorno programado para verificar regularização" className="mt-1.5 bg-card" /></div></div></div> : null}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancelar</Button><Button onClick={() => saveInspection(duplicates.length > 0)} disabled={saving} className="bg-panel-brand text-white hover:bg-panel-brand-hover">{saving ? <RefreshCw className="animate-spin" /> : <ShieldCheck />}{duplicates.length ? "Registrar com justificativa" : "Verificar e registrar"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Toaster richColors position="top-right" />
      <SiteFooter />
    </main>
  );
}

const tabClass = "flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 aria-pressed:border-orange-200 aria-pressed:bg-orange-50 aria-pressed:text-panel-accent data-[state=active]:border-orange-200 data-[state=active]:bg-orange-50 data-[state=active]:text-panel-accent";
const inputClass = "mt-1 h-11 w-full min-w-0 max-w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-base";

function Field({ label, icon: Icon, children }: { label: string; icon?: typeof Crosshair; children: React.ReactNode }) {
  return <div><Label className="mb-1.5 flex items-center gap-1.5 text-slate-700">{Icon ? <Icon className="size-3.5 text-slate-400" /> : null}{label}</Label>{children}</div>;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}
