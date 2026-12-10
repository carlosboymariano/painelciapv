import { reuseConfirmedLocations } from "@/lib/reuse-locations";
import { buildingLocationKey, locationNotes } from "@/lib/location-matching";
import { importInfoscipJuly } from "@/lib/import-infoscip";
import { canManageLocations } from "@/lib/manager-access";
import { desc, eq, and, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { inspections, infoscipEvents } from "@/db/schema";
import { initialInspections } from "@/data/initial-inspections";
import { locationSuggestions } from "@/data/location-suggestions";
import ibgeLocationSuggestions from "@/data/location-suggestions-ibge-2026.json";
import { reviewedLocationOverrides } from "@/data/reviewed-location-overrides";
import mapLocationCorrections from "@/data/map-location-corrections.json";

type InspectionInput = {
  placeName?: string;
  address?: string;
  district?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  inspectedAt?: string;
  inspectionType?: string;
  status?: string;
  team?: string;
  referenceNumber?: string;
  notes?: string;
  confirmDuplicate?: boolean;
  duplicateReason?: string;
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(rua|avenida|av|r|rodovia|rod|praca|pca)\b/g, "")
    .replace(/[^a-z0-9]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = radians(bLat - aLat);
  const dLng = radians(bLng - aLng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(aLat)) *
      Math.cos(radians(bLat)) *
      Math.sin(dLng / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

async function importInitialInspections() {
  const db = getDb();
  const present = await db
    .select({ sourceKey: inspections.sourceKey })
    .from(inspections);
  const sourceKeys = new Set(present.map((item) => item.sourceKey).filter(Boolean));
  const missing = initialInspections.filter((item) => !sourceKeys.has(item.sourceKey));

  for (let index = 0; index < missing.length; index += 5) {
    const batch = missing.slice(index, index + 5).map((item) => ({
      ...item,
      normalizedAddress: normalize(`${item.address} ${item.city}`),
      latitude: null,
      longitude: null,
      team: "",
      notes: "Importado da planilha inicial de controle.",
      duplicateReason: "",
      createdBy: "Importação inicial",
    }));
    if (batch.length) await db.insert(inspections).values(batch).onConflictDoNothing();
  }
}

const reviewedLocations: {
  reference: string;
  address: string;
  previous: readonly number[];
  id?: number;
  sourceKey?: string | null;
  latitude: number | null;
  longitude: number | null;
  approximate: boolean;
  evidence: string;
  city?: string;
  inspectionType?: string;
  reviewedOn?: string;
  replacementAddress?: string;
  replacementDistrict?: string;
}[] = [
  ...reviewedLocationOverrides,
  ...mapLocationCorrections,
];

async function replaceOverlappingReferencePoints(db: ReturnType<typeof getDb>) {
  const byReference = new Map<string, typeof reviewedLocations>();
  for (const location of reviewedLocations) {
    const candidates = byReference.get(location.reference) ?? [];
    candidates.push(location);
    byReference.set(location.reference, candidates);
  }
  const references = [...byReference.keys()];
  const rows: (typeof inspections.$inferSelect)[] = [];
  for (let start = 0; start < references.length; start += 45) {
    rows.push(...await db.select().from(inspections).where(
      inArray(inspections.referenceNumber, references.slice(start, start + 45)),
    ));
  }
  const updates = [];
  for (const row of rows) {
    const location = byReference.get(row.referenceNumber)?.find((candidate) =>
      (candidate.sourceKey ? candidate.sourceKey === row.sourceKey : !candidate.id || candidate.id === row.id) &&
      candidate.address === row.address &&
      candidate.previous[0] === row.latitude && candidate.previous[1] === row.longitude &&
      normalize(row.city) === (candidate.city ?? "governador valadares") &&
      row.inspectionType === (candidate.inspectionType ?? "Fiscalização"),
    );
    if (!location) continue;
    const label = location.latitude === null ? "Localização pendente." :
      location.approximate ? "[Localização aproximada]" : "[Localização conferida]";
    const notes = location.reviewedOn
      ? row.notes
          .replace(/^[ \t]*Fonte: OpenStreetMap\/Nominatim; referência: bairro\.\s*$/m, "")
          .replace(/^[ \t]*\[Localização aproximada\] Fonte: OpenStreetMap\/Nominatim; precisão: referência aproximada da rua; número não identificado\.[^\n]*$/m, "")
      : row.notes;
    const review = `Correção do ponto de referência em ${location.reviewedOn ?? "23/11/2026"}. ${location.evidence}`;
    const priorNotes = notes
      .replaceAll(`${review}\n${label}`, "")
      .replaceAll(`${review}\nLocalização definida.`, "");
    const correctedAddress = location.replacementAddress;
    updates.push(db.update(inspections).set({
      ...(correctedAddress ? {
        address: correctedAddress,
        normalizedAddress: normalize(`${correctedAddress} ${row.city}`),
        district: location.replacementDistrict ?? row.district,
      } : {}),
      latitude: location.latitude,
      longitude: location.longitude,
      notes: locationNotes(priorNotes, `${review}\n${label}`),
    }).where(and(
      eq(inspections.id, row.id),
      eq(inspections.notes, row.notes),
      eq(inspections.address, row.address),
      eq(inspections.latitude, location.previous[0]),
      eq(inspections.longitude, location.previous[1]),
    )));
  }
  for (let start = 0; start < updates.length; start += 45) {
    const [first, ...batch] = updates.slice(start, start + 45);
    await db.batch([first, ...batch]);
  }
}

function errorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "Erro inesperado";
  return message.includes("no such table")
    ? "O banco de dados ainda está sendo preparado. Tente novamente em instantes."
    : "Não foi possível acessar os registros agora.";
}

export async function GET() {
  try {
    await importInitialInspections();
    const importStatus = await importInfoscipJuly();
    const db = getDb();
    await replaceOverlappingReferencePoints(db);
    const reusedLocations = await reuseConfirmedLocations();
    // One-time geocoding backfill; never overwrite a point already set by a user.
    const unlocated = await db.select().from(inspections).where(and(isNull(inspections.latitude), isNull(inspections.longitude)));
    const updates = [];
    for (const suggestion of [...locationSuggestions, ...ibgeLocationSuggestions]) {
      const source = "source" in suggestion ? suggestion.source : "OpenStreetMap/Nominatim";
      const confirmed = "confirmed" in suggestion && suggestion.confirmed;
      const status = confirmed ? "Localização conferida" : "Localização aproximada";
      const label = `[${status}] Fonte: ${source}; referência: ${suggestion.level}.`;
      const existing = unlocated.find(item => item.sourceKey === suggestion.sourceKey);
      if (!existing || existing.latitude !== null || existing.longitude !== null || existing.address !== suggestion.address || existing.city !== suggestion.city) continue;
      updates.push(db.update(inspections).set({ latitude: suggestion.latitude, longitude: suggestion.longitude, notes: locationNotes(existing.notes, label) }).where(and(eq(inspections.id, existing.id), eq(inspections.address, existing.address), eq(inspections.city, existing.city), eq(inspections.notes, existing.notes), isNull(inspections.latitude), isNull(inspections.longitude))));
    }
    for (let start = 0; start < updates.length; start += 45) {
      const [first, ...batch] = updates.slice(start, start + 45);
      await db.batch([first, ...batch]);
    }
    const rows = await db
      .select()
      .from(inspections)
      .orderBy(desc(inspections.inspectedAt), desc(inspections.id));
    const events = await db.select().from(infoscipEvents);
    const metadata = new Map(events.filter(e=>e.inspectionId).map(e=>[e.inspectionId,JSON.parse(e.payload) as {codigo_via:string;evento_id:string}]));
    return Response.json({ importStatus, reusedLocations, inspections: rows.map(row=>({...row,accessoryCode:metadata.get(row.id)?.codigo_via || "",sourceEventId:metadata.get(row.id)?.evento_id || ""})) });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as InspectionInput;
    const placeName = input.placeName?.trim() ?? "";
    const address = input.address?.trim() ?? "";
    const city = input.city?.trim() ?? "";
    const inspectedAt = input.inspectedAt?.trim() ?? "";
    const latitude = Number(input.latitude);
    const longitude = Number(input.longitude);
    const status = input.status?.trim() ?? "";
    const inspectionType = input.inspectionType?.trim() ?? "Fiscalização";

    if (!placeName || !address || !city || !inspectedAt) {
      return Response.json(
        { error: "Preencha local, endereço, município e data da vistoria." },
        { status: 400 },
      );
    }
    if (!['Liberada', 'Autuada'].includes(status)) {
      return Response.json(
        { error: "Selecione a situação da edificação: Liberada ou Autuada." },
        { status: 400 },
      );
    }
    if (!['Fiscalização', 'Acessória', 'Evento Temporário'].includes(inspectionType)) {
      return Response.json({ error: "Selecione um tipo de vistoria válido." }, { status: 400 });
    }
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return Response.json(
        { error: "Localize o endereço no mapa antes de salvar." },
        { status: 400 },
      );
    }

    const db = getDb();
    const current = await db.select().from(inspections);
    const normalizedAddress = normalize(`${address} ${city}`);
    const duplicates = current
      .map((item) => ({
        ...item,
        distance: Math.round(
          item.latitude === null || item.longitude === null || item.notes.includes("[Localização aproximada]")
            ? Number.POSITIVE_INFINITY
            : distanceMeters(latitude, longitude, item.latitude, item.longitude),
        ),
      }))
      .filter(
        (item) =>
          item.normalizedAddress === normalizedAddress || item.distance <= 75,
      )
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 5);

    if (duplicates.length && !input.confirmDuplicate) {
      return Response.json(
        {
          error: "Possível duplicidade encontrada.",
          duplicates,
        },
        { status: 409 },
      );
    }
    if (
      duplicates.length &&
      (input.duplicateReason?.trim().length ?? 0) < 5
    ) {
      return Response.json(
        { error: "Informe o motivo para registrar nova vistoria neste local." },
        { status: 400 },
      );
    }

    const fullNameHeader = request.headers.get(
      "oai-authenticated-user-full-name",
    );
    const createdBy = fullNameHeader
      ? decodeURIComponent(fullNameHeader)
      : request.headers.get("oai-authenticated-user-email") ?? "";

    const [record] = await db
      .insert(inspections)
      .values({
        placeName,
        address,
        normalizedAddress,
        district: input.district?.trim() ?? "",
        city,
        latitude,
        longitude,
        inspectedAt,
        inspectionType,
        status,
        team: input.team?.trim() ?? "",
        referenceNumber: input.referenceNumber?.trim() ?? "",
        notes: input.notes?.trim() ?? "",
        duplicateReason: input.duplicateReason?.trim() ?? "",
        createdBy,
      })
      .returning();

    return Response.json({ inspection: record }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}


export async function PATCH(request: Request) {
  // Administrative corrections remain restricted to the project owner.
  if (!canManageLocations(request.headers)) {
    return Response.json({ error: "Somente o administrador pode corrigir localizações." }, { status: 403 });
  }
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Dados inválidos." }, { status: 400 });
    const input = body as { id: number; latitude: number; longitude: number; confirmed: boolean; applyBuilding?: boolean };
    if (!Number.isInteger(input.id) || input.id <= 0 || typeof input.confirmed !== "boolean" || typeof input.latitude !== "number" || typeof input.longitude !== "number" || !Number.isFinite(input.latitude) || !Number.isFinite(input.longitude) || Math.abs(input.latitude) > 90 || Math.abs(input.longitude) > 180) {
      return Response.json({ error: "Informe o registro e coordenadas válidas." }, { status: 400 });
    }
    const db = getDb();
    const [existing] = await db.select().from(inspections).where(eq(inspections.id,input.id));
    if (!existing) return Response.json({ error: "Vistoria não encontrada." }, { status: 404 });
    const label = input.confirmed ? "[Localização conferida]" : "[Localização aproximada]";
    const key=buildingLocationKey(existing);
    const rows=input.applyBuilding && key ? (await db.select().from(inspections)).filter(row=>row.id===existing.id || (buildingLocationKey(row)===key&&!row.notes.includes('[Localização conferida]'))) : [existing];
    let updated=0;let record=existing;
    for(const row of rows){const result=await db.update(inspections).set({latitude:input.latitude,longitude:input.longitude,notes:locationNotes(row.notes,label)}).where(and(eq(inspections.id,row.id),eq(inspections.notes,row.notes),row.latitude===null?isNull(inspections.latitude):eq(inspections.latitude,row.latitude),row.longitude===null?isNull(inspections.longitude):eq(inspections.longitude,row.longitude))).returning();updated+=result.length;if(row.id===existing.id&&result[0])record=result[0];}
    return Response.json({ inspection:record, updated });
  } catch { return Response.json({ error: "Não foi possível salvar a localização." }, { status: 500 }); }
}
