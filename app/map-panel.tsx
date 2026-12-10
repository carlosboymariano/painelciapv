"use client";

import { attachHeat, heatZoom } from "@/lib/map-heat";
import { groupInspections, groupProcesses, type InspectionGroup } from "@/lib/inspection-groups";
import { useEffect, useRef, useState } from "react";
import type { Marker } from "leaflet";
import type { Inspection } from "./types";

type InspectionPoint = { key: string; position: [number, number]; locations: InspectionGroup[] };

const detailZoom = 17;

export function MapPanel({
  inspections,
  view = "coverage",
  selectedId,
  onSelect,
  showTerritories = true,
  territoryUnit = "all",
  territoryView = 0,
}: {
  inspections: Inspection[];
  view?: string;
  selectedId: number | null;
  onSelect: (id: number) => void;
  showTerritories?: boolean;
  territoryUnit?: string;
  territoryView?: number;
}) {
  const [ready, setReady] = useState(false);
  const [territories, setTerritories] = useState<GeoJSON.FeatureCollection | null>(null);
  const [territoryError, setTerritoryError] = useState(false);
  const territoryRef = useRef<import("leaflet").GeoJSON | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const selectedRef = useRef<number | null>(selectedId);
  const revealSelectionRef = useRef<() => void>(null);

  useEffect(() => {
    let active = true;
    async function setup() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;
      const map = L.map(containerRef.current, {
        zoomControl: false,
        attributionControl: true,
      }).setView([-18.8529, -41.9494], 13);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);
      map.createPane("territories");
      map.getPane("territories")!.style.zIndex = "350";
      map.getPane("territories")!.style.pointerEvents = "none";
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      setReady(true);
    }
    void setup();

    return () => {
      active = false;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!showTerritories || territories) return;
    const controller = new AbortController();
    setTerritoryError(false);
    fetch("/territories.geojson", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("territories unavailable");
      setTerritories(await response.json() as GeoJSON.FeatureCollection);
    }).catch(() => { if (!controller.signal.aborted) setTerritoryError(true); });
    return () => controller.abort();
  }, [showTerritories, territories]);

  useEffect(() => {
    let active = true;
    void import("leaflet").then(L => {
      const map = mapRef.current;
      if (!active || !ready || !map) return;
      territoryRef.current?.remove(); territoryRef.current = null;
      if (!showTerritories || !territories) return;
      const selected: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: territories.features.filter(f => territoryUnit === "all" || f.properties?.unitId === territoryUnit) };
      const layer = L.geoJSON(selected, {
        pane: "territories",
        attribution: "Limites: IBGE",
        style: f => ({ color: f?.properties?.color || "#657277", fillColor: f?.properties?.color || "#657277", weight: 1.5, opacity: 0.8, fillOpacity: 0.22 }),
        interactive: false,
        bubblingMouseEvents: false,
      }).addTo(map);
      territoryRef.current = layer;
      if (layer.getBounds().isValid()) map.fitBounds(layer.getBounds(), { padding: [24,24], maxZoom: 11 });
    });
    return () => { active = false; };
  }, [ready, territories, showTerritories, territoryUnit, territoryView]);


  useEffect(() => {
    selectedRef.current = selectedId;
    revealSelectionRef.current?.();
  }, [selectedId]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    let dispose: (() => void) | undefined;
    async function renderMarkers() {
      const L = await import("leaflet");
      if (!active || !mapRef.current || !layerRef.current) return;
      const map = mapRef.current;
      const layer = layerRef.current;

      const pointsByCoordinate = new Map<string, InspectionPoint>();
      const pointsByInspection = new Map<number, InspectionPoint>();
      for (const group of groupInspections(inspections)) {
        const { latitude, longitude } = group.point ?? {};
        if (typeof latitude !== "number" || typeof longitude !== "number") continue;
        const key = `${latitude},${longitude}`;
        const point = pointsByCoordinate.get(key) ?? { key, position: [latitude, longitude], locations: [] };
        point.locations.push(group);
        pointsByCoordinate.set(key, point);
        for (const visit of group.items) pointsByInspection.set(visit.id, point);
      }
      const points = [...pointsByCoordinate.values()];
      const positions = points.map(point => point.position);
      const coverage = view === "coverage";
      const disposeHeat = coverage ? undefined : attachHeat(map, L, positions, view === "cited" ? "#c63838" : "#17834d");

      function makePointMarker({ position, locations }: InspectionPoint) {
        const sharedPoint = locations.length > 1;
        const count = locations.reduce((total, group) => total + group.items.length, 0);
        const status = locations[0].latest.status;
        const sameStatus = locations.every(group => group.latest.status === status);
        const statusClass = !sameStatus ? " is-mixed" : status === "Liberada" ? " is-liberada" : status === "Autuada" ? " is-autuada" : "";
        const countClass = count > 1 ? ` is-count${count > 9 ? " is-count-wide" : ""}` : "";
        const size = count > 9 ? 26 : count > 1 ? 22 : 18;
        const label = sharedPoint
          ? `${locations.length} locais · ${count} vistorias neste ponto`
          : `${locations[0].latest.placeName} · ${count} ${count === 1 ? "vistoria" : "vistorias"}`;
        const icon = L.divIcon({
          className: "inspection-marker-shell inspection-marker-shell--point",
          html: `<span class="inspection-marker is-point${countClass}${statusClass}">${count > 1 ? count : "<span></span>"}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -size / 2],
        });

        const marker = L.marker(position, { icon, title: label, alt: label });
        marker.bindPopup(() => {
          const selected = selectedRef.current;
          const popup = document.createElement("div");
          if (sharedPoint) {
            popup.className = "inspection-shared-popup";
            popup.innerHTML = `<strong>${label}</strong>${locations.map(group => {
              const expanded = group.items.some(visit => visit.id === selected);
              return `<details class="inspection-popup-location"${expanded ? " open" : ""}><summary>${escapeHtml(group.latest.placeName)}</summary>${locationPopup(group, selected, true)}</details>`;
            }).join("")}`;
            popup.addEventListener("click", event => {
              const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-inspection-id]");
              if (button) onSelect(Number(button.dataset.inspectionId));
            });
          } else {
            popup.innerHTML = locationPopup(locations[0], selected, false);
          }
          return popup;
        }, { maxWidth: 310, maxHeight: 320 });
        if (!sharedPoint) marker.on("click", () => onSelect(locations[0].latest.id));
        marker.on("add", () => marker.getElement()?.setAttribute("aria-label", label));
        return marker;
      }

      const visibleMarkers = new Map<string, Marker>();
      let highlighted: Marker | undefined;

      function updateHighlight() {
        highlighted?.getElement()?.querySelector(".inspection-marker")?.classList.remove("is-selected");
        const point = pointsByInspection.get(selectedRef.current ?? -1);
        highlighted = point ? visibleMarkers.get(point.key) : undefined;
        const element = highlighted?.getElement();
        element?.querySelector(".inspection-marker")?.classList.add("is-selected");
        highlighted?.getPopup()?.getElement()?.querySelectorAll<HTMLElement>("button[data-inspection-id]").forEach(button => {
          button.setAttribute("aria-pressed", String(Number(button.dataset.inspectionId) === selectedRef.current));
        });
      }

      function updateMarkers() {
        const bounds = map.getBounds().pad(0.15);
        const visible = new Set<string>();
        if (coverage || heatZoom(map.getZoom()).pointOpacity > 0) {
          for (const point of points) {
            if (!bounds.contains(point.position)) continue;
            visible.add(point.key);
            if (visibleMarkers.has(point.key)) continue;
            visibleMarkers.set(point.key, makePointMarker(point).addTo(layer));
          }
        }
        for (const [key, marker] of visibleMarkers) {
          if (visible.has(key)) continue;
          layer.removeLayer(marker);
          visibleMarkers.delete(key);
        }
        updateHighlight();
      }

      revealSelectionRef.current = () => {
        const point = pointsByInspection.get(selectedRef.current ?? -1);
        if (point && !visibleMarkers.has(point.key)) {
          map.setView(point.position, Math.max(detailZoom, map.getZoom()), { animate: false });
          updateMarkers();
        }
        updateHighlight();
        if (!point) map.closePopup();
        else if (highlighted && !highlighted.isPopupOpen()) highlighted.openPopup();
      };
      const selectedPoint = pointsByInspection.get(selectedRef.current ?? -1);
      if (selectedPoint) map.setView(selectedPoint.position, detailZoom, { animate: false });
      else if (positions.length) map.fitBounds(positions, { padding: [48, 48], maxZoom: coverage ? 15 : 12 });
      updateMarkers();
      revealSelectionRef.current();
      map.on("moveend", updateMarkers);
      dispose = () => {
        revealSelectionRef.current = null;
        map.off("moveend", updateMarkers);
        disposeHeat?.();
        layer.clearLayers();
      };
    }
    void renderMarkers();
    return () => { active = false; dispose?.(); };
  }, [inspections, onSelect, ready, view]);

  return (
    <><div
      ref={containerRef}
      className="h-full min-h-[430px] w-full"
      aria-label="Mapa das vistorias"
    />{territoryError && showTerritories ? <div role="status" className="absolute top-3 left-3 z-10 rounded-lg bg-card p-3 text-sm shadow">Não foi possível carregar as áreas territoriais. Recarregue a página.</div> : null}</>
  );
}

function locationPopup(group: InspectionGroup, selectedId: number | null, sharedPoint: boolean) {
  const { latest, point, items } = group;
  const visits = groupProcesses(items).map(([paf, records]) => {
    const list = records.map((visit) => {
      const label = `<b>${escapeHtml(visit.inspectionType)}${visit.accessoryCode ? ` · ${escapeHtml(visit.accessoryCode)}` : ""}</b><br>${formatDate(visit.inspectedAt)} · ${escapeHtml(visit.status || "Sem classificação")}`;
      return sharedPoint
        ? `<button type="button" class="inspection-popup-visit" data-inspection-id="${visit.id}" aria-pressed="${visit.id === selectedId}">${label}</button>`
        : `<p style="margin:6px 0">${label}</p>`;
    }).join("");
    return `<div class="inspection-popup-process"><strong>${escapeHtml(paf)}${sharedPoint ? "" : ` · ${escapeHtml(latest.placeName)}`}</strong>${list}</div>`;
  }).join("");
  const address = `${escapeHtml(latest.address)}${point?.notes.includes("[Localização aproximada]") ? "<br><small>Localização aproximada</small>" : ""}<br><small>${items.length} vistoria(s) · situação mais recente: ${escapeHtml(latest.status || "Sem classificação")}</small>`;

  return sharedPoint
    ? `<div class="inspection-popup-address">${address}</div>${visits}`
    : `<strong>${escapeHtml(latest.placeName)}</strong><br>${address}<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Expandir processos e vistorias</summary>${visits}</details>`;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (char) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    };
    return map[char];
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );
}
