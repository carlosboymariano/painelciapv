"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, BarChart3, Check, FilePlus2, KeyRound, LogOut, Plus, Search, SlidersHorizontal } from "lucide-react";
import { archiveMeasures, archiveRisks, emptyRegion, type ArchiveRegion } from "@/lib/archive-options";
import { projectStyle } from "@/lib/archive-project-style";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Doc = { id: string; name: string; category: string; format: string; updatedAt: string; url: string };
type RecordItem = {
  id: string; processNumber: string; migratedNumber: string; projectType: string; status: string; riskLevel: string; municipality: string; address: string;
  owner: string; ownerPhone: string; responsible: string; responsiblePhone: string; rtName: string; creaNumber: string; existingArea: string; areaToBuild: string; totalArea: string;
  height: string; floors: string; subsoil: string; occupation: string; fireLoad: string; structure: string; roofSupport: string; presentation: string; protocol: string;
  protocolDate: string; regions: ArchiveRegion[]; measures: string[]; specialRisks: string[]; physicalLocation: string; archiveStatus: string; transcriptionCheck: string; form2: string; notes: string; documents: Doc[];
};
type Tab = "visao" | "buscar" | "lancar";
const emptyRecord: RecordItem = { id: "", processNumber: "", migratedNumber: "", projectType: "", status: "Em conferência", riskLevel: "", municipality: "", address: "", owner: "", ownerPhone: "", responsible: "", responsiblePhone: "", rtName: "", creaNumber: "", existingArea: "", areaToBuild: "", totalArea: "", height: "", floors: "", subsoil: "", occupation: "", fireLoad: "", structure: "", roofSupport: "", presentation: "", protocol: "", protocolDate: "", regions: [], measures: [], specialRisks: [], physicalLocation: "", archiveStatus: "", transcriptionCheck: "Pendente", form2: "", notes: "", documents: [] };
const inputClass = "mt-1 h-10 w-full rounded-lg border border-slate-200 bg-card px-3 text-sm outline-none focus:border-[#ef7d22] focus:ring-2 focus:ring-[#ef7d22]/20";
const selectClass = inputClass;
const resultRowClass = "flex w-full flex-col justify-between gap-2 px-3 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-700 sm:flex-row sm:items-center";
const actionClass = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-card px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";

const sortOptions = [
  { value: "number", label: "Número do processo" },
  { value: "year", label: "Ano do processo" },
  { value: "municipality", label: "Município" },
  { value: "type", label: "Tipo de projeto" },
] as const;

type SortOrder = {
  field: (typeof sortOptions)[number]["value"];
  direction: "asc" | "desc";
};

const archiveCollator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

function sortRecords(records: RecordItem[], order: SortOrder) {
  function sortValue(record: RecordItem) {
    switch (order.field) {
      case "year":
        return record.processNumber.match(/\/\s*(\d{4})\s*$/)?.[1] ?? "";
      case "municipality":
        return record.municipality.trim();
      case "type":
        return record.projectType.trim();
      default:
        return record.processNumber.trim();
    }
  }

  return records
    .map((record) => ({ record, value: sortValue(record) }))
    .sort((left, right) => {
      if (Boolean(left.value) !== Boolean(right.value)) return left.value ? -1 : 1;
      const comparison = archiveCollator.compare(left.value, right.value)
        || archiveCollator.compare(left.record.processNumber, right.record.processNumber)
        || archiveCollator.compare(left.record.id, right.record.id);
      return order.direction === "desc" ? -comparison : comparison;
    })
    .map(({ record }) => record);
}

function SortBar({ order, onChange }: { order: SortOrder; onChange: (order: SortOrder) => void }) {
  const controlClass = "min-h-10 w-full rounded-lg border border-slate-200 bg-card px-3 text-sm font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-[#a84d0c] sm:w-auto";
  return (
    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
      <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700 sm:flex-row sm:items-center sm:gap-2">
        Ordenar por
        <select className={controlClass} value={order.field} onChange={(event) => {
          const option = sortOptions.find(({ value }) => value === event.target.value);
          if (option) onChange({ ...order, field: option.value });
        }}>
          {sortOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700 sm:flex-row sm:items-center sm:gap-2">
        Ordem
        <select className={controlClass} value={order.direction} onChange={(event) => onChange({ ...order, direction: event.target.value === "desc" ? "desc" : "asc" })}>
          <option value="asc">Crescente</option>
          <option value="desc">Decrescente</option>
        </select>
      </label>
    </div>
  );
}

function riskTag(value: string) {
  if (value === "Nível I") return "bg-emerald-50 text-emerald-800";
  if (value === "Nível II") return "bg-amber-50 text-amber-800";
  if (value === "Nível III") return "bg-rose-50 text-rose-800";
  return "bg-slate-100 text-slate-600";
}
function Field({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={inputClass} /></label>;
}
function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className={selectClass}><option value="">Selecione</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}
function Metric({ label, value, note, tone = "orange" }: { label: string; value: number; note: string; tone?: string }) {
  const tones: Record<string, string> = { orange: "border-orange-200 bg-orange-50 text-orange-800", green: "border-emerald-200 bg-emerald-50 text-emerald-800", violet: "border-violet-200 bg-violet-50 text-violet-800", amber: "border-amber-200 bg-amber-50 text-amber-800", blue: "border-sky-200 bg-sky-50 text-sky-800" };
  return <div className={`rounded-2xl border p-4 ${tones[tone] || tones.orange}`}><div className="text-xs font-semibold opacity-75">{label}</div><div className="mt-2 text-3xl font-extrabold">{value.toLocaleString("pt-BR")}</div><div className="mt-1 text-xs opacity-75">{note}</div></div>;
}

export default function ArchiveManagementPage() {
  const [auth, setAuth] = useState<"checking" | "error" | "ready">("checking");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [tab, setTab] = useState<Tab>("visao");
  const [query, setQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>({ field: "number", direction: "asc" });
  const [filters, setFilters] = useState({ projectType: "", municipality: "", address: "", migrationStatus: "", archiveStatus: "", riskLevel: "", hasDocuments: "" });
  const [draft, setDraft] = useState<RecordItem>(emptyRecord);
  const [docDraft, setDocDraft] = useState({ name: "", category: "", url: "" });
  const [saving, setSaving] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const loadRecords = useCallback(async () => {
    const [baseResponse, updatesResponse] = await Promise.all([fetch("/archive-processes.json", { cache: "no-store" }), fetch("/api/archive-admin", { cache: "no-store" })]);
    if (!updatesResponse.ok) { window.location.replace("/arquivo?gerencia=1"); return; }
    if (!baseResponse.ok) throw new Error("Não foi possível carregar a base importada.");
    const base = await baseResponse.json() as RecordItem[];
    const updates = await updatesResponse.json() as { records?: RecordItem[] };
    const byId = new Map(base.map((record) => [record.id, { ...emptyRecord, ...record }]));
    for (const record of updates.records || []) byId.set(record.id, { ...emptyRecord, ...record });
    setRecords([...byId.values()]);
    setAuth("ready");
  }, []);

  useEffect(() => { loadRecords().catch((reason: unknown) => { setError(reason instanceof Error ? reason.message : "Falha ao carregar."); setAuth("error"); }); }, [loadRecords]);

  const metrics = useMemo(() => ({
    total: records.length,
    migrated: records.filter((r) => r.status === "Migrado").length,
    pet: records.filter((r) => r.projectType.toUpperCase().includes("PET")).length,
    petDiscard: records.filter((r) => r.projectType.toUpperCase().includes("PET") && r.archiveStatus !== "Descartado").length,
    archived: records.filter((r) => r.archiveStatus === "Arquivado").length,
    discarded: records.filter((r) => r.archiveStatus === "Descartado").length,
    withdrawn: records.filter((r) => r.archiveStatus === "Retirado").length,
    missingRisk: records.filter((r) => !r.riskLevel).length,
    notMigrated: records.filter((r) => r.status === "Não migrado").length,
  }), [records]);
  const filterOptions = useMemo(() => ({
    projectTypes: [...new Set(records.map((r) => r.projectType.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    municipalities: [...new Set(records.map((r) => r.municipality.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
  }), [records]);
  const filteredRecords = useMemo(() => sortRecords(records.filter((r) => {
    const contains = (value: string, term: string) => value.toLocaleLowerCase("pt-BR").includes(term.trim().toLocaleLowerCase("pt-BR"));
    return (!filters.projectType || contains(r.projectType, filters.projectType))
      && (!filters.municipality || r.municipality === filters.municipality)
      && (!filters.address || contains(r.address, filters.address))
      && (!filters.migrationStatus || r.status === filters.migrationStatus)
      && (!filters.archiveStatus || r.archiveStatus === filters.archiveStatus)
      && (!filters.riskLevel || r.riskLevel === filters.riskLevel)
      && (!filters.hasDocuments || (filters.hasDocuments === "sim" ? (r.documents || []).length > 0 : (r.documents || []).length === 0));
  }), sortOrder), [filters, records, sortOrder]);
  const results = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    if (term.length < 2) return [];
    return sortRecords(records.filter((r) => [r.id, r.processNumber, r.migratedNumber, r.projectType, r.status, r.owner, r.address, r.municipality, r.rtName, r.creaNumber, r.physicalLocation]
      .some((value) => value?.toLocaleLowerCase("pt-BR").includes(term))), sortOrder);
  }, [query, records, sortOrder]);
  const change = (field: keyof RecordItem, value: string) => setDraft((current) => ({ ...current, [field]: value }));

  async function logout() {
    await fetch("/api/archive-login", { method: "DELETE" });
    window.location.assign("/arquivo");
  }
  function startNew() { setDraft({ ...emptyRecord }); setDocDraft({ name: "", category: "", url: "" }); setTab("lancar"); setNotice(""); }
  function editRecord(record: RecordItem) { setDraft({ ...emptyRecord, ...record }); setDocDraft({ name: "", category: "", url: "" }); setTab("lancar"); setNotice(""); }
  async function saveRecord(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/archive-admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      const payload = await response.json() as { record?: RecordItem; error?: string };
      if (!response.ok || !payload.record) throw new Error(payload.error || "Não foi possível salvar.");
      setRecords((current) => { const byId = new Map(current.map((row) => [row.id, row])); byId.set(payload.record!.id, payload.record!); return [...byId.values()]; });
      setDraft({ ...emptyRecord, ...payload.record }); setNotice(`Registro ${payload.record.id} salvo no banco do painel.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Falha ao salvar o registro."); }
    finally { setSaving(false); }
  }
  function closePasswordDialog() {
    setPasswordOpen(false);
    setPasswordError("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  async function updatePassword(event: React.FormEvent) {
    event.preventDefault();
    if (passwordSaving) return;
    setPasswordError("");
    setNotice("");
    if (newPassword !== confirmPassword) {
      setPasswordError("A confirmação da nova senha não confere.");
      return;
    }

    setPasswordSaving(true);
    try {
      const response = await fetch("/api/archive-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Não foi possível alterar a senha.");
      closePasswordDialog();
      setNotice("Senha gerencial alterada. Use a nova senha nos próximos acessos.");
    } catch (reason) {
      setPasswordError(reason instanceof Error ? reason.message : "Não foi possível alterar a senha.");
    } finally {
      setPasswordSaving(false);
    }
  }
  function addDocument() {
    if (!docDraft.name.trim() || !docDraft.url.trim()) { setError("Informe o nome e o link do documento."); return; }
    if (!/^https:\/\//i.test(docDraft.url.trim())) { setError("Use o link HTTPS do arquivo no Drive."); return; }
    setDraft((current) => ({ ...current, documents: [...current.documents, { id: `${current.id || "novo"}-doc-${current.documents.length + 1}`, name: docDraft.name.trim(), category: docDraft.category.trim() || "Documento", format: "Link do Drive", updatedAt: new Date().toLocaleDateString("pt-BR"), url: docDraft.url.trim() }] }));
    setDocDraft({ name: "", category: "", url: "" }); setError("");
  }

  return <main className="flex min-h-screen flex-col bg-background text-foreground"><SiteHeader title="Gerência do arquivo físico" actions={
    <a href="/arquivo" className="inline-flex rounded-lg bg-card px-3 py-2 text-xs font-bold text-panel-accent shadow-sm hover:bg-orange-50 sm:text-sm">Voltar à consulta</a>
  } />
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {auth !== "ready" ? <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-card p-6 shadow-sm sm:p-8"><div className="mb-5 grid size-12 place-items-center rounded-xl bg-panel-tint text-panel-accent"><KeyRound className="size-6" /></div><h1 className="text-2xl font-bold">Acesso gerencial</h1>{auth === "checking" ? <p className="mt-2 text-sm leading-6 text-slate-600">Validando sua sessão…</p> : <><p role="alert" className="mt-2 text-sm leading-6 text-rose-700">{error || "Não foi possível abrir a área gerencial."}</p><Link href="/arquivo" className="mt-5 inline-flex rounded-lg bg-panel-brand px-4 py-3 text-sm font-bold text-white hover:bg-panel-brand-hover">Voltar ao arquivo e entrar pelo popup</Link></>}</section> : <>
        <div className="flex flex-wrap justify-end gap-2">
          <Dialog open={passwordOpen} onOpenChange={(open) => {
            if (passwordSaving) return;
            if (open) setPasswordOpen(true);
            else closePasswordDialog();
          }}>
            <DialogTrigger className={actionClass}><KeyRound className="size-4" /> Alterar senha gerencial</DialogTrigger>
            <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-auto rounded-xl bg-card text-foreground">
              <DialogHeader>
                <DialogTitle>Alterar senha gerencial</DialogTitle>
                <DialogDescription>A nova senha deve ter pelo menos 12 caracteres.</DialogDescription>
              </DialogHeader>
              <form onSubmit={updatePassword} className="grid gap-3">
                <label className="text-sm font-semibold text-slate-700">Senha atual
                  <input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} />
                </label>
                <label className="text-sm font-semibold text-slate-700">Nova senha
                  <input type="password" autoComplete="new-password" required minLength={12} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} />
                </label>
                <label className="text-sm font-semibold text-slate-700">Confirmar nova senha
                  <input type="password" autoComplete="new-password" required minLength={12} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} />
                </label>
                {passwordError ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{passwordError}</p> : null}
                <DialogFooter className="mt-2">
                  <DialogClose type="button" disabled={passwordSaving} className={actionClass}>Cancelar</DialogClose>
                  <button type="submit" disabled={passwordSaving} className="rounded-lg bg-panel-brand px-4 py-2 text-sm font-bold text-white hover:bg-panel-brand-hover disabled:opacity-60">{passwordSaving ? "Atualizando…" : "Atualizar senha"}</button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <button type="button" onClick={logout} className={actionClass}><LogOut className="size-4" /> Sair</button>
        </div>
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:p-6"><div><h1 className="text-2xl font-bold sm:text-3xl">Gerência do arquivo</h1><p className="mt-2 text-sm text-slate-600">Os lançamentos novos e correções ficam no banco do painel, sem alterar a planilha de origem.</p></div><button onClick={startNew} className="inline-flex items-center justify-center gap-2 rounded-xl bg-panel-brand px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-panel-brand-hover"><Plus className="size-4" /> Novo lançamento</button></section>
        <nav className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-card p-2 shadow-sm">{([{ id: "visao", label: "Visão geral", icon: BarChart3 }, { id: "buscar", label: "Buscar e editar", icon: Search }, { id: "lancar", label: "Lançar / editar", icon: FilePlus2 }] as const).map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setTab(id); setError(""); }} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold ${tab === id ? "bg-panel-tint text-panel-accent" : "text-slate-600 hover:bg-slate-50"}`}><Icon className="size-4" />{label}</button>)}</nav>
        {error && tab !== "lancar" ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
        {notice ? <p role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800"><Check className="size-4" />{notice}</p> : null}
        {tab === "visao" ? <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Projetos no acervo" value={metrics.total} note="Base importada + lançamentos do painel" /><Metric label="Processos migrados" value={metrics.migrated} note={`${metrics.notMigrated.toLocaleString("pt-BR")} marcados como não migrados`} tone="green" /><Metric label="PETs cadastrados" value={metrics.pet} note={`${metrics.petDiscard.toLocaleString("pt-BR")} ainda não marcados como descartados`} tone="violet" /><Metric label="Sem classificação de risco" value={metrics.missingRisk} note="Revisar pela IT 01, Anexo C" tone="amber" /></section>
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">Filtrar o acervo</h2><p className="mt-1 text-sm text-slate-500">Combine os filtros para localizar processos por tipo, cidade, bairro/endereço e situação.</p></div><button type="button" onClick={() => setFilters({ projectType: "", municipality: "", address: "", migrationStatus: "", archiveStatus: "", riskLevel: "", hasDocuments: "" })} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Limpar filtros</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-semibold text-slate-600">Tipo de projeto<select value={filters.projectType} onChange={(e) => setFilters((f) => ({ ...f, projectType: e.target.value }))} className={selectClass}><option value="">Todos</option>{filterOptions.projectTypes.map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-600">Município<select value={filters.municipality} onChange={(e) => setFilters((f) => ({ ...f, municipality: e.target.value }))} className={selectClass}><option value="">Todos</option>{filterOptions.municipalities.map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-600">Bairro ou trecho do endereço<input value={filters.address} onChange={(e) => setFilters((f) => ({ ...f, address: e.target.value }))} placeholder="Ex.: Centro, Rua Minas..." className={inputClass} /></label>
            <label className="block text-xs font-semibold text-slate-600">Situação da migração<select value={filters.migrationStatus} onChange={(e) => setFilters((f) => ({ ...f, migrationStatus: e.target.value }))} className={selectClass}><option value="">Todas</option>{["Migrado", "Não migrado", "Em conferência"].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-600">Situação do arquivo físico<select value={filters.archiveStatus} onChange={(e) => setFilters((f) => ({ ...f, archiveStatus: e.target.value }))} className={selectClass}><option value="">Todas</option>{["Arquivado", "Descartado", "Retirado"].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-600">Classificação de risco<select value={filters.riskLevel} onChange={(e) => setFilters((f) => ({ ...f, riskLevel: e.target.value }))} className={selectClass}><option value="">Todos</option>{["Nível I", "Nível II", "Nível III"].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-600">Arquivos digitais<select value={filters.hasDocuments} onChange={(e) => setFilters((f) => ({ ...f, hasDocuments: e.target.value }))} className={selectClass}><option value="">Todos</option><option value="sim">Com arquivos</option><option value="nao">Sem arquivos</option></select></label>
          </div><div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><p className="text-sm font-semibold text-slate-700">{filteredRecords.length.toLocaleString("pt-BR")} processo(s) encontrado(s)</p><p className="text-xs text-slate-500">Clique em um resultado para abrir e editar o registro.</p></div><SortBar order={sortOrder} onChange={setSortOrder} /><div className="mt-2 max-h-[52vh] divide-y divide-slate-100 overflow-auto">{filteredRecords.slice(0, 200).map((record) => <button key={record.id} type="button" onClick={() => editRecord(record)} className={resultRowClass + " " + projectStyle(record.projectType || "").row}><div className="min-w-0"><div className="truncate text-sm font-bold">{record.processNumber || "Sem número físico"}<span className="font-normal text-slate-400"> · {record.id}</span></div><div className="mt-1 truncate text-xs text-slate-500">{record.migratedNumber ? `INFOSCIP ${record.migratedNumber} · ` : ""}{record.municipality || "Município não informado"} · {record.address || "Endereço não informado"}</div></div><div className="flex shrink-0 flex-wrap gap-1.5"><span className={`rounded-md border px-2 py-1 text-[10px] font-bold ${projectStyle(record.projectType || "").tag}`}>{record.projectType || "Tipo —"}</span><span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800">{record.status || "Migração —"}</span><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold">{record.archiveStatus || "Arquivo —"}</span></div></button>)}{filteredRecords.length > 200 ? <p className="py-3 text-center text-xs text-slate-500">Exibindo os primeiros 200 de {filteredRecords.length.toLocaleString("pt-BR")} resultados. Refine os filtros para reduzir a lista.</p> : null}{filteredRecords.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Nenhum processo corresponde a esses filtros.</p> : null}</div></section>
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><h2 className="font-bold">Situação do arquivo físico</h2><div className="mt-4 grid gap-3 sm:grid-cols-3"><Metric label="Arquivado" value={metrics.archived} note="Registros com situação Arquivado" tone="blue" /><Metric label="Descartado" value={metrics.discarded} note="Registros com situação Descartado" tone="green" /><Metric label="Retirado" value={metrics.withdrawn} note="Registros com situação Retirado" tone="orange" /></div><p className="mt-4 text-xs text-slate-500">A classificação de risco deve ser conferida pelos critérios técnicos aplicáveis. Os níveis não são calculados automaticamente nesta base.</p></section>
        </> : null}
        {tab === "buscar" ? <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><h2 className="font-bold">Buscar no acervo</h2><p className="mt-1 text-sm text-slate-500">Pesquise pelo processo físico ou INFOSCIP, proprietário, endereço, RT ou CREA.</p><label className="relative mt-4 block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Digite ao menos 2 caracteres" className={`${inputClass} pl-10`} /></label><div className="mt-4 flex justify-between text-xs text-slate-500"><span>{query.trim().length < 2 ? "Aguardando busca" : `${Math.min(results.length, 100)}${results.length > 100 ? "+" : ""} resultados`}</span><span>{records.length.toLocaleString("pt-BR")} registros na base</span></div><SortBar order={sortOrder} onChange={setSortOrder} /><div className="mt-3 max-h-[65vh] divide-y divide-slate-100 overflow-auto">{results.slice(0, 100).map((record) => <button key={record.id} onClick={() => editRecord(record)} className={resultRowClass + " " + projectStyle(record.projectType || "").row}><div className="min-w-0"><div className="truncate text-sm font-bold">{record.processNumber || "Sem número físico"} <span className="font-normal text-slate-400">· {record.id}</span></div><div className="mt-1 truncate text-xs text-slate-500">{record.owner || "Proprietário não informado"} · {record.address || record.municipality || "Endereço não informado"}</div></div><div className="flex shrink-0 flex-wrap gap-1.5"><span className={`rounded-md border px-2 py-1 text-[10px] font-bold ${projectStyle(record.projectType || "").tag}`}>{record.projectType || "Tipo —"}</span><span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800">{record.status || "Migração —"}</span><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold">{record.archiveStatus || "Arquivo —"}</span><span className={`rounded-md px-2 py-1 text-[10px] font-bold ${riskTag(record.riskLevel || "")}`}>{record.riskLevel || "Risco —"}</span></div></button>)}</div></section> : null}
        {tab === "lancar" ? <form onSubmit={saveRecord} className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="font-bold">Identificação e migração</h2><p className="mt-1 text-xs text-slate-500">Os campos com * precisam ser preenchidos.</p></div>{draft.id ? <span className="rounded-md bg-slate-100 px-3 py-1 text-xs font-bold">{draft.id}</span> : <span className="rounded-md bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800">Novo registro</span>}</div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Field label="Processo físico nº *" value={draft.processNumber} onChange={(v) => change("processNumber", v)} /><Field label="Processo migrado / INFOSCIP nº" value={draft.migratedNumber} onChange={(v) => change("migratedNumber", v)} /><SelectField label="Tipo de projeto" value={draft.projectType} onChange={(v) => change("projectType", v)} options={["PT", "PTS", "PTD", "PET", "Outro"]} /><SelectField label="Situação da migração" value={draft.status} onChange={(v) => change("status", v)} options={["Migrado", "Não migrado", "Em conferência"]} /><Field label="Município / UF" value={draft.municipality} onChange={(v) => change("municipality", v)} /><Field label="Endereço" value={draft.address} onChange={(v) => change("address", v)} /><Field label="Proprietário" value={draft.owner} onChange={(v) => change("owner", v)} /><Field label="Responsável pelo uso" value={draft.responsible} onChange={(v) => change("responsible", v)} /><Field label="RT" value={draft.rtName} onChange={(v) => change("rtName", v)} /><Field label="Nº CREA" value={draft.creaNumber} onChange={(v) => change("creaNumber", v)} /></div></section>
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><h2 className="font-bold">Características da edificação</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Classificação de risco" value={draft.riskLevel} onChange={(v) => change("riskLevel", v)} options={["Nível I", "Nível II", "Nível III"]} /><Field label="Área existente" value={draft.existingArea} onChange={(v) => change("existingArea", v)} /><Field label="Área a construir" value={draft.areaToBuild} onChange={(v) => change("areaToBuild", v)} /><Field label="Área total" value={draft.totalArea} onChange={(v) => change("totalArea", v)} /><Field label="Altura" value={draft.height} onChange={(v) => change("height", v)} /><Field label="Pavimentos" value={draft.floors} onChange={(v) => change("floors", v)} /><Field label="Ocupação do subsolo" value={draft.subsoil} onChange={(v) => change("subsoil", v)} /><Field label="Carga de incêndio" value={draft.fireLoad} onChange={(v) => change("fireLoad", v)} /><Field label="Ocupação e descrição" value={draft.occupation} onChange={(v) => change("occupation", v)} /><Field label="Estrutura portante" value={draft.structure} onChange={(v) => change("structure", v)} /><Field label="Sustentação da cobertura" value={draft.roofSupport} onChange={(v) => change("roofSupport", v)} /><Field label="Protocolo CBMMG" value={draft.protocol} onChange={(v) => change("protocol", v)} /><Field label="Data do protocolo" value={draft.protocolDate} onChange={(v) => change("protocolDate", v)} /><Field label="Forma de apresentação" value={draft.presentation} onChange={(v) => change("presentation", v)} /></div></section>
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><div><h2 className="font-bold">Regiões</h2><p className="mt-1 text-xs text-slate-500">Cadastre cada região conforme o INFOSCIP.</p></div><button type="button" className="rounded-lg border px-3 py-2 text-sm font-semibold" onClick={() => setDraft(c => ({...c, regions: [...(c.regions || []), {...emptyRegion}]}))}>Adicionar região</button></div><div className="mt-4 space-y-4">{(draft.regions || []).map((region, i) => <div key={i} className="rounded-xl border border-slate-200 p-4"><div className="mb-3 flex justify-between"><h3 className="font-semibold">Região {i + 1}</h3><button type="button" className="text-xs text-rose-700" onClick={() => setDraft(c => ({...c, regions: c.regions.filter((_, j) => j !== i)}))}>Remover</button></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{([['occupation','Ocupação / uso'],['division','Divisão'],['builtArea','Área construída (m²)'],['areaToBuild','Área a construir (m²)'],['eventArea','Área evento (m²)'],['usableArea','Área utilizável (m²)'],['totalArea','Área total (m²)'],['unreleasedArea','Área não liberada (m²)']] as const).map(([key,label]) => <Field key={key} label={label} value={region[key] || ''} onChange={v => setDraft(c => ({...c, regions: c.regions.map((r,j) => j === i ? {...r,[key]:v} : r)}))} />)}<SelectField label="Região liberada pelo CBMMG?" value={region.released || ''} options={['Sim','Não']} onChange={v => setDraft(c => ({...c, regions: c.regions.map((r,j) => j === i ? {...r,released:v} : r)}))} /></div></div>)}</div></section>
          {([['measures','Medidas de segurança',archiveMeasures],['specialRisks','Riscos especiais',archiveRisks]] as const).map(([field,title,options]) => <section key={field} className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><h2 className="font-bold">{title}</h2><p className="mt-1 text-xs text-slate-500">Marque os itens informados no INFOSCIP.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...new Set([...options,...(draft[field] || [])])].map(option => <label key={option} className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1 accent-orange-600" checked={(draft[field] || []).includes(option)} onChange={e => setDraft(c => ({...c,[field]: e.target.checked ? [...(c[field] || []),option] : (c[field] || []).filter(v => v !== option)}))} />{option}</label>)}</div></section>)}
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><h2 className="font-bold">Controle do arquivo físico</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Field label="Localização do arquivo físico" value={draft.physicalLocation} onChange={(v) => change("physicalLocation", v)} placeholder="Campo único de localização" /><SelectField label="Situação do arquivo físico" value={draft.archiveStatus} onChange={(v) => change("archiveStatus", v)} options={["Arquivado", "Descartado", "Retirado"]} /><SelectField label="Conferência da transcrição" value={draft.transcriptionCheck} onChange={(v) => change("transcriptionCheck", v)} options={["Pendente", "Conferido"]} /><Field label="Link do F.2 no Drive" value={draft.form2} onChange={(v) => change("form2", v)} placeholder="https://drive.google.com/..." /><label className="block text-xs font-semibold text-slate-600 sm:col-span-2">Observações<textarea value={draft.notes} onChange={(event) => change("notes", event.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-[#ef7d22]" /></label></div></section>
          <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">Documentos digitalizados</h2><p className="mt-1 text-xs text-slate-500">Cadastre links do Drive; os arquivos precisam estar acessíveis à equipe.</p></div><span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-bold">{draft.documents.length}</span></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><Field label="Nome do arquivo" value={docDraft.name} onChange={(v) => setDocDraft((d) => ({ ...d, name: v }))} placeholder="Ex.: Brigada de Incêndio" /><Field label="Categoria" value={docDraft.category} onChange={(v) => setDocDraft((d) => ({ ...d, category: v }))} placeholder="CMAR, estanqueidade..." /><Field label="Link do Google Drive" value={docDraft.url} onChange={(v) => setDocDraft((d) => ({ ...d, url: v }))} placeholder="https://drive.google.com/..." /></div><button type="button" onClick={addDocument} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><FilePlus2 className="size-4" /> Adicionar link</button>{draft.documents.length ? <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-100">{draft.documents.map((doc, i) => <li key={doc.id} className="flex items-center justify-between gap-3 p-3 text-xs"><span className="min-w-0 truncate"><strong>{doc.name}</strong><span className="text-slate-500"> · {doc.category}</span></span><button type="button" onClick={() => setDraft((current) => ({ ...current, documents: current.documents.filter((_, index) => index !== i) }))} className="font-semibold text-rose-700">Remover</button></li>)}</ul> : null}</section>
          {error ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}{notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{notice}</p> : null}<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={startNew} className="rounded-lg border border-slate-200 bg-card px-4 py-3 text-sm font-semibold text-slate-600">Limpar formulário</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-panel-brand px-5 py-3 text-sm font-bold text-white disabled:opacity-60"><Archive className="size-4" />{saving ? "Salvando…" : "Salvar no painel"}</button></div>
        </form> : null}
      </>}
    </div><SiteFooter /></main>;
}
