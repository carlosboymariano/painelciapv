"use client";
import { groupProcesses, type InspectionGroup } from "@/lib/inspection-groups";
import { formatCityName } from "@/lib/city-name";
const date=(s:string)=>s.slice(0,10).split('-').reverse().join('/');
function statusStyle(status: string) {
  if (status === "Liberada") return { card: "border-emerald-200 bg-emerald-50", badge: "bg-emerald-100 text-emerald-800" };
  if (status === "Autuada") return { card: "border-red-200 bg-red-50", badge: "bg-red-100 text-red-800" };
  return { card: "border-slate-200 bg-card", badge: "bg-slate-100 text-slate-700" };
}

export function InspectionGroupCard({ group, selectedId, onSelect }: {
  group: InspectionGroup;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const item = group.latest;
  const selected = group.items.some((visit) => visit.id === selectedId);
  const style = statusStyle(item.status);

  return (
    <div className={`mb-2 rounded-xl border p-3.5 ${style.card} ${selected ? "ring-2 ring-[#b65108] ring-inset" : ""}`}>
      <button type="button" onClick={() => onSelect(item.id)} className="w-full text-left">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <strong className="min-w-0 break-words leading-tight text-slate-900">{item.placeName}</strong>
          <span className={`rounded-full px-2 py-1 text-xs font-bold ${style.badge}`}>{item.status || "Sem classificação"}</span>
        </div>
        <p className="mt-2 text-sm text-slate-700">{item.address}{item.district ? ` · ${item.district}` : ""}</p>
        <p className="mt-2 text-xs text-slate-600">{formatCityName(item.city)} · {group.items.length} {group.items.length === 1 ? "vistoria" : "vistorias"}{!group.point ? " · Geolocalização pendente" : ""}</p>
      </button>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-panel-accent">Expandir processos e vistorias</summary>
        <div className="mt-2 space-y-3">
          {groupProcesses(group.items).map(([paf, visits]) => (
            <div key={paf} className="rounded-lg border border-slate-200 bg-card/80 p-2">
              <p className="mb-2 text-xs font-bold text-slate-800">{paf} · {item.placeName}</p>
              {visits.map((visit) => (
                <button type="button" key={visit.id} onClick={() => onSelect(visit.id)} className={`mb-1 block w-full rounded border p-2 text-left text-xs ${statusStyle(visit.status).card} ${visit.id === selectedId ? "ring-2 ring-[#b65108] ring-inset" : ""}`}>
                  <strong>{visit.inspectionType}{visit.accessoryCode ? ` · ${visit.accessoryCode}` : ""}</strong>
                  <span className="mt-1 block text-slate-700">{date(visit.inspectedAt)} · {visit.status || "Sem classificação"}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
