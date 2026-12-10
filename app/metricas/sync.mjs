import { months } from "./model.mjs";
export const PUBLIC_CSV = import.meta.env?.VITE_METRICS_CSV ?? "";
export function parseCSV(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (quoted) throw Error("CSV incompleto.");
  if (cell !== "" || row.length) {
    row.push(cell);
    if (row.some((v) => v !== "")) rows.push(row);
  }
  return rows;
}
export function normalizeCSV(text) {
  const rows = parseCSV(text);
  const expected = [
    "Ano",
    "Mês",
    "Unidade",
    "Brigada",
    "CLCB",
    "Renovação",
    "Evento",
    "Nível III",
    "P01001",
    "Meta Brigada",
    "Meta CLCB",
    "Meta Renovação",
    "Meta Evento",
    "Meta Nível III",
    "Meta P01001",
  ];
  if (!rows.length || expected.some((x, i) => rows[0][i] !== x))
    throw Error("Cabeçalho da base pública inválido.");
  return normalizeTable({
    cols: expected.map((label) => ({ label })),
    rows: rows.slice(1).map((row) => ({
      c: expected.map((_, i) => {
        const x = row[i] ?? "";
        return { v: x === "" ? null : i === 1 || i === 2 ? x : Number(x) };
      }),
    })),
  });
}
export async function loadLive(parentSignal) {
  if (!PUBLIC_CSV) return null;
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(PUBLIC_CSV + "&_t=" + Date.now(), {
      cache: "no-store",
      credentials: "omit",
      signal: parentSignal
        ? AbortSignal.any([parentSignal, controller.signal])
        : controller.signal,
    });
    if (!response.ok)
      throw Error("A base pública não respondeu: " + response.status);
    return normalizeCSV(await response.text());
  } finally {
    clearTimeout(timer);
  }
}
export function normalizeTable(table) {
  if (
    !table ||
    !Array.isArray(table.rows) ||
    !Array.isArray(table.cols) ||
    table.cols.length < 15
  )
    throw Error("A base pública não tem as 15 colunas esperadas.");
  const records = [],
    map = new Map(),
    keys = new Set();
  for (const row of table.rows) {
    const v = Array.from({ length: 15 }, (_, i) => row.c?.[i]?.v ?? null);
    if (v.every((x) => x === null || x === "")) continue;
    const [year, month, unit] = v;
    if (
      !Number.isInteger(year) ||
      year < 2026 ||
      year > 2100 ||
      !months.includes(month) ||
      typeof unit !== "string" ||
      !unit.trim()
    )
      throw Error("Ano, mês ou unidade inválidos na base.");
    const values = v
      .slice(3, 9)
      .map((x) => (x === null || x === "" ? null : x));
    if (values.some((x) => x !== null && (!Number.isInteger(x) || x < 0)))
      throw Error("Produção inválida na base.");
    const targets = v.slice(9, 15);
    if (targets.some((x) => !Number.isInteger(x) || x < 0))
      throw Error("Meta inválida na base.");
    const key = `${year}:${unit}`,
      recordkey = `${key}:${month}`;
    if (keys.has(recordkey)) throw Error("Mês e unidade duplicados na base.");
    keys.add(recordkey);
    if (
      map.has(key) &&
      JSON.stringify(map.get(key).values) !== JSON.stringify(targets)
    )
      throw Error("Metas divergentes para a mesma unidade e ano.");
    map.set(key, { year, unit, values: targets });
    records.push({ year, month, unit, values });
  }
  if (!records.length)
    throw Error("A base retornou vazia. A última cópia será preservada.");
  return {
    records,
    targets: [...map.values()],
    years: [...new Set(records.map((r) => r.year))].sort(),
    metrics: ["Brigada", "CLCB", "Renovação", "Evento", "Nível III", "P01001"],
    source: "Google Sheets — Base do Site",
    exportedAt: new Date().toISOString(),
  };
}
