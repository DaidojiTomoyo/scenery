import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { coast, islands, suBridges, trails } from "@/scenes/west-lake/config/geography";
import { mapLabels, waypoints, type WaypointId } from "@/scenes/west-lake/config/waypoints";
import { Icon } from "./icons";
import type { MapProps } from "./tour-dialog";

const baseX = -1160;
const baseY = -2140;
const baseW = 3540;
const baseH = 3990;
const centerX = baseX + baseW / 2;
const centerY = baseY + baseH / 2;

export function LakeMap({ visit, marker, locate, current, hovered, onHover }: MapProps<WaypointId>) {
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
      const next = Math.max(1, Math.min(4.8, prev * factor));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  }

  function focusPlayer() {
    const { x, z } = locate();
    const targetZoom = zoom > 2.2 ? 1 : 2.8;
    setZoom(targetZoom);
    if (targetZoom === 1) setPan({ x: 0, y: 0 });
    else setPan(clampPan(centerX - x, centerY - z, targetZoom));
  }

  function handleWheel(e: WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 1.24 : 0.8);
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

  const scaleMeters = zoom >= 3.2 ? 150 : zoom >= 1.8 ? 250 : 500;
  const barWidth = scaleMeters * zoom;

  return (
    <div className="map-stage">
      <svg
        ref={svgRef}
        className={`route${zoom > 1.01 ? " pannable" : ""}`}
        viewBox={`${baseX} ${baseY} ${baseW} ${baseH}`}
        aria-label="西湖全湖游览路线图"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <defs>
          <linearGradient id="westLakeWater" x1=".15" y1="0" x2=".85" y2="1">
            <stop stopColor="#1b343b" />
            <stop offset="1" stopColor="#102229" />
          </linearGradient>
        </defs>
        <g transform={`translate(${centerX} ${centerY}) scale(${zoom}) translate(${pan.x - centerX} ${pan.y - centerY})`}>
          <rect x={baseX - 1000} y={baseY - 1000} width={baseW + 2000} height={baseH + 2000} fill="#1b211e" />
          <polygon
            points={coast.join(" ")}
            fill="url(#westLakeWater)"
            stroke="#4c5f56"
            strokeWidth={44 / Math.sqrt(zoom)}
            strokeLinejoin="round"
          />
          {islands.map((ring, i) => (
            <polygon
              key={i}
              points={ring.join(" ")}
              fill={i === 1 ? "none" : "#252f29"}
              stroke="#5b7064"
              strokeWidth={22 / Math.sqrt(zoom)}
            />
          ))}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {trails.map(({ points, kind }, i) => (
              <polyline
                key={i}
                points={points.join(" ")}
                stroke={kind === "shore" ? "#b7ae9c" : "#ded3bc"}
                strokeOpacity={kind === "shore" ? 0.55 : 0.85}
                strokeWidth={(kind === "bai" || kind === "su" ? 22 : 11) / Math.sqrt(zoom)}
              />
            ))}
            <path
              d="M940 -1570V-1840L995 -1870M940 -1840H896"
              stroke="#ded3bc"
              strokeOpacity="0.72"
              strokeDasharray="24 18"
              strokeWidth={14 / Math.sqrt(zoom)}
            />
            <path d="M0 -1420V1340M1495 -1300H1525" stroke="#ded3bc" strokeWidth={20 / Math.sqrt(zoom)} />
            {suBridges.map((z) => (
              <path key={z} d={`M-26 ${z}h52`} strokeWidth={24 / Math.sqrt(zoom)} stroke="#c96b4b" />
            ))}
          </g>
          <g fontSize={88 / Math.sqrt(zoom)} fill="#95a8a3" opacity="0.52" textAnchor="middle">
            <text x="-335" y="490">
              西里湖
            </text>
            <text x="1300" y="298">
              外 西 湖
            </text>
            <text x="115" y="-760" fill="#c7bfb0">
              苏
              <tspan x="115" dy={112 / Math.sqrt(zoom)}>
                堤
              </tspan>
            </text>
            <text x="1130" y="-1140" fill="#c7bfb0">
              白 堤
            </text>
          </g>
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
                <circle r="120" fill="transparent" />
                {active && <circle r="86" fill="none" stroke="#c96b4b" strokeWidth="14" opacity="0.72" />}
                <circle
                  r={active ? 54 : 44}
                  fill={active ? "#c96b4b" : "#f4f1ea"}
                  stroke="#111514"
                  strokeWidth="12"
                />
                <text
                  x={dx}
                  y={dz}
                  textAnchor={dx < 0 ? "end" : dx > 0 ? "start" : "middle"}
                  fontSize="106"
                  fontWeight={active ? 600 : 450}
                  fill={active ? "#f4f1ea" : "#d8d4ca"}
                  stroke="#101819"
                  paintOrder="stroke"
                  strokeWidth="26"
                  strokeLinejoin="round"
                >
                  {name}
                </text>
              </g>
            );
          })}
          <g className="you" ref={marker}>
            <g transform={`scale(${1 / zoom})`}>
              <circle r="76" fill="#c96b4b" stroke="#f4f1ea" strokeWidth="12" />
              <path d="M0-54 38 40 0 22-38 40Z" fill="#f4f1ea" />
            </g>
          </g>
        </g>
        <g fontSize="82" fill="#a8a49c" textAnchor="middle" pointerEvents="none">
          <text x="2190" y="-1900">
            N
          </text>
          <path d="M2190 -1835l-38 130 38-32 38 32Z" fill="#d8d4ca" />
          <path
            d={`M-930 1565v42h${Math.min(1100, barWidth)}v-42`}
            stroke="#a8a49c"
            strokeWidth="12"
            fill="none"
          />
          <text x={-930 + Math.min(1100, barWidth) / 2} y="1728">
            {scaleMeters} 米
          </text>
        </g>
      </svg>
      <div className="map-controls" aria-label="地图缩放控制">
        <button type="button" onClick={() => adjustZoom(1.4)} aria-label="放大地图" title="放大">
          <Icon name="plus" size={14} />
        </button>
        <button type="button" onClick={() => adjustZoom(1 / 1.4)} disabled={zoom <= 1.01} aria-label="缩小地图" title="缩小">
          <Icon name="minus" size={14} />
        </button>
        <button type="button" onClick={focusPlayer} aria-label={zoom > 2.2 ? "显示全湖" : "定位当前位置"} title={zoom > 2.2 ? "显示全湖" : "定位当前位置"}>
          <Icon name="locate" size={14} />
        </button>
      </div>
    </div>
  );
}
