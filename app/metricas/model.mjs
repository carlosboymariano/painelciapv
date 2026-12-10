export const companies = {
  cia1: {
    label: "1ª CIA/6º BBM",
    units: ["Sede - GV", "Resplendor", "São João Evangelista"],
  },
  cia2: {
    label: "2ª CIA/6º BBM",
    units: ["Teófilo Otoni", "Almenara", "Araçuaí", "Itaobim"],
  },
};
export function matchesUnit(selection, unit) {
  return (
    selection === "all" ||
    (companies[selection]
      ? companies[selection].units.includes(unit)
      : selection === unit)
  );
}
export const months = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
export function status(value, target) {
  if (value === null)
    return {
      text: "Sem informação",
      color: "var(--status-none)",
      bg: "var(--status-none-bg)",
    };
  if (target === 0)
    return {
      text: "Sem meta",
      color: "var(--status-none)",
      bg: "var(--status-none-bg)",
    };
  const rate = value / target;
  return rate > 1
    ? {
        text: "Acima da meta",
        color: "var(--status-above)",
        bg: "var(--status-above-bg)",
      }
    : rate === 1
      ? {
          text: "Meta atingida",
          color: "var(--status-met)",
          bg: "var(--status-met-bg)",
        }
      : rate >= 0.8
        ? {
            text: "Próximo da meta",
            color: "var(--status-near)",
            bg: "var(--status-near-bg)",
          }
        : rate >= 0.5
          ? {
              text: "Abaixo da meta",
              color: "var(--status-below)",
              bg: "var(--status-below-bg)",
            }
          : {
              text: "Abaixo da meta",
              color: "var(--status-low)",
              bg: "var(--status-low-bg)",
            };
}
export function ytdMonths(year, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const currentYear = Number(parts.find((p) => p.type === "year").value),
    currentMonth = Number(parts.find((p) => p.type === "month").value);
  return year < currentYear ? 12 : year === currentYear ? currentMonth : 0;
}
export function aggregate(data, year, month, unit, metric) {
  const count = month === "ytd" ? ytdMonths(year) : month === "all" ? 12 : 1;
  const inPeriod = (m) =>
    month === "all" ||
    (month === "ytd"
      ? months.indexOf(m) >= 0 && months.indexOf(m) < count
      : m === month);
  const selected = data.records.filter(
    (r) => r.year === year && inPeriod(r.month) && matchesUnit(unit, r.unit),
  );
  const reported = selected.filter((r) => typeof r.values[metric] === "number");
  const targets = data.targets.filter(
    (t) => t.year === year && matchesUnit(unit, t.unit),
  );
  const target = targets.reduce((a, t) => a + t.values[metric], 0) * count;
  const expected = targets.length * count;
  return {
    value: reported.length
      ? reported.reduce((a, r) => a + r.values[metric], 0)
      : null,
    target,
    reported: reported.length,
    expected,
    partial: reported.length > 0 && reported.length < expected,
  };
}
