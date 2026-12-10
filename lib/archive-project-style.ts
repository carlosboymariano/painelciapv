function projectColor(value: string) {
  const type = value.trim().toUpperCase();
  if (type.includes("PET")) return "archive-project-pet";
  if (type.includes("PTS")) return "archive-project-pts";
  if (type.includes("PTD")) return "archive-project-ptd";
  if (type === "PT" || type.includes("PROJETO TÉCNICO")) return "archive-project-pt";
  return "";
}

export function projectStyle(value: string) {
  const color = projectColor(value);
  return {
    row: `archive-project-row ${color}`,
    tag: `archive-project-tag ${color}`,
  };
}
