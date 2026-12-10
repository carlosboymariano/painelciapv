"use client";

import { useEffect, useRef } from "react";
import { mountDashboard } from "./dashboard.mjs";
import "./metrics.css";

const filters = [
  { id: "year", label: "Ano" },
  { id: "month", label: "Período" },
  { id: "unit", label: "Unidade" },
  { id: "metric", label: "Indicador" },
];

const bands = [
  { color: "var(--status-low)", label: "0–49%" },
  { color: "var(--status-below)", label: "50–79%" },
  { color: "var(--status-near)", label: "80–99%" },
  { color: "var(--status-met)", label: "100%" },
  { color: "var(--status-above)", label: "Acima de 100%" },
  { color: "var(--status-none)", label: "Sem informação ou sem meta" },
];

export function MetricsDashboard() {
  const dashboard = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (dashboard.current) return mountDashboard(dashboard.current);
  }, []);

  return (
    <div ref={dashboard} className="metrics-dashboard w-full flex-1">
      <h2 className="metrics-title">Indicadores de prevenção</h2>

      <section className="filters" aria-label="Filtros do painel">
        {filters.map(({ id, label }) => (
          <label key={id}>
            {label}
            <select id={id} />
          </label>
        ))}
        <button type="button" id="reset" className="button secondary">
          Limpar filtros
        </button>
      </section>

      <div className="context">
        <h2 id="context">Carregando indicadores…</h2>
        <span id="asof" />
      </div>
      <section id="kpis" className="kpis" aria-label="Resumo gerencial" />

      <div className="legend" aria-label="Legenda de desempenho">
        <strong>Em relação à meta</strong>
        {bands.map(({ color, label }) => (
          <span key={label}>
            <i style={{ backgroundColor: color }} />
            {label}
          </span>
        ))}
      </div>

      <div className="chartgrid">
        <article
          className="panel chart-panel"
          role="region"
          aria-labelledby="ranktitle"
        >
          <div className="panelhead">
            <div>
              <div className="eyebrow">Comparativo</div>
              <h2 id="ranktitle">Desempenho por unidade</h2>
            </div>
            <div className="paneltools">
              <span className="tag">Realizado / meta</span>
              <button
                type="button"
                className="button secondary expand-chart"
                data-expand="ranking"
                aria-expanded="false"
                aria-controls="ranking"
              >
                Expandir
              </button>
            </div>
          </div>
          <p className="muted">
            Selecione uma unidade para detalhar seus indicadores.
          </p>
          <div id="ranking" />
        </article>

        <article
          className="panel chart-panel"
          role="region"
          aria-labelledby="trendtitle"
        >
          <div className="panelhead">
            <div>
              <div className="eyebrow">Evolução no ano</div>
              <h2 id="trendtitle">Produção mensal</h2>
            </div>
            <div className="paneltools">
              <span className="tag" />
              <button
                type="button"
                className="button secondary expand-chart"
                data-expand="trend"
                aria-expanded="false"
                aria-controls="trend"
              >
                Expandir
              </button>
            </div>
          </div>
          <div className="chartkey">
            <span>
              <i className="actual" />
              Realizado
            </span>
            <span>
              <i className="target" />
              Meta
            </span>
          </div>
          <div id="trend" />
          <p className="muted">
            No gráfico, “s/i” indica mês sem lançamento. O acumulado no ano
            inclui os meses até o mês atual.
          </p>
        </article>
      </div>

      <section className="panel">
        <div className="panelhead">
          <h2>Resultados do período</h2>
          <span id="coverage" className="tag" />
        </div>
        <p className="muted">
          P01001 mede o total. Os demais indicadores são recortes desse total.
        </p>
        <div id="metrics" className="metricgrid" />
      </section>

      <section className="panel">
        <div className="panelhead">
          <h2>Unidades e indicadores</h2>
          <button type="button" id="csv" className="button secondary">
            Baixar CSV
          </button>
        </div>
        <div className="tablescroll">
          <table>
            <caption className="sr-only">
              Resultados por unidade, com metas e percentuais
            </caption>
            <thead id="tablehead" />
            <tbody id="tablebody" />
          </table>
        </div>
      </section>

      <div id="chartbackdrop" className="chart-backdrop" hidden />
    </div>
  );
}
