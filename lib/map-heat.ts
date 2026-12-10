import type * as Leaflet from "leaflet";

export const heatZoom = (zoom: number) => ({
  radius: Math.max(3, Math.min(20, 4 + (zoom - 7) * 1.6)),
  heatOpacity: 0.62,
  pointOpacity: zoom >= 17 ? 1 : 0,
});

type HeatCell = { x: number; y: number; count: number };

export function attachHeat(
  map: Leaflet.Map,
  L: typeof Leaflet,
  points: [number, number][],
  color: string,
) {
  const canvas = L.DomUtil.create("canvas", "inspection-heat-map");
  canvas.style.pointerEvents = "none";
  canvas.style.position = "absolute";
  canvas.setAttribute("aria-hidden", "true");
  map.getPane("overlayPane")!.appendChild(canvas);

  let frame = 0;
  let disposed = false;
  const draw = () => {
    frame = 0;
    if (disposed) return;

    const size = map.getSize();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { radius, heatOpacity } = heatZoom(map.getZoom());
    L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]));
    canvas.style.width = `${size.x}px`;
    canvas.style.height = `${size.y}px`;
    canvas.style.opacity = String(heatOpacity);
    canvas.width = Math.round(size.x * ratio);
    canvas.height = Math.round(size.y * ratio);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);

    // Merge only the heat of points too close to distinguish at this zoom.
    // Anchor cells to the world so panning does not change the groups.
    const origin = map.getPixelBounds().min!;
    const cellSize = Math.max(2, radius * 0.8);
    const cells = new Map<string, HeatCell>();
    for (const coordinates of points) {
      const { x, y } = map.latLngToContainerPoint(coordinates);
      if (x < -2 * radius || y < -2 * radius || x > size.x + 2 * radius || y > size.y + 2 * radius) continue;
      const key = `${Math.floor((x + origin.x) / cellSize)},${Math.floor((y + origin.y) / cellSize)}`;
      const cell = cells.get(key);
      if (cell) {
        cell.x += x;
        cell.y += y;
        cell.count++;
      } else {
        cells.set(key, { x, y, count: 1 });
      }
    }

    for (const cell of cells.values()) {
      const x = cell.x / cell.count;
      const y = cell.y / cell.count;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.45, `${color}66`);
      gradient.addColorStop(1, `${color}00`);
      ctx.globalAlpha = Math.min(0.92, 0.60 + 0.12 * Math.log2(cell.count));
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  map.on("move zoom resize", schedule);
  draw();

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    map.off("move zoom resize", schedule);
    canvas.remove();
  };
}
