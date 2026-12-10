import cityNames from "@/data/city-names.json";
const key = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
const names = new Map(cityNames.map(name => [key(name), name]));
const connectors = new Set(["de", "da", "das", "do", "dos", "e"]);
export function formatCityName(value: string): string {
  const normalized = key(value);
  const known = names.get(normalized);
  if (known) return known;
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR").split(" ").map((word,index) => index > 0 && connectors.has(word) ? word : word.replace(/(^|[-’'])\p{L}/gu, letter => letter.toLocaleUpperCase("pt-BR"))).join(" ");
}
