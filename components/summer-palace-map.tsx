import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import {
  islands,
  longCorridor,
  seventeenArchBridge,
  walkPaths,
  water,
} from "@/scenes/summer-palace/config/layout";
import { waypoints, type WaypointId } from "@/scenes/summer-palace/config/waypoints";
import { Icon } from "./icons";
import type { MapProps } from "./tour-dialog";

const baseX = -1180;
const baseY = -1120;
const baseW = 2020;
const baseH = 2480;
const centerX = baseX + baseW / 2;
const centerY = baseY + baseH / 2;

const mapLabels: readonly [WaypointId, number, number][] = [
  ["zhichun", 76, 26],
  ["yunhui", 0, 108],
  ["paiyun", 86, 22],
  ["foxiang", -82, 16],
  ["zhihui", 0, -76],
  ["corridor", 76, -34],
  ["marbleBoat", -78, 22],
  ["eastShore", 74, 24],
];

export function SummerPalaceMap({ visit, marker, locate, current, hovered, onHover }: MapProps<WaypointId>) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  function clampPan(x: number, y: number, z: number) {
    const maxX = (baseW * (z - 1)) / (2 * z);
    const maxY = (baseH * (z - 1)) / (2 * z);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  function adjustZoom(factor: number) {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(6, prev * factor));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  }

  function focusPlayer() {
    const { x, z } = locate();
    const targetZoom = zoom > 2.2 ? 1 : 3.2;
    setZoom(targetZoom);
    if (targetZoom === 1) setPan({ x: 0, y: 0 });
    else setPan(clampPan(centerX - x, centerY - z, targetZoom));
  }

  function handleWheel(e: WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 1.25 : 0.8);
  }

  function handlePointerDown(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || zoom <= 1.01) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false };
  }

  function handlePointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!drag.current || !svgRef.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (Math.hypot(dx, dy) > 4) drag.current.moved = true;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = baseW / (rect.width * zoom);
    const scaleY = baseH / (rect.height * zoom);
    setPan(clampPan(drag.current.px + dx * scaleX, drag.current.py + dy * scaleY, zoom));
  }

  function handlePointerUp() {
    drag.current = null;
  }

  const scaleMeters = zoom >= 3.6 ? 100 : zoom >= 1.8 ? 250 : 500;
  const barWidth = Math.min(720, scaleMeters * zoom);

  return (
    <div className="map-stage">
      <svg
        ref={svgRef}
        className={`route${zoom > 1.01 ? " pannable" : ""}`}
        viewBox={`${baseX} ${baseY} ${baseW} ${baseH}`}
        aria-label="颐和园全园游览路线图"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <defs>
          <linearGradient id="kunmingWater" x1=".15" y1="0" x2=".85" y2="1">
            <stop stopColor="#1b343b" />
            <stop offset="1" stopColor="#102229" />
          </linearGradient>
        </defs>
        <g transform={`translate(${centerX} ${centerY}) scale(${zoom}) translate(${pan.x - centerX} ${pan.y - centerY})`}>
          <rect x={baseX - 900} y={baseY - 900} width={baseW + 1800} height={baseH + 1800} fill="#1b211e" />
          {/* Water bodies: Kunming Lake, South Basin, West Lake, Back Lake & Xiequyuan Pond */}
          {[
            water.kunmingNorth,
            water.kunmingSouth,
            water.westLake,
            water.farmingCove,
            water.backLakeWest,
            water.suzhouCanal,
            water.backLakeEast,
            water.xiequPond,
          ].map((poly, i) => (
            <polygon
              key={i}
              points={poly.join(" ")}
              fill="url(#kunmingWater)"
              stroke="#4c5f56"
              strokeWidth={22 / Math.sqrt(zoom)}
              strokeLinejoin="round"
            />
          ))}
          {/* Islands & West Causeway */}
          {[islands.zhichun, islands.zhichunWest, islands.suzhouIslet, ...islands.westCauseway].map((ring, i) => (
            <polygon
              key={i}
              points={ring.join(" ")}
              fill="#252f29"
              stroke="#5b7064"
              strokeWidth={14 / Math.sqrt(zoom)}
            />
          ))}
          {/* Walkable routes & Seventeen-Arch Bridge outline */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {walkPaths.map(({ points, kind }, i) => (
              <polyline
                key={i}
                points={points.join(" ")}
                stroke={kind === "corridor" ? "#e5caa0" : kind === "stair" ? "#d9a773" : "#d8ccb4"}
                strokeOpacity={kind === "corridor" ? 0.95 : 0.78}
                strokeWidth={(kind === "corridor" ? 16 : 11) / Math.sqrt(zoom)}
              />
            ))}
            <polyline
              points={longCorridor.join(" ")}
              stroke="#c96b4b"
              strokeOpacity="0.45"
              strokeWidth={7 / Math.sqrt(zoom)}
            />
            <polyline
              points={seventeenArchBridge.join(" ")}
              stroke="#9da8a3"
              strokeDasharray="16 14"
              strokeWidth={10 / Math.sqrt(zoom)}
            />
          </g>
          {/* Geographic captions */}
          <g fontSize={62 / Math.sqrt(zoom)} fill="#95a8a3" opacity="0.54" textAnchor="middle">
            <text x="60" y="-120">
              昆 明 湖
            </text>
            <text x="-8" y="-760" fill="#c7bfb0">
              万 寿 山
            </text>
            <text x="-790" y="130" opacity="0.46">
              西 湖
            </text>
            <text x="200" y="540" opacity="0.46">
              南 湖
            </text>
          </g>
          {/* Viewpoint markers synced with list */}
          {mapLabels.map(([id, dx, dz]) => {
            const { x, z, name } = waypoints[id];
            const active = hovered === id || current === id;
            const s = 1 / zoom;
            return (
              <g
                key={id}
                className={`map-item${active ? " is-active" : ""}`}
                transform={`translate(${x} ${z}) scale(${s})`}
                onPointerEnter={() => onHover(id)}
                onPointerLeave={() => onHover(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (drag.current?.moved) return;
                  visit(id);
                }}
              >
                <circle r="76" fill="transparent" />
                {active && <circle r="56" fill="none" stroke="#c96b4b" strokeWidth="10" opacity="0.76" />}
                <circle
                  r={active ? 34 : 28}
                  fill={active ? "#c96b4b" : "#f4f1ea"}
                  stroke="#111514"
                  strokeWidth="8"
                />
                <text
                  x={dx}
                  y={dz}
                  textAnchor={dx < 0 ? "end" : dx > 0 ? "start" : "middle"}
                  fontSize="66"
                  fontWeight={active ? 600 : 450}
                  fill={active ? "#f4f1ea" : "#d8d4ca"}
                  stroke="#101819"
                  paintOrder="stroke"
                  strokeWidth="16"
                  strokeLinejoin="round"
                >
                  {name}
                </text>
              </g>
            );
          })}
          <g className="you" ref={marker}>
            <g transform={`scale(${1 / zoom})`}>
              <circle r="48" fill="#c96b4b" stroke="#f4f1ea" strokeWidth="8" />
              <path d="M0-35 24 25 0 14-24 25Z" fill="#f4f1ea" />
            </g>
          </g>
        </g>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          <text x={baseX + 70} y={baseY + baseH - 54} fontSize="54" fill="#8d9692">
            © OpenStreetMap contributors
          </text>
        </a>
        <g fontSize="58" fill="#a8a49c" textAnchor="middle" pointerEvents="none">
          <text x={baseX + baseW - 140} y={baseY + 135}>
            N
          </text>
          <path d={`M${baseX + baseW - 140} ${baseY + 175}l-28 96 28-24 28 24Z`} fill="#d8d4ca" />
          <path
            d={`M${baseX + baseW - 100 - barWidth} ${baseY + baseH - 120}v30h${barWidth}v-30`}
            stroke="#a8a49c"
            strokeWidth="8"
            fill="none"
          />
          <text x={baseX + baseW - 100 - barWidth / 2} y={baseY + baseH - 42}>
            {scaleMeters} 米
          </text>
        </g>
      </svg>
      <div className="map-controls" aria-label="地图缩放控制">
        <button type="button" onClick={() => adjustZoom(1.45)} aria-label="放大地图" title="放大">
          <Icon name="plus" size={14} />
        </button>
        <button type="button" onClick={() => adjustZoom(1 / 1.45)} disabled={zoom <= 1.01} aria-label="缩小地图" title="缩小">
          <Icon name="minus" size={14} />
        </button>
        <button
          type="button"
          onClick={focusPlayer}
          aria-label={zoom > 2.2 ? "显示全园" : "定位当前位置"}
          title={zoom > 2.2 ? "显示全园" : "定位当前位置"}
        >
          <Icon name="locate" size={14} />
        </button>
      </div>
    </div>
  );
}
