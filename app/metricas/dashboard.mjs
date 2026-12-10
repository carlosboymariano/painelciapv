import fallbackData from "./data.json";
import { loadLive } from "./sync.mjs";
import { icon } from "./icons.mjs";
import {
  months,
  status,
  aggregate,
  companies,
  matchesUnit,
  ytdMonths,
} from "./model.mjs";
export function mountDashboard(root) {
  const lifetime = new AbortController();
  const $ = (id) => root.querySelector(`#${id}`);
  const ids = ["year", "month", "unit", "metric"];
  let data = fallbackData;
  const nf = new Intl.NumberFormat("pt-BR");
  const n = (v) => (v === null ? "—" : nf.format(v));
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const option = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  const unitLabel = (u) =>
    companies[u]?.label ?? (u === "all" ? "Todas as unidades" : u);
  const companyOptions = () =>
    Object.entries(companies)
      .map(([id, c]) => option(id, c.label))
      .join("");
  const periodLabel = (s) =>
    s.month === "ytd"
      ? "Acumulado de janeiro a " +
        (months[ytdMonths(s.year) - 1] ?? "nenhum mês")
      : s.month === "all"
        ? "Ano completo"
        : s.month;
  function state() {
    return {
      year: Number($("year").value),
      month: $("month").value,
      unit: $("unit").value,
      metric: Number($("metric").value),
    };
  }
  function result(
    s,
    m = s.metric === -1 ? 5 : s.metric,
    u = s.unit,
    month = s.month,
  ) {
    return aggregate(data, s.year, month, u, m);
  }
  function pct(r) {
    return r.value === null || !r.target
      ? "—"
      : Math.round((100 * r.value) / r.target) + "%";
  }
  function draw() {
    const s = state(),
      r = result(s),
      st = status(r.value, r.target),
      units = data.targets
        .filter((t) => t.year === s.year)
        .map((t) => t.unit)
        .filter((u) => matchesUnit(s.unit, u)),
      metric = s.metric === -1 ? "Todos" : data.metrics[s.metric],
      period = periodLabel(s);
    const params = new URLSearchParams({
      ano: s.year,
      mes: s.month,
      unidade: s.unit,
      indicador: metric,
    });
    history.replaceState(history.state, "", location.pathname + "?" + params);
    $("context").textContent = `${period} de ${s.year} · ${unitLabel(s.unit)}`;
    $("asof").textContent =
      "Base consultada em " +
      new Date(data.exportedAt).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        dateStyle: "short",
        timeStyle: "short",
      });
    $("kpis").innerHTML =
      `<article class="kpi"><div class="label">${icon("chart")}${esc((s.metric === -1 ? "P01001 · TOTAL" : metric).toUpperCase())} · REALIZADO</div><div class="big">${n(r.value)}</div><div class="sub">${r.value === null ? "Sem lançamento no período" : r.partial ? "Total parcial dos dados informados" : "Produção informada no período"}</div></article><article class="kpi"><div class="label">${icon("target")}META DO PERÍODO</div><div class="big">${n(r.target)}</div><div class="sub">${s.unit === "all" || companies[s.unit] ? "Soma das metas das unidades" : "Meta da unidade selecionada"}${s.month === "ytd" ? " · " + ytdMonths(s.year) + " meses (inclui o mês atual)" : s.month === "all" ? " · 12 meses" : ""}</div></article><article class="kpi" style="border-top-color:${st.color}"><div class="label">${icon("trend")}ATINGIMENTO</div><div class="big" style="color:${st.color}">${pct(r)}</div><div class="sub">${st.text}${r.partial ? " · dados parciais" : ""}</div></article><article class="kpi"><div class="label">${icon("check")}COBERTURA DOS LANÇAMENTOS</div><div class="big">${r.reported}<span style="font-size:20px;color:var(--muted)"> / ${r.expected}</span></div><div class="sub">${["all", "ytd"].includes(s.month) ? "Registros mensais" : "Unidades"} com ${esc(s.metric === -1 ? "P01001" : metric)} informado</div></article>`;
    $("ranktitle").textContent =
      s.metric === -1 ? "Todos os indicadores" : metric + " por unidade";
    const all =
      s.metric === -1
        ? data.metrics.map((m, i) => ({ unit: m, index: i, ...result(s, i) }))
        : units.map((u) => ({ unit: u, ...result(s, s.metric, u) }));
    all.sort(
      (a, b) =>
        (b.value === null ? -1 : b.value / (b.target || 1)) -
        (a.value === null ? -1 : a.value / (a.target || 1)),
    );
    const max = Math.max(
      1.25,
      ...all.map((x) => (x.value === null ? 0 : x.value / (x.target || 1))),
    );
    $("ranking").innerHTML = all
      .map((x) => {
        const st = status(x.value, x.target),
          v = x.value === null ? 0 : x.value / (x.target || 1);
        return `<button class="rankrow ${s.unit === x.unit ? "selected" : ""}" data-unit="${esc(x.unit)}" ${x.index !== undefined ? `data-metric="${x.index}"` : ""} aria-label="Ver ${esc(x.unit)}: ${n(x.value)} de ${n(x.target)}"><span class="unitname">${esc(x.unit)}</span><span class="track"><span class="pin" style="left:${100 / max}%"></span><span class="fill" style="display:block;width:${Math.min(100, (100 * v) / max)}%;background:${st.color}"></span></span><span class="ranknumbers" style="color:${st.color}">${x.value === null ? "s/i" : n(x.value)} <small>/ ${n(x.target)} · ${pct(x)}</small></span></button>`;
      })
      .join("");
    $("ranking")
      .querySelectorAll("button")
      .forEach(
        (b) =>
          (b.onclick = () => {
            if (b.dataset.metric !== undefined)
              $("metric").value = b.dataset.metric;
            else $("unit").value = b.dataset.unit;
            draw();
          }),
      );
    $("trendtitle").textContent =
      (s.metric === -1 ? "P01001 · produção total" : metric) + " mês a mês";
    root.querySelector(".chartgrid .panel:last-child .tag").textContent =
      s.year;
    const monthly = (
        s.month === "ytd" ? months.slice(0, ytdMonths(s.year)) : months
      ).map((m) => result(s, s.metric === -1 ? 5 : s.metric, s.unit, m)),
      maxY =
        Math.max(1, ...monthly.map((x) => Math.max(x.value ?? 0, x.target))) *
        1.2;
    const W = 600,
      H = 285,
      left = 38,
      top = 20,
      base = 235,
      h = 200,
      step = 45;
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.metric === -1 ? "P01001" : metric)} mensal em ${s.year}, realizado e meta"><title>${esc(s.metric === -1 ? "P01001" : metric)} mensal: realizado e meta</title>`;
    for (let i = 0; i <= 4; i++) {
      let val = (maxY * i) / 4,
        y = base - (h * i) / 4;
      svg += `<line x1="${left}" y1="${y}" x2="590" y2="${y}" stroke="var(--line)"/><text x="30" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${Math.round(val)}</text>`;
    }
    monthly.forEach((x, i) => {
      const xx = left + 8 + i * step,
        hh = (x.target / maxY) * h,
        vh = ((x.value ?? 0) / maxY) * h,
        st = status(x.value, x.target);
      svg += `<rect x="${xx + 17}" y="${base - hh}" width="13" height="${hh}" rx="2" fill="var(--target)"><title>${months[i]}: meta ${x.target}</title></rect>`;
      if (x.value !== null)
        svg += `<rect x="${xx}" y="${base - vh}" width="13" height="${Math.max(vh, 1)}" rx="2" fill="${st.color}"><title>${months[i]}: realizado ${x.value}; ${pct(x)}</title></rect><text x="${xx + 5}" y="${base - vh - 7}" text-anchor="middle" font-size="10" fill="${st.color}">${x.value}</text>`;
      else
        svg += `<text x="${xx + 5}" y="${base - 6}" text-anchor="middle" font-size="9" fill="var(--muted)">s/i</text>`;
      svg += `<text x="${xx + 13}" y="257" text-anchor="middle" font-size="10" fill="var(--muted)">${months[i].slice(0, 3)}</text>`;
    });
    svg += "</svg>";
    $("trend").innerHTML = svg;
    $("coverage").textContent =
      s.unit === "all" ? "Consolidado das unidades" : unitLabel(s.unit);
    $("metrics").innerHTML = data.metrics
      .map((m, i) => {
        const x = result(s, i),
          st = status(x.value, x.target);
        return `<button class="metriccard ${s.metric === -1 || i === s.metric ? "active" : ""}" data-metric="${i}" aria-label="Filtrar por ${esc(m)}"><h3>${esc(m)}</h3><div class="metricvalue">${n(x.value)} <small>/ ${n(x.target)}</small></div><div class="badge" style="background:${st.bg};color:${st.color}">${pct(x)} · ${st.text}</div><div class="sub" style="margin-top:8px">${x.reported}/${x.expected} registros informados</div></button>`;
      })
      .join("");
    $("metrics")
      .querySelectorAll("button")
      .forEach(
        (b) =>
          (b.onclick = () => {
            $("metric").value = b.dataset.metric;
            draw();
          }),
      );
    $("tablehead").innerHTML =
      '<tr><th scope="col">Unidade</th>' +
      data.metrics.map((m) => `<th scope="col">${esc(m)}</th>`).join("") +
      "</tr>";
    const tableunits = units;
    $("tablebody").innerHTML = tableunits
      .map(
        (u) =>
          '<tr><th scope="row">' +
          esc(u) +
          "</th>" +
          data.metrics
            .map((_, i) => {
              const x = result(s, i, u),
                st = status(x.value, x.target);
              return `<td><span class="cellinner" style="background:${st.bg};color:${st.color}"><strong>${x.value === null ? "s/i" : n(x.value)}</strong> <span style="font-size:10px">/ ${n(x.target)}</span><small>${pct(x)}${x.partial ? " · parcial" : ""}</small></span></td>`;
            })
            .join("") +
          "</tr>",
      )
      .join("");
  }
  function init() {
    const params = new URLSearchParams(location.search);
    const years = [...new Set(data.records.map((r) => r.year))].sort();
    $("year").innerHTML = years.map((y) => option(y, y)).join("");
    $("month").innerHTML =
      months.map((m) => option(m, m)).join("") +
      option("ytd", "Acumulado no ano (YTD)") +
      option("all", "Ano completo (12 meses)");
    $("unit").innerHTML =
      option("all", "Todas as unidades") +
      companyOptions() +
      [...new Set(data.targets.map((t) => t.unit))]
        .map((u) => option(u, u))
        .join("");
    $("metric").innerHTML =
      option(-1, "Todos") + data.metrics.map((m, i) => option(i, m)).join("");
    const mostRecent = data.records
      .filter((r) => r.values.some((v) => v !== null))
      .sort(
        (a, b) =>
          a.year - b.year || months.indexOf(a.month) - months.indexOf(b.month),
      )
      .at(-1);
    $("year").value = years.includes(Number(params.get("ano")))
      ? params.get("ano")
      : (mostRecent?.year ?? years.at(-1));
    $("month").value = [...months, "all", "ytd"].includes(params.get("mes"))
      ? params.get("mes")
      : (mostRecent?.month ?? months[0]);
    $("unit").value =
      companies[params.get("unidade")] ||
      data.targets.some((t) => t.unit === params.get("unidade"))
        ? params.get("unidade")
        : "all";
    $("metric").value =
      params.get("indicador") === "Todos"
        ? -1
        : data.metrics.includes(params.get("indicador"))
          ? data.metrics.indexOf(params.get("indicador"))
          : 5;
    for (const id of ids)
      $(id).addEventListener("change", draw, { signal: lifetime.signal });
    $("reset").onclick = () => {
      $("year").value = mostRecent?.year ?? years.at(-1);
      $("month").value = mostRecent?.month ?? months[0];
      $("unit").value = "all";
      $("metric").value = 5;
      draw();
    };
    draw();
    void refreshData();
  }
  $("csv").onclick = () => {
    if (!data) return;
    const s = state(),
      units = data.targets
        .filter((t) => t.year === s.year && matchesUnit(s.unit, t.unit))
        .map((t) => t.unit);
    const rows = [
      [
        "Ano",
        "Período",
        "Unidade",
        "Indicador",
        "Realizado",
        "Meta",
        "Atingimento",
        "Registros informados",
        "Registros esperados",
      ],
    ];
    for (const u of units)
      for (let i = 0; i < 6; i++) {
        const r = result(s, i, u);
        rows.push([
          s.year,
          periodLabel(s),
          u,
          data.metrics[i],
          r.value ?? "",
          r.target,
          pct(r),
          r.reported,
          r.expected,
        ]);
      }
    const csv =
        "\uFEFF" +
        rows
          .map((r) =>
            r.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(";"),
          )
          .join("\r\n"),
      url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = `metricas-6bbm-${s.year}-${s.month}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  for (const [id, name] of [
    ["csv", "download"],
    ["reset", "reset"],
  ])
    if (!$(id).querySelector(".icon"))
      $(id).insertAdjacentHTML("afterbegin", icon(name));
  for (const [id, name] of [
    ["year", "calendar"],
    ["month", "calendar"],
    ["unit", "unit"],
    ["metric", "chart"],
  ])
    if (!$(id).parentElement.querySelector(".icon"))
      $(id).parentElement.insertAdjacentHTML("afterbegin", icon(name));
  for (const [selector, name] of [
    ["#ranktitle", "unit"],
    ["#trendtitle", "trend"],
  ]) {
    const label = root
      .querySelector(selector)
      .parentElement.querySelector(".eyebrow");
    if (!label.querySelector(".icon"))
      label.insertAdjacentHTML("afterbegin", icon(name));
  }
  const chartBackdrop = $("chartbackdrop");
  function setChartExpanded(panel, expanded) {
    const button = panel.querySelector(".expand-chart");
    panel.classList.toggle("is-expanded", expanded);
    panel.setAttribute("role", expanded ? "dialog" : "region");
    if (expanded) panel.setAttribute("aria-modal", "true");
    else panel.removeAttribute("aria-modal");
    button.setAttribute("aria-expanded", String(expanded));
    button.title =
      (expanded ? "Reduzir" : "Expandir") +
      " " +
      (button.dataset.expand === "ranking"
        ? "gráfico de desempenho por unidade"
        : "gráfico de produção mensal");
    button.innerHTML = `${icon(expanded ? "collapse" : "expand")}<span class="expand-label">${expanded ? "Reduzir" : "Expandir"}</span>`;
    chartBackdrop.hidden = !expanded;
    root.classList.toggle("chart-expanded", expanded);
  }
  root.querySelectorAll(".expand-chart").forEach((button) => {
    const panel = button.closest(".chart-panel");
    button.innerHTML = `${icon("expand")}<span class="expand-label">Expandir</span>`;
    button.addEventListener(
      "click",
      () => setChartExpanded(panel, !panel.classList.contains("is-expanded")),
      { signal: lifetime.signal },
    );
  });
  chartBackdrop.addEventListener(
    "click",
    () => {
      const panel = root.querySelector(".chart-panel.is-expanded");
      if (panel) {
        const button = panel.querySelector(".expand-chart");
        setChartExpanded(panel, false);
        button.focus();
      }
    },
    { signal: lifetime.signal },
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        const panel = root.querySelector(".chart-panel.is-expanded");
        if (panel) {
          const button = panel.querySelector(".expand-chart");
          setChartExpanded(panel, false);
          button.focus();
        }
      }
    },
    { signal: lifetime.signal },
  );
  let syncing = false;
  async function refreshData() {
    if (syncing) return;
    syncing = true;
    try {
      const next = await loadLive(lifetime.signal);
      if (!next || lifetime.signal.aborted) return;
      const selected = state();
      data = next;
      const years = data.years;
      $("year").innerHTML = years.map((y) => option(y, y)).join("");
      $("year").value = years.includes(selected.year)
        ? selected.year
        : years.at(-1);
      const units = [
        ...new Set(
          data.targets
            .filter((t) => t.year === Number($("year").value))
            .map((t) => t.unit),
        ),
      ];
      $("unit").innerHTML =
        option("all", "Todas as unidades") +
        companyOptions() +
        units.map((u) => option(u, u)).join("");
      $("unit").value =
        companies[selected.unit] || units.includes(selected.unit)
          ? selected.unit
          : "all";
      draw();
    } catch {
      // A próxima consulta mantém as tentativas e os últimos dados disponíveis continuam visíveis.
    } finally {
      syncing = false;
    }
  }
  const refreshVisible = () => {
    if (!document.hidden) void refreshData();
  };
  const interval = window.setInterval(refreshVisible, 60000);
  document.addEventListener("visibilitychange", refreshVisible, {
    signal: lifetime.signal,
  });
  init();

  return () => {
    lifetime.abort();
    window.clearInterval(interval);
    root.classList.remove("chart-expanded");
  };
}
