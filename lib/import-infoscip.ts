import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { inspections, infoscipEvents } from "@/db/schema";
import julyEvents from "@/data/infoscip-july-2025.json";

import augustEvents from "@/data/infoscip-august-2025.json";
import septemberEvents from "@/data/infoscip-september-2025.json";
import octoberEvents from "@/data/infoscip-october-2025.json";
import novemberEvents from "@/data/infoscip-november-2025.json";
import decemberEvents from "@/data/infoscip-december-2025.json";
import januaryEvents from "@/data/infoscip-january-2026.json";
import februaryEvents from "@/data/infoscip-february-2026.json";
import marchEvents from "@/data/infoscip-march-2026.json";
import aprilEvents from "@/data/infoscip-april-2026.json";
import may2026Events from "@/data/infoscip-may-2026.json";
import june2026Events from "@/data/infoscip-june-2026.json";
import july2026Events from "@/data/infoscip-july-2026.json";
import august2026Events from "@/data/infoscip-august-2026.json";
import september2026Events from "@/data/infoscip-september-2026.json";
import october2026Events from "@/data/infoscip-october-2026.json";
import november2026Events from "@/data/infoscip-november-2026.json";
import december2026Events from "@/data/infoscip-december-2026.json";
type InfoscipEvent = {
  evento_id: string;
  realizada: boolean;
  processo: string;
  tipo_evento: string;
  conclusao: string;
  decisao_original: string;
  tipo_logradouro: string;
  logradouro: string;
  numero: string;
  municipio: string;
  edificacao: string;
  bairro: string;
  natureza_processo: string;
  unidade_original: string;
  coletado_em: string;
  codigo_via?: string;
  reds_original?: string;
  criacao_processo?: string;
  situacao_evento: string;
  enderecos_cadastrados?: string;
  evento_temporario?: boolean;
  location?: { latitude: number; longitude: number; approximate: boolean; source: string };
};

const events = [...julyEvents, ...augustEvents, ...septemberEvents, ...octoberEvents, ...novemberEvents, ...decemberEvents, ...januaryEvents, ...februaryEvents, ...marchEvents, ...aprilEvents, ...may2026Events, ...june2026Events, ...july2026Events, ...august2026Events, ...september2026Events, ...october2026Events, ...november2026Events, ...december2026Events] as InfoscipEvent[];

export async function importInfoscipJuly() {
  const db = getDb();
  const imported = new Set((await db.select().from(infoscipEvents)).map(r => r.eventId));
  const missing = events.filter(event => !imported.has(event.evento_id));
  let processed = 0;
  for (const event of missing.slice(0, 20)) {
    const review: string[] = [];
    if (event.enderecos_cadastrados) {
      const addresses = JSON.parse(event.enderecos_cadastrados as string) as string[][];
      if (addresses.length > 1) review.push(`Múltiplos endereços cadastrais: ${addresses.map(a => `${a[2]} ${a[3]}, ${a[4]} · ${a[5]} · ${a[6]}`).join(" / ")}. Conferir endereço da vistoria antes de geolocalizar. O primeiro consta apenas como referência.`);
    }
    let inspectionId: number | null = null;
    if (event.realizada) {
      const candidates = (await db.select().from(inspections).where(eq(inspections.referenceNumber, event.processo)))
        .filter(r => event.tipo_evento === "Acessória" ? r.inspectionType === "Acessória" && r.inspectedAt === event.conclusao.slice(0,10) : r.inspectionType !== "Acessória" && (events.filter(e => e.processo === event.processo && e.tipo_evento !== "Acessória" && e.realizada).length <= 1 || r.inspectedAt === event.conclusao.slice(0,10)));
      const expectedStatus = ["Autuar", "Edificação Permanece Irregular"].includes(event.decisao_original) ? "Autuada" : ["Não Autuar", "Edificação Regularizada"].includes(event.decisao_original) ? "Liberada" : "";
      if (candidates.length) {
        const row = candidates.find(r => r.sourceKey) ?? candidates[0];
        inspectionId = row.id;
        if (candidates.length > 1) review.push(`Possível duplicidade preexistente: registros ${candidates.map(r => r.id).join(", ")}.`);

        if (row.status !== expectedStatus) review.push(`Situação preservada (${row.status || "não informada"}); decisão original: ${event.decisao_original}.`);
        const sourceAddress = `${event.tipo_logradouro} ${event.logradouro}, ${event.numero}`;
        const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
        if (norm(row.address) !== norm(sourceAddress) || norm(row.city) !== norm(event.municipio)) review.push(`Conferir endereço atual do cadastro: ${sourceAddress}; ${event.municipio}. Endereço e coordenadas anteriores preservados.`);
      } else {
        const address = `${event.tipo_logradouro} ${event.logradouro}, ${event.numero}`;
        const location = event.location;
        const sourceKey = `infoscip:${event.evento_id}`;
        await db.insert(inspections).values({
          placeName: event.edificacao, address, normalizedAddress: `${address} ${event.municipio}`.toLowerCase(),
          district: event.bairro, city: event.municipio, latitude: location?.latitude ?? null, longitude: location?.longitude ?? null,
          inspectedAt: event.conclusao.slice(0,10), inspectionType: event.tipo_evento === "Acessória" ? "Acessória" : (event.natureza_processo.includes("EVENTO") || ("evento_temporario" in event && event.evento_temporario)) ? "Evento Temporário" : "Fiscalização",
          status: expectedStatus, team: event.unidade_original, referenceNumber: event.processo,
          notes: `INFOSCIP — coleta ${event.coletado_em}. ${event.codigo_via || event.evento_id}. Decisão original: ${event.decisao_original}.${event.reds_original ? `${event.reds_original ? ` REDS: ${event.reds_original}.` : ""}` : ""}\nData: conclusão da vistoria no sistema. Endereço atual do cadastro. ${location ? `[Localização ${location.approximate ? "aproximada" : "conferida"}] ${location.source}` : "Localização pendente."}\n${review.join("\n")}`,
          createdBy: `Importação INFOSCIP ${(event.criacao_processo || event.conclusao).slice(0,7)}`, sourceKey,
        }).onConflictDoNothing();
        inspectionId = (await db.select().from(inspections).where(eq(inspections.sourceKey,sourceKey)))[0].id;
        review.push(location ? `Novo registro com localização ${location.approximate ? "aproximada" : "conferida"}.` : "Novo registro: localização pendente.");
      }
    } else review.push(event.situacao_evento === "INTERROMPIDO" ? "Etapa interrompida, sem resultado de vistoria: excluída das realizadas e do mapa." : event.situacao_evento === "SEM_VISTORIA" ? "Processo sem etapa de vistoria: excluído das realizadas e do mapa." : "Vistoria em andamento: excluída das realizadas e do mapa.");
    await db.insert(infoscipEvents).values({eventId:event.evento_id,inspectionId,payload:JSON.stringify(event),review:review.join("\n")}).onConflictDoNothing();
    processed++;
  }
  const storedEvents = await db.select().from(infoscipEvents);
  const storedInspections = new Map((await db.select().from(inspections)).map(r => [r.id,r]));
  const changes = [];
  for (const stored of storedEvents) {
    const event = JSON.parse(stored.payload) as {realizada:boolean;conclusao:string};
    if (!event.realizada || !stored.inspectionId) continue;
    const row = storedInspections.get(stored.inspectionId);
    if (!row) continue;
    const inspectedAt = event.conclusao.slice(0,10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inspectedAt)) continue;
    const notes = row.notes.replace("Data exibida: conclusão no sistema; data da visita a conferir.", "Data: conclusão da vistoria no sistema.");
    const review = stored.review.replace(/Data preservada \([^\n]*?conclusão no INFOSCIP: [^\n]*?\.\n?/g, "").replace("Novo registro: conferir data da visita e localização. Data exibida corresponde à conclusão no sistema.", "Novo registro: localização pendente.");
    if (row.inspectedAt !== inspectedAt || row.notes !== notes) changes.push(db.update(inspections).set({inspectedAt,notes}).where(eq(inspections.id,row.id)));
    if (stored.review !== review) changes.push(db.update(infoscipEvents).set({review}).where(eq(infoscipEvents.eventId,stored.eventId)));
  }
  if (changes.length) await db.batch([changes[0], ...changes.slice(1)]);
  return { remaining: missing.length - processed };
}
