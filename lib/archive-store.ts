import { env } from "cloudflare:workers";

export type StoredArchiveRecord = Record<string, unknown> & { id: string };

function database() {
  if (!env.DB) throw new Error("Banco de dados do arquivo indisponível.");
  return env.DB;
}

export async function ensureArchiveTables() {
  const db = database();
  await db.prepare("CREATE TABLE IF NOT EXISTS archive_records (process_id TEXT PRIMARY KEY NOT NULL, record_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS archive_sequence (id INTEGER PRIMARY KEY CHECK (id = 1), next_value INTEGER NOT NULL)").run();
  await db.prepare("INSERT OR IGNORE INTO archive_sequence (id, next_value) VALUES (1, 8236)").run();
  return db;
}

export async function listArchiveOverrides() {
  const db = await ensureArchiveTables();
  const result = await db.prepare("SELECT process_id, record_json FROM archive_records ORDER BY updated_at DESC").all<{ process_id: string; record_json: string }>();
  return (result.results || []).map((row) => JSON.parse(row.record_json) as StoredArchiveRecord);
}

const textFields = ["processNumber", "migratedNumber", "projectType", "status", "municipality", "address", "owner", "ownerPhone", "responsible", "responsiblePhone", "rtName", "creaNumber", "existingArea", "areaToBuild", "totalArea", "height", "floors", "subsoil", "occupation", "fireLoad", "structure", "roofSupport", "presentation", "protocol", "protocolDate", "physicalLocation", "archiveStatus", "transcriptionCheck", "form2", "notes", "riskLevel"] as const;
const riskLevels = new Set(["", "Nível I", "Nível II", "Nível III"]);
const archiveStatuses = new Set(["", "Arquivado", "Descartado", "Retirado"]);
const migrationStatuses = new Set(["", "Migrado", "Não migrado", "Em conferência"]);

export async function saveArchiveOverride(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Registro inválido.");
  const input = value as Record<string, unknown>;
  const db = await ensureArchiveTables();
  let id = typeof input.id === "string" ? input.id.trim() : "";
  if (id && !/^ARQ-[A-Z0-9-]{1,24}$/i.test(id)) throw new Error("Identificador interno inválido.");
  if (!id) {
    const sequence = await db.prepare("UPDATE archive_sequence SET next_value = next_value + 1 WHERE id = 1 RETURNING next_value - 1 AS allocated").first<{ allocated: number }>();
    if (!sequence?.allocated) throw new Error("Não foi possível gerar o identificador do registro.");
    id = `ARQ-${String(sequence.allocated).padStart(5, "0")}`;
  }
  const record: Record<string, unknown> = { id };
  for (const field of textFields) {
    const raw = input[field];
    const text = typeof raw === "string" ? raw.trim() : "";
    if (text.length > 5000) throw new Error(`O campo ${field} excede o limite permitido.`);
    record[field] = text;
  }
  if (!riskLevels.has(record.riskLevel as string)) throw new Error("Selecione um nível de risco válido.");
  if (!archiveStatuses.has(record.archiveStatus as string)) throw new Error("Selecione uma situação do arquivo válida.");
  if (!migrationStatuses.has(record.status as string)) throw new Error("Selecione uma situação de migração válida.");
  for (const field of ["measures", "specialRisks"] as const) {
    const items = Array.isArray(input[field]) ? input[field] as unknown[] : [];
    record[field] = items.filter((item): item is string => typeof item === "string").map((item) => item.trim().slice(0, 300)).filter(Boolean).slice(0, 50);
  }
  const regions = Array.isArray(input.regions) ? input.regions : [];
  record.regions = regions.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item)).slice(0, 50).map((item) => {
    const region: Record<string, string> = {};
    for (const key of ["occupation", "division", "builtArea", "areaToBuild", "eventArea", "usableArea", "totalArea", "released", "unreleasedArea"]) {
      region[key] = typeof item[key] === "string" ? (item[key] as string).trim().slice(0, 300) : "";
    }
    return region;
  });
  const documents = Array.isArray(input.documents) ? input.documents : [];
  record.documents = documents.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item)).slice(0, 50).map((item, index) => ({
    id: typeof item.id === "string" ? item.id.slice(0, 100) : `${id}-doc-${index + 1}`,
    name: typeof item.name === "string" ? item.name.slice(0, 300) : "Arquivo vinculado",
    category: typeof item.category === "string" ? item.category.slice(0, 100) : "Documento",
    format: typeof item.format === "string" ? item.format.slice(0, 60) : "Arquivo",
    updatedAt: typeof item.updatedAt === "string" ? item.updatedAt.slice(0, 100) : "",
    url: typeof item.url === "string" && /^https:\/\//i.test(item.url) ? item.url.slice(0, 2000) : "",
  })).filter((item) => item.url);
  if (!record.processNumber && !record.migratedNumber) throw new Error("Informe o número físico ou o número INFOSCIP.");
  const recordJson = JSON.stringify(record);
  await db.prepare("INSERT INTO archive_records (process_id, record_json, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(process_id) DO UPDATE SET record_json = excluded.record_json, updated_at = CURRENT_TIMESTAMP").bind(id, recordJson).run();
  return record as StoredArchiveRecord;
}
