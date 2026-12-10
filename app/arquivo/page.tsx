"use client";

function documentPreviewUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "drive.google.com") return url;
    const id = parsed.pathname.match(/^\/file\/d\/([^/]+)/)?.[1] || (parsed.pathname === "/open" ? parsed.searchParams.get("id") : null);
    if (!id) return url;
    parsed.pathname = `/file/d/${id}/preview`;
    parsed.searchParams.delete("usp");
    return parsed.toString();
  } catch {
    return url;
  }
}

import { useEffect, useMemo, useState } from "react";
import { Building2, ChevronDown, FileText, FolderOpen, KeyRound, MapPin, Search, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { projectStyle } from "@/lib/archive-project-style";
import type { ArchiveRegion } from "@/lib/archive-options";

type ArchiveDocument = { id: string; name: string; category: string; format: string; updatedAt: string; url: string };
type ArchiveProcess = {
  id: string; processNumber: string; migratedNumber: string; projectType: string; status: string; municipality: string; address: string;
  owner: string; ownerPhone: string; responsible: string; responsiblePhone: string; rtName: string; creaNumber: string; riskLevel: string; existingArea: string; areaToBuild: string; totalArea: string;
  height: string; floors: string; subsoil: string; occupation: string; fireLoad: string; structure: string; roofSupport: string;
  presentation: string; protocol: string; protocolDate: string; regions?: ArchiveRegion[]; measures: string[]; specialRisks: string[]; physicalLocation: string;
  archiveStatus: string; transcriptionCheck: string; form2: string; notes: string; documents: ArchiveDocument[];
};

function DataField({ label, value }: { label: string; value?: string }) {
  return <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt><dd className="mt-1 break-words text-sm font-medium leading-5 text-slate-800">{value || "—"}</dd></div>;
}
const emptyFilters = {
  projectType: "",
  municipality: "",
  address: "",
  archiveStatus: "",
  status: "",
  riskLevel: "",
};

const pageSize = 100;
const missingValue = "__missing__";
const filterControlClass = "mt-1 h-11 w-full rounded-lg border border-slate-200 bg-card px-3 text-base lg:text-sm text-slate-800 outline-none focus:border-[#ef7d22] focus:ring-2 focus:ring-[#ef7d22]/20";

function normalize(value?: string) {
  return (value || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLocaleLowerCase("pt-BR");
}

function FilterSelect({ label, value, options, missingLabel, onChange }: {
  label: string; value: string; options: string[]; missingLabel?: string; onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <select className={filterControlClass} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Todos</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
        {missingLabel ? <option value={missingValue}>{missingLabel}</option> : null}
      </select>
    </label>
  );
}

function riskColor(value: string) {
  if (value === "Nível I") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (value === "Nível II") return "border-amber-200 bg-amber-50 text-amber-800";
  if (value === "Nível III") return "border-rose-200 bg-rose-50 text-rose-800";
  return "border-slate-200 bg-slate-100 text-slate-600";
}
function Section({ number, title, icon: Icon, children }: { number: string; title: string; icon: typeof Building2; children: React.ReactNode }) {
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-sm"><div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5"><span className="grid size-8 place-items-center rounded-lg bg-panel-tint text-panel-accent"><Icon className="size-4" /></span><span className="text-xs font-extrabold text-panel-accent">{number}</span><h3 className="font-bold text-foreground">{title}</h3></div><div className="p-4 sm:p-5">{children}</div></section>;
}

export default function ArquivoPage() {
  const [records, setRecords] = useState<ArchiveProcess[]>([]);
  const [wideLayout, setWideLayout] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 64rem)");
    const syncLayout = () => setWideLayout(media.matches);
    syncLayout();
    media.addEventListener("change", syncLayout);
    return () => media.removeEventListener("change", syncLayout);
  }, []);

  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("busca");
  const [filters, setFilters] = useState(emptyFilters);
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [selectedId, setSelectedId] = useState("");
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [managerLoginOpen, setManagerLoginOpen] = useState(false);
  const [managerLogin, setManagerLogin] = useState("");
  const [managerPassword, setManagerPassword] = useState("");
  const [managerLoginError, setManagerLoginError] = useState("");
  const [managerLoginBusy, setManagerLoginBusy] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/archive-processes.json"), fetch("/api/archive-records", { cache: "no-store" })]).then(async ([baseResponse, updatesResponse]) => {
      if (!baseResponse.ok) throw new Error("Falha ao carregar base");
      const base = await baseResponse.json() as ArchiveProcess[];
      const updates = updatesResponse.ok ? await updatesResponse.json() as { records?: ArchiveProcess[] } : { records: [] };
      const byId = new Map(base.map((record) => [record.id, record]));
      for (const record of updates.records || []) byId.set(record.id, record);
      setRecords([...byId.values()]);
    }).catch(() => setLoadError(true)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.get("gerencia") === "1") {
      setManagerLoginOpen(true);
      currentUrl.searchParams.delete("gerencia");
      window.history.replaceState({}, "", `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`);
    }
  }, []);

  const filterOptions = useMemo(() => {
    const distinct = (field: "projectType" | "municipality" | "archiveStatus" | "status" | "riskLevel") =>
      [...new Set(records.map((record) => record[field]?.trim()).filter(Boolean))].sort((left, right) => left.localeCompare(right, "pt-BR"));
    return {
      projectType: distinct("projectType"),
      municipality: distinct("municipality"),
      archiveStatus: distinct("archiveStatus"),
      status: distinct("status"),
      riskLevel: distinct("riskLevel"),
    };
  }, [records]);

  const matches = useMemo(() => {
    if (tab === "busca") {
      const value = normalize(query);
      if (value.length < 2) return [];
      return records.filter((record) =>
        [record.id, record.processNumber, record.migratedNumber, record.address, record.owner, record.responsible, record.rtName, record.creaNumber, record.municipality, record.projectType]
          .some((field) => normalize(field).includes(value)));
    }

    const address = normalize(filters.address);
    const categories = ["projectType", "municipality", "archiveStatus", "status", "riskLevel"] as const;
    return records.filter((record) =>
      categories.every((field) => {
        const selected = filters[field];
        const value = record[field]?.trim() || "";
        return !selected || (selected === missingValue ? !value : value === selected);
      }) && (!address || normalize(record.address).includes(address)));
  }, [filters, query, records, tab]);

  function resetResults() {
    setSelectedId("");
    setExpandedDoc(null);
    setVisibleCount(pageSize);
  }

  function changeFilter(field: keyof typeof emptyFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
    resetResults();
  }

  const process = records.find((record) => record.id === selectedId) || null;
  const formDocument: ArchiveDocument[] = process?.form2 ? [{ id: `${process.id}-f2`, name: "Formulário F.2 digitalizado", category: "Formulário da edificação", format: "Arquivo vinculado", updatedAt: "", url: process.form2 }] : [];
  const documents = [...(process?.documents || []), ...formDocument];

  async function enterManagement(event: React.FormEvent) {
    event.preventDefault(); setManagerLoginBusy(true); setManagerLoginError("");
    try {
      const response = await fetch("/api/archive-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: managerLogin, password: managerPassword }) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Não foi possível validar a credencial.");
      setManagerPassword(""); setManagerLoginOpen(false); window.location.assign("/arquivo/gerencia");
    } catch (reason) { setManagerLoginError(reason instanceof Error ? reason.message : "Falha ao validar a credencial."); }
    finally { setManagerLoginBusy(false); }
  }

  const details = process ? <article id="archive-process-details" className="[overflow-wrap:anywhere] min-w-0 space-y-4">
          <header className="overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-sm"><div className="border-b-[5px] border-slate-300 bg-panel-brand px-5 py-5 text-white sm:px-6"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><div className="text-xs font-bold uppercase tracking-[.12em] text-white/80">Identidade do processo físico · {process.id}</div><h2 className="mt-1 text-2xl font-extrabold tracking-tight">{process.processNumber || "Processo sem número"}</h2><span className={`mt-2 inline-flex rounded-md border px-2.5 py-1 text-xs font-bold ${projectStyle(process.projectType || "").tag}`}>{process.projectType || "Tipo não informado"}</span></div><span className="w-fit rounded-md bg-white/20 px-3 py-1.5 text-xs font-bold">{process.archiveStatus || "Situação não informada"}</span></div></div><dl className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4"><DataField label="Nº no INFOSCIP" value={process.migratedNumber} /><DataField label="Tipo de projeto" value={process.projectType} /><DataField label="Município / UF" value={process.municipality} /><DataField label="Situação da migração" value={process.status} /></dl></header>
          <Section number="01" title="Identificação da edificação" icon={Building2}><dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3"><DataField label="Endereço" value={process.address} /><DataField label="Proprietário" value={process.owner} /><DataField label="Telefone do proprietário" value={process.ownerPhone} /><DataField label="Responsável pelo uso" value={process.responsible} /><DataField label="Telefone do responsável" value={process.responsiblePhone} /><DataField label="RT" value={process.rtName} /><DataField label="Nº CREA" value={process.creaNumber} /></dl></Section>
          <Section number="02" title="Características da edificação" icon={Building2}><div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"><div><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Classificação de risco</div><p className="mt-1 text-xs text-slate-500">Nível registrado para o processo</p></div><span className={`rounded-md border px-3 py-1.5 text-sm font-bold ${riskColor(process.riskLevel || "")}`}>{process.riskLevel || "Não classificado"}</span></div><dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4"><DataField label="Área existente" value={process.existingArea} /><DataField label="Área a construir" value={process.areaToBuild} /><DataField label="Área total" value={process.totalArea} /><DataField label="Altura" value={process.height} /><DataField label="Nº de pavimentos" value={process.floors} /><DataField label="Ocupação do subsolo" value={process.subsoil} /><DataField label="Carga de incêndio" value={process.fireLoad} /><DataField label="Ocupação e descrição" value={process.occupation} /><DataField label="Estrutura portante" value={process.structure} /><DataField label="Sustentação da cobertura" value={process.roofSupport} /></dl></Section>
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><h3 className="font-bold">Regiões</h3>{(process.regions || []).length ? <div className="mt-3 space-y-3">{(process.regions || []).map((r,i) => <div key={i} className="rounded-lg border border-slate-100 p-3"><h4 className="mb-2 font-semibold">Região {i+1}</h4><dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><DataField label="Ocupação / uso" value={r.occupation}/><DataField label="Divisão" value={r.division}/><DataField label="Área construída (m²)" value={r.builtArea}/><DataField label="Área a construir (m²)" value={r.areaToBuild}/><DataField label="Área evento (m²)" value={r.eventArea}/><DataField label="Área utilizável (m²)" value={r.usableArea}/><DataField label="Área total (m²)" value={r.totalArea}/><DataField label="Liberada pelo CBMMG" value={r.released}/><DataField label="Área não liberada (m²)" value={r.unreleasedArea}/></dl></div>)}</div> : <p className="mt-2 text-sm text-slate-500">Não informado</p>}</section>
          <Section number="03" title="Projeto e segurança contra incêndio" icon={ShieldCheck}><div className="grid gap-5 lg:grid-cols-2"><dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2"><DataField label="Forma de apresentação" value={process.presentation} /><DataField label="Protocolo CBMMG" value={process.protocol} /><DataField label="Data do protocolo" value={process.protocolDate} /></dl><div className="grid gap-4 sm:grid-cols-2"><div><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Medidas de segurança</div><div className="mt-2 flex flex-wrap gap-1.5">{process.measures.length ? process.measures.map((measure, i) => <span key={`${i}-${measure}`} className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600">{measure}</span>) : <span className="text-sm text-slate-500">—</span>}</div></div><div><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Riscos especiais</div><div className="mt-2 flex flex-wrap gap-1.5">{process.specialRisks.length ? process.specialRisks.map((risk, i) => <span key={`${i}-${risk}`} className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600">{risk}</span>) : <span className="text-sm text-slate-500">—</span>}</div></div></div></div></Section>
          <Section number="04" title="Localização do arquivo físico" icon={FolderOpen}><dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2"><DataField label="Localização do arquivo físico" value={process.physicalLocation} /><DataField label="Situação do arquivo" value={process.archiveStatus} /><DataField label="Conferência da transcrição" value={process.transcriptionCheck} /></dl>{process.notes ? <div className="mt-4 border-t border-slate-100 pt-4"><DataField label="Observações da base" value={process.notes} /></div> : null}</Section>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-sm"><div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5"><span className="grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-800"><FileText className="size-4" /></span><div><h3 className="font-bold text-foreground">Arquivos vinculados</h3><p className="text-xs text-slate-500">Clique em um item para expandir a visualização.</p></div><span className="ml-auto rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">{documents.length}</span></div><div className="divide-y divide-slate-100">{documents.length ? documents.map((doc) => { const isOpen = expandedDoc === doc.id; return <div key={doc.id}><button onClick={() => setExpandedDoc(isOpen ? null : doc.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 sm:px-5"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-800"><FileText className="size-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{doc.name}</span><span className="mt-0.5 block text-xs text-slate-500">{doc.category} · {doc.format}</span></span><ChevronDown className={`size-4 shrink-0 text-slate-400 transition ${isOpen ? "rotate-180" : ""}`} /></button>{isOpen ? <div className="border-t border-slate-100 bg-slate-50 p-3 sm:p-4"><a href={doc.url} target="_blank" rel="noreferrer" className="mb-2 inline-flex text-xs font-semibold text-panel-accent hover:underline">Abrir arquivo em nova aba</a><iframe title={`Pré-visualização: ${doc.name}`} src={documentPreviewUrl(doc.url)} className="h-[min(72vh,760px)] min-h-[380px] w-full rounded-lg border border-slate-200 bg-card" /></div> : null}</div>; }) : <div className="p-8 text-center text-sm text-slate-500">Nenhum arquivo vinculado a este processo.</div>}</div></section>
        </article> : null;

  return <main className="flex min-h-screen flex-col bg-background text-foreground">
    <SiteHeader title="Identidade do processo · Arquivo físico" />
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Localize a identidade de um processo</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Consulte os dados transcritos, a situação do arquivo físico e os documentos vinculados ao processo.</p></div>
        <div className="flex flex-wrap items-center gap-3"><div className="rounded-xl bg-slate-50 px-4 py-3 text-sm"><span className="block text-xs text-slate-500">Registros importados</span><strong className="text-xl">{loading ? "…" : records.length.toLocaleString("pt-BR")}</strong></div><button type="button" onClick={() => { setManagerLoginError(""); setManagerLoginOpen(true); }} className="inline-flex items-center gap-2 rounded-xl bg-panel-brand px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-panel-brand-hover"><SlidersHorizontal className="size-4" />Gerência</button></div>
      </section>

      <Tabs value={tab} onValueChange={(value) => { setTab(value); resetResults(); }} className="gap-4">
        <TabsList aria-label="Modo de consulta" className="w-full flex-wrap justify-start gap-1 rounded-xl border border-slate-200 bg-card p-1 shadow-sm group-data-[orientation=horizontal]/tabs:h-auto">
          <TabsTrigger value="busca" className="h-auto min-h-10 flex-none gap-2 rounded-lg px-3 py-2 font-semibold sm:px-4 data-[state=active]:bg-panel-tint data-[state=active]:text-panel-accent">
            <Search aria-hidden="true" /> Busca
          </TabsTrigger>
          <TabsTrigger value="filtros" className="h-auto min-h-10 flex-none gap-2 rounded-lg px-3 py-2 font-semibold sm:px-4 data-[state=active]:bg-panel-tint data-[state=active]:text-panel-accent">
            <SlidersHorizontal aria-hidden="true" /> Filtros
          </TabsTrigger>
        </TabsList>

        <TabsContent value="filtros" className="rounded-2xl border border-slate-200 bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold">Filtrar o acervo</h3>
            <button type="button" onClick={() => { setFilters(emptyFilters); resetResults(); }} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Limpar filtros
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FilterSelect label="Tipo de projeto" value={filters.projectType} options={filterOptions.projectType} missingLabel="Tipo não informado" onChange={(value) => changeFilter("projectType", value)} />
            <FilterSelect label="Município" value={filters.municipality} options={filterOptions.municipality} missingLabel="Município não informado" onChange={(value) => changeFilter("municipality", value)} />
            <label className="block text-sm font-semibold text-slate-700">
              Bairro ou trecho do endereço
              <input value={filters.address} onChange={(event) => changeFilter("address", event.target.value)} placeholder="Ex.: Centro, Vila Bretas" className={filterControlClass} />
            </label>
            <FilterSelect label="Situação do arquivo físico" value={filters.archiveStatus} options={filterOptions.archiveStatus} missingLabel="Situação não informada" onChange={(value) => changeFilter("archiveStatus", value)} />
            <FilterSelect label="Situação da migração" value={filters.status} options={filterOptions.status} missingLabel="Situação não informada" onChange={(value) => changeFilter("status", value)} />
            <FilterSelect label="Classificação de risco" value={filters.riskLevel} options={filterOptions.riskLevel} missingLabel="Não classificado" onChange={(value) => changeFilter("riskLevel", value)} />
          </div>
        </TabsContent>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-[330px_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-card p-4 shadow-sm">
            <TabsContent value="busca"><label className="relative block"><span className="sr-only">Pesquisar processo</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => { setQuery(event.target.value); resetResults(); }} placeholder="Nº físico, nº INFOSCIP, endereço..." className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-base lg:text-sm outline-none focus:border-[#ef7d22] focus:ring-2 focus:ring-[#ef7d22]/20" /></label></TabsContent>
            <div className="mt-4 flex items-center justify-between"><h3 className="text-sm font-bold">Processos encontrados</h3><span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">{matches.length.toLocaleString("pt-BR")}</span></div>
            {loading ? <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Carregando base de processos…</p> : loadError ? <p className="mt-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">Não foi possível carregar a base. Atualize a página.</p> : tab === "busca" && normalize(query).length < 2 ? <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Digite ao menos 2 caracteres para pesquisar.</p> : matches.length ? <div className="mt-3 space-y-2 lg:max-h-[65vh] lg:overflow-y-auto">{matches.slice(0, visibleCount).map((item) => <div key={item.id}>
              <button type="button" aria-expanded={selectedId === item.id} aria-controls={selectedId === item.id ? "archive-process-details" : undefined}
                onClick={(event) => {
                  const button = event.currentTarget;
                  const opening = selectedId !== item.id;
                  setSelectedId(opening || wideLayout ? item.id : "");
                  setExpandedDoc(null);
                  if (opening && !wideLayout) requestAnimationFrame(() => button.scrollIntoView({ block: "nearest" }));
                }} className={`w-full rounded-xl border p-3 text-left transition ${projectStyle(item.projectType || "").row} ${selectedId === item.id ? "border-[#ef7d22] ring-1 ring-inset ring-[#ef7d22]" : "border-slate-200 hover:border-[#ef7d22]/50"}`}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate text-sm font-bold">{item.processNumber || "Processo sem número"}</div><div className="mt-1 truncate text-xs text-slate-500">{item.address || item.owner || item.id}</div></div><span className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-bold ${projectStyle(item.projectType || "").tag}`}>{item.projectType || "—"}</span></div><div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><MapPin className="size-3.5 text-panel-accent" />{item.municipality || "Município não informado"}
                <span className="ml-auto inline-flex items-center gap-1 text-panel-accent lg:hidden">
                  {selectedId === item.id ? "Minimizar" : "Expandir"}
                  <ChevronDown aria-hidden="true" className={`size-4 ${selectedId === item.id ? "rotate-180" : ""}`} />
                </span>
              </div></button>
              {!wideLayout && selectedId === item.id && <div className="mt-2">{details}</div>}
            </div>)}</div> : <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">{tab === "filtros" ? "Nenhum processo corresponde aos filtros." : "Nenhum resultado para esta busca."}</p>}
            {matches.length > visibleCount ? <button type="button" onClick={() => setVisibleCount((count) => count + pageSize)} className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Mostrar mais processos</button> : null}
          </div>
        </aside>

        {wideLayout && (process ? details : <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed border-slate-300 bg-card p-8 text-center"><div><Search className="mx-auto size-8 text-slate-300" /><h3 className="mt-3 font-bold text-slate-700">Selecione um processo</h3><p className="mt-1 text-sm text-slate-500">{tab === "filtros" ? "Escolha um processo nos resultados dos filtros." : "Pesquise pelo número físico, número INFOSCIP, endereço ou responsável."}</p></div></div>)}
      </section>
      </Tabs>
    </div><SiteFooter />
    {managerLoginOpen ? <div className="fixed inset-0 z-[100] grid place-items-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setManagerLoginOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="archive-manager-dialog-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-card p-6 shadow-2xl"><div className="mb-4 flex items-start justify-between gap-3"><div><div className="mb-2 grid size-10 place-items-center rounded-xl bg-panel-tint text-panel-accent"><KeyRound className="size-5" /></div><h2 id="archive-manager-dialog-title" className="text-xl font-bold">Acesso à área gerencial</h2><p className="mt-1 text-sm text-slate-600">Informe a credencial da Companhia para continuar.</p></div><button type="button" aria-label="Fechar janela" onClick={() => setManagerLoginOpen(false)} className="rounded-lg px-2 py-1 text-lg text-slate-500 hover:bg-slate-100">×</button></div><form onSubmit={enterManagement} className="space-y-4"><label className="block text-xs font-semibold text-slate-600">Login<input autoFocus autoComplete="username" value={managerLogin} onChange={(event) => setManagerLogin(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#ef7d22] focus:ring-2 focus:ring-[#ef7d22]/20" /></label><label className="block text-xs font-semibold text-slate-600">Senha<input type="password" autoComplete="current-password" value={managerPassword} onChange={(event) => setManagerPassword(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#ef7d22] focus:ring-2 focus:ring-[#ef7d22]/20" /></label>{managerLoginError ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{managerLoginError}</p> : null}<button disabled={managerLoginBusy} className="w-full rounded-lg bg-panel-brand px-4 py-3 text-sm font-bold text-white transition hover:bg-panel-brand-hover disabled:opacity-60">{managerLoginBusy ? "Validando…" : "Entrar na área gerencial"}</button></form></section></div> : null}
  </main>;
}
