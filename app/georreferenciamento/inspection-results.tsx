"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Copy, MapPinned, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { formatCityName } from "@/lib/city-name";
import { groupProcesses, type InspectionGroup } from "@/lib/inspection-groups";
import type { Inspection } from "../types";

function formatDate(date: string) {
  return date.slice(0, 10).split("-").reverse().join("/") || "Data não informada";
}

function InspectionStatus({ status }: { status: Inspection["status"] }) {
  const color = status === "Autuada" ? "bg-red-100 text-red-800" : status === "Liberada" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{status || "Sem classificação"}</span>;
}

export function InspectionDetail({ inspection, group, onSelect, onClose, onShowMap, id }: {
  inspection: Inspection;
  group?: InspectionGroup;
  onSelect: (id: number) => void;
  onClose: () => void;
  onShowMap?: () => void;
  id?: string;
}) {
  const location = group?.point ?? inspection;
  const { latitude, longitude } = location;
  const hasPoint = latitude !== null && longitude !== null;
  const approximate = hasPoint && location.notes.includes("[Localização aproximada]");
  const coordinates = hasPoint ? `${latitude},${longitude}` : "";
  const street = inspection.address.trim();
  const city = formatCityName(inspection.city);
  const address = street ? [street, inspection.district.trim(), city, "MG"].filter(Boolean).join(", ") : "";
  const destination = coordinates || address;
  const copyLabel = hasPoint ? "Copiar coordenadas" : "Copiar endereço";
  const googleMaps = destination && `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;
  const waze = coordinates
    ? `https://waze.com/ul?ll=${encodeURIComponent(coordinates)}&navigate=yes`
    : address && `https://waze.com/ul?q=${encodeURIComponent(address)}`;

  async function copyDestination() {
    try {
      await navigator.clipboard.writeText(destination);
      toast.success(hasPoint ? "Coordenadas copiadas." : "Endereço copiado.");
    } catch {
      toast.error("Cópia indisponível. Selecione a localização na ficha para copiá-la.");
    }
  }

  const fields = [
    ["Endereço", [inspection.address, inspection.district, formatCityName(inspection.city)].filter(Boolean).join(" · ")],
    ["Data da vistoria", formatDate(inspection.inspectedAt)],
    ["REDS / PAF", inspection.referenceNumber],
    ["Tipo", [inspection.inspectionType, inspection.accessoryCode].filter(Boolean).join(" · ")],
    ["Equipe / militar", inspection.team],
    [approximate ? "Coordenadas aproximadas" : "Coordenadas", coordinates || "Geolocalização pendente"],
  ];

  return (
    <article id={id} className="min-w-0 scroll-mt-4 rounded-2xl border border-slate-200 bg-card p-4 shadow-sm [overflow-wrap:anywhere] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <InspectionStatus status={inspection.status} />
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-2 text-sm font-semibold text-panel-accent hover:bg-orange-50">Minimizar</button>
      </div>
      <h2 className="mt-2 text-lg font-bold text-foreground">{inspection.placeName || "Vistoria de fiscalização"}</h2>
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label} className={label === "Endereço" ? "sm:col-span-2" : ""}><dt className="text-xs font-semibold text-slate-600">{label}</dt><dd className="mt-0.5 text-sm text-slate-900">{value || "—"}</dd></div>
        ))}
      </dl>
      {destination && (
        <div aria-label="Como chegar" className="mt-4 border-t border-slate-200 pt-3">
          <h3 className="flex items-center gap-2 text-sm font-bold"><Navigation aria-hidden="true" className="size-4 text-panel-accent" />Como chegar</h3>
          {approximate && <p className="mt-1 text-sm text-slate-700">A rota usa o ponto aproximado do painel. Confira o endereço antes de iniciar o trajeto.</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {googleMaps && (
              <Button asChild size="icon" variant="outline" className="size-11">
                <a href={googleMaps} target="_blank" rel="noopener noreferrer" aria-label="Abrir no Google Maps" title="Abrir no Google Maps">
                  <img src="/icons/google-maps.svg" alt="" width={24} height={24} className="size-6 object-contain" />
                </a>
              </Button>
            )}
            {waze && (
              <Button asChild size="icon" variant="outline" className="size-11">
                <a href={waze} target="_blank" rel="noopener noreferrer" aria-label="Abrir no Waze" title="Abrir no Waze">
                  <img src="/icons/waze.svg" alt="" width={24} height={24} className="size-6 object-contain" />
                </a>
              </Button>
            )}
            <Button type="button" size="icon" variant="outline" className="size-11" onClick={copyDestination} aria-label={copyLabel} title={copyLabel}>
              <Copy aria-hidden="true" className="size-5 text-panel-accent" />
            </Button>
            {hasPoint && onShowMap && <Button type="button" variant="outline" className="h-11" onClick={onShowMap}><MapPinned aria-hidden="true" />Ver no mapa</Button>}
          </div>
        </div>
      )}
      {inspection.notes && <p className="mt-4 whitespace-pre-wrap border-t border-slate-200 pt-3 text-sm text-slate-700"><strong>Observações</strong><br />{inspection.notes}</p>}
      {group && group.items.length > 1 && <div className="mt-4 border-t border-slate-200 pt-3">
        <h3 className="text-sm font-bold">Histórico de vistorias</h3>
        {groupProcesses(group.items).map(([reference, visits]) => (
          <div key={reference} className="mt-2">
            <p className="text-xs font-semibold text-slate-600">{reference}</p>
            {visits.map(visit => <button type="button" key={visit.id} aria-pressed={visit.id === inspection.id} onClick={() => onSelect(visit.id)} className="mt-1 block w-full rounded-lg border border-slate-200 px-2 py-2 text-left text-sm aria-pressed:border-orange-200 aria-pressed:bg-orange-50">
              {formatDate(visit.inspectedAt)} · {visit.status || "Sem classificação"} · {visit.inspectionType}
            </button>)}
          </div>
        ))}
      </div>}
    </article>
  );
}

type Result = { item: Inspection; group?: InspectionGroup };
const batchSize = 30;

export function InspectionResults({ inspections, groups, groupedByCity, selected, onSelect, onShowMap }: {
  inspections: Inspection[];
  groups?: InspectionGroup[];
  groupedByCity: boolean;
  onShowMap?: () => void;
  selected?: Inspection;
  onSelect: (id: number | null) => void;
}) {
  const [openCities, setOpenCities] = useState<Record<string, boolean>>({});
  const [limits, setLimits] = useState<Record<string, number>>({});
  const sections = useMemo(() => {
    const sorted = [...inspections].sort((a, b) => b.inspectedAt.localeCompare(a.inspectedAt) || b.id - a.id);
    const results: Result[] = groups ? groups.map(group => ({ item: group.latest, group })) : sorted.map(item => ({ item }));
    if (!groupedByCity) return [["Resultados", results]] as const;
    const cities = new Map<string, Result[]>();
    for (const result of results) {
      const name = formatCityName(result.item.city) || "Município não informado";
      const city = cities.get(name) ?? [];
      city.push(result);
      cities.set(name, city);
    }
    return [...cities].sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
  }, [inspections, groups, groupedByCity]);

  return (
    <section aria-label="Vistorias encontradas" className="min-w-0 space-y-2">
      <p className="px-1 text-sm font-semibold text-slate-700" role="status">{groups ? `${groups.length} ${groups.length === 1 ? "edificação" : "edificações"} · ` : ""}{inspections.length} {inspections.length === 1 ? "vistoria" : "vistorias"}</p>
      {sections.map(([city, results], index) => {
        const expanded = !groupedByCity || (openCities[city] ?? sections.length === 1);
        const limit = limits[city] ?? batchSize;
        return (
          <section key={city} className="min-w-0 rounded-xl border border-slate-200 bg-card">
            {groupedByCity && <button type="button" aria-expanded={expanded} aria-controls={`city-results-${index}`} onClick={() => {
              setOpenCities(current => ({ ...current, [city]: !expanded }));
              if (expanded && selected && results.some(({ item, group }) => group ? group.items.some(visit => visit.id === selected.id) : item.id === selected.id)) onSelect(null);
            }} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50">
              <strong className="min-w-0 flex-1 break-words text-sm sm:text-base">{city}</strong>
              <span className="text-sm tabular-nums text-slate-600">{results.length}</span>
              <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-slate-500 ${expanded ? "rotate-180" : ""}`} />
            </button>}
            <div id={`city-results-${index}`} hidden={!expanded} className="divide-y divide-slate-100">
              {expanded && results.slice(0, limit).map(({ item, group }) => {
                const active = !!selected && (group ? group.items.some(visit => visit.id === selected.id) : selected.id === item.id);
                const mobileId = `inspection-inline-${item.id}`;
                const stripe = item.status === "Autuada" ? "border-l-red-400" : item.status === "Liberada" ? "border-l-emerald-500" : "border-l-slate-300";
                return (
                  <div key={item.id} className="p-1.5 sm:p-2">
                    <button id={`inspection-row-${item.id}`} type="button" aria-expanded={active} onClick={() => {
                      onSelect(active ? null : item.id);
                      if (!active && window.matchMedia("(max-width: 1023px)").matches) {
                        requestAnimationFrame(() => document.getElementById(mobileId)?.scrollIntoView({ block: "start" }));
                      }
                    }} className={`w-full rounded-lg border-l-4 px-3 py-2.5 text-left [overflow-wrap:anywhere] hover:bg-slate-50 ${stripe} ${active ? "bg-orange-50 ring-1 ring-orange-200" : ""}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2"><strong className="min-w-0 text-sm text-slate-900">{item.placeName || "Vistoria de fiscalização"}</strong><InspectionStatus status={item.status} /></div>
                      <p className="mt-1 text-sm text-slate-700">{[item.address, item.district, groupedByCity ? "" : formatCityName(item.city)].filter(Boolean).join(" · ") || "Endereço não informado"}</p>
                      <p className="mt-1 text-xs text-slate-600">{[formatDate(item.inspectedAt), group && group.items.length > 1 ? `${group.items.length} vistorias` : item.referenceNumber].filter(Boolean).join(" · ")}</p>
                    </button>
                    {active && selected && <div className="mt-2 lg:hidden"><InspectionDetail id={mobileId} inspection={selected} group={group} onSelect={onSelect} onShowMap={onShowMap} onClose={() => {
                      onSelect(null);
                      requestAnimationFrame(() => document.getElementById(`inspection-row-${item.id}`)?.focus());
                    }} /></div>}
                  </div>
                );
              })}
              {expanded && results.length > limit && <button type="button" onClick={() => setLimits(current => ({ ...current, [city]: limit + batchSize }))} className="min-h-11 w-full px-3 py-2 text-sm font-semibold text-panel-accent hover:bg-orange-50">Mostrar mais · {results.length - limit} restantes</button>}
            </div>
          </section>
        );
      })}
    </section>
  );
}
