import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { halls, plan, waterline } from "@/scenes/dongqian/config/yuebo";
import { cycleway, paths, lighthouse } from "@/scenes/dongqian/config/harbour";
import { courts, routes } from "@/scenes/dongqian/config/routes";
import { hill, groveTree } from "@/scenes/dongqian/config/riyue";
import { villageWorld } from "@/scenes/dongqian/config/layout";
import {
  greenway,
  ringRoad,
  approachPaths,
  museumWalls,
  museum,
  museumCourt,
  wharf,
  jetty,
} from "@/scenes/dongqian/hanling/approach";
import * as village from "@/scenes/dongqian/hanling/layout";
import { coast, islets } from "@/scenes/dongqian/terrain/coast";
import { causewayLine, islands, ways, compounds, temple, statue } from "@/scenes/dongqian/config/survey";
import { waypoints, type WaypointId } from "@/scenes/dongqian/config/waypoints";
import { Icon } from "./icons";
import type { MapProps } from "./tour-dialog";

const baseX = -3980;
const baseY = -3790;
const baseW = 7380;
const baseH = 7980;
const centerX = baseX + baseW / 2;
const centerY = baseY + baseH / 2;

const labels: [WaypointId, number, number][] = [
  ["putuo", 230, 25],
  ["taogong", -190, -145],
  ["pine", 116, -258],
  ["sun", -210, 55],
  ["hanling", 232, 85],
];

const closeLabels: typeof labels = [
  ["putuo", 220, 230],
  ["guanyin", -220, -110],
  ["shrine", -210, 210],
  ["taogong", -230, 80],
  ["pine", -210, -100],
  ["yuebo", 250, 180],
  ["sun", -240, 0],
  ["beacon", 220, -100],
  ["port", -215, -60],
  ["inlet", 195, 245],
  ["hanling", 230, -10],
  ["oldStreet", -230, 0],
  ["museum", 220, -86],
  ["wharf", -212, -86],
];

function WalkingMap() {
  const bank = (side: number) => village.banks.map(([z]) => villageWorld(village.shore(side, z), z));
  return (
    <>
      <polygon points={waterline.join(" ")} fill="#152b31" />
      <polygon points={hill.join(" ")} fill="#2e3b30" />
      <circle cx={groveTree[0]} cy={groveTree[1]} r="3.8" fill="#4f6e59" />
      <polygon points={museumCourt.map(([x, z]) => museum.world(x, z)).join(" ")} fill="#3b3e36" />
      <g fill="#5b5950">
        {[temple, ...compounds, ...halls.map(plan), ...museumWalls].map((ring, i) => (
          <polygon key={i} points={ring.join(" ")} />
        ))}
      </g>
      <g fill="#7e735c">
        {[
          ways[974890572],
          ways[974891859],
          ways[974908334],
          ways[974908335],
          ways[974908336],
          wharf,
          jetty,
        ].map((pier, i) => (
          <polygon key={i} points={pier.join(" ")} />
        ))}
        {courts.map(({ frame, u, v, width, depth }, i) => (
          <polygon
            key={i}
            points={[
              [1, 1],
              [1, -1],
              [-1, -1],
              [-1, 1],
            ]
              .map(([a, b]) => frame.world(u + (a * width) / 2, v + (b * depth) / 2))
              .join(" ")}
          />
        ))}
      </g>
      <polygon
        points={[
          [-88, 0],
          [52, 0],
          [52, 156],
          [-88, 156],
        ]
          .map(([x, z]) => villageWorld(x, z))
          .join(" ")}
        fill="#2b302a"
      />
      <polygon points={[...bank(1), ...bank(-1).reverse()].join(" ")} fill="#142930" />
      <g fill="none" stroke="#dfd3bc" strokeWidth="3.2" strokeLinejoin="round">
        {[...routes, ...approachPaths].map(({ points, width }, i) => (
          <polyline key={i} points={points.join(" ")} strokeWidth={width} />
        ))}
        {paths.map((line, i) => (
          <polyline key={i} points={line.join(" ")} />
        ))}
        {Array.from({ length: 39 }, (_, i) => (
          <polyline key={i} points={ways[974908295 + i].join(" ")} strokeWidth="1.3" />
        ))}
        {[-1, 1].map((side) => (
          <polyline
            key={side}
            points={village.banks.map(([z]) => villageWorld(village.onBank(side, z), z)).join(" ")}
          />
        ))}
        <polyline points={village.banks.map(([z]) => villageWorld(village.street(z), z)).join(" ")} />
        {village.bridges.map(({ z }) => (
          <polyline
            key={z}
            points={[villageWorld(village.street(z), z), villageWorld(village.onBank(1, z), z)].join(" ")}
          />
        ))}
      </g>
      {[statue, lighthouse].map(([x, z], i) => (
        <circle key={i} cx={x} cy={z} r="3.6" fill="#f4f1ea" stroke="#111514" />
      ))}
    </>
  );
}

export function DongqianMap({ visit, marker, locate, current, hovered, onHover }: MapProps<WaypointId>) {
  const [zoom, setZoom] = useState(1);
  const [focus, setFocus] = useState<{ x: number; z: number }>({ x: centerX, z: centerY });
  const drag = useRef<{ x: number; y: number; fx: number; fz: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const detailed = zoom >= 6;

  function clampFocus(x: number, z: number, nextZoom: number) {
    if (nextZoom <= 1.01) return { x: centerX, z: centerY };
    const halfW = baseW / (2 * nextZoom);
    const halfH = baseH / (2 * nextZoom);
    return {
      x: Math.max(baseX + halfW, Math.min(baseX + baseW - halfW, x)),
      z: Math.max(baseY + halfH, Math.min(baseY + baseH - halfH, z)),
    };
  }

  function adjustZoom(factor: number) {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(24, prev * factor));
      if (next <= 1.01) {
        setFocus({ x: centerX, z: centerY });
      } else if (prev <= 1.01) {
        const pos = locate();
        setFocus(clampFocus(pos.x, pos.z, next));
      } else {
        setFocus((f) => clampFocus(f.x, f.z, next));
      }
      return next;
    });
  }

  function toggleNearby() {
    if (detailed) {
      setZoom(1);
      setFocus({ x: centerX, z: centerY });
    } else {
      const pos = locate();
      setZoom(20);
      setFocus(clampFocus(pos.x, pos.z, 20));
    }
  }

  function handleWheel(e: WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 1.35 : 0.74);
  }

  function handlePointerDown(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || zoom <= 1.01) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, fx: focus.x, fz: focus.z, moved: false };
  }

  function handlePointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!drag.current || !svgRef.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (Math.hypot(dx, dy) > 4) drag.current.moved = true;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = baseW / (rect.width * zoom);
    const scaleY = baseH / (rect.height * zoom);
    setFocus(clampFocus(drag.current.fx - dx * scaleX, drag.current.fz - dy * scaleY, zoom));
  }

  function handlePointerUp() {
    drag.current = null;
  }

  const scaleMeters = zoom >= 16 ? 50 : zoom >= 6 ? 150 : zoom >= 2.2 ? 500 : 1000;
  const barWidth = Math.min(2100, scaleMeters * zoom);
  const viewHalfX = baseW / (2 * zoom) + 80;
  const viewHalfZ = baseH / (2 * zoom) + 80;

  return (
    <div className="map-stage">
      <svg
        ref={svgRef}
        className={`route dongqian${zoom > 1.01 ? " pannable" : ""}`}
        viewBox={`${baseX} ${baseY} ${baseW} ${baseH}`}
        aria-label={detailed ? "东钱湖附近步行详图" : "东钱湖全湖游览路线图"}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <defs>
          <linearGradient id="dongqianWater" x1="0" y1="0" x2="0.55" y2="1">
            <stop stopColor="#1b373d" />
            <stop offset="1" stopColor="#0f2128" />
          </linearGradient>
        </defs>
        <g
          transform={
            zoom > 1.01
              ? `translate(${centerX} ${centerY}) scale(${zoom}) translate(${-focus.x} ${-focus.z})`
              : undefined
          }
        >
          <rect x="-5200" y="-5200" width="10400" height="10400" fill="#1b211e" />
          <polygon
            points={coast.join(" ")}
            stroke="#4c5f56"
            strokeWidth={96 / zoom}
            strokeLinejoin="round"
            fill="url(#dongqianWater)"
          />
          <g fill="#252f29" stroke="#5b7064" strokeWidth={24 / zoom}>
            {[...islets, ...islands].map((points, i) => (
              <polygon key={i} points={points.join(" ")} />
            ))}
          </g>
          {detailed ? (
            <WalkingMap />
          ) : (
            <>
              <polyline points={causewayLine.join(" ")} fill="none" stroke="#ded3bc" strokeWidth={40 / Math.sqrt(zoom)} />
              <polyline
                points={[...cycleway].reverse().concat(greenway, ringRoad).join(" ")}
                fill="none"
                stroke="#ded3bc"
                strokeOpacity="0.82"
                strokeWidth={34 / Math.sqrt(zoom)}
              />
            </>
          )}
          {(detailed ? closeLabels : labels).map(([id, dx, dz]) => {
            const { x, z, name } = waypoints[id];
            if (detailed && (Math.abs(x - focus.x) > viewHalfX || Math.abs(z - focus.z) > viewHalfZ)) return null;
            let offsetX = dx;
            if (detailed && Math.abs(x - focus.x) > viewHalfX * 0.48) offsetX = x > focus.x ? -220 : 220;
            const active = hovered === id || current === id;
            return (
              <g
                key={id}
                className={`map-item${active ? " is-active" : ""}`}
                transform={`translate(${x} ${z}) scale(${1 / zoom})`}
                onPointerEnter={() => onHover(id)}
                onPointerLeave={() => onHover(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (drag.current?.moved) return;
                  visit(id);
                }}
              >
                <circle r="210" fill="transparent" />
                {active && <circle r="176" fill="none" stroke="#c96b4b" strokeWidth="26" opacity="0.75" />}
                <circle
                  r={active ? 114 : 96}
                  fill={active ? "#c96b4b" : "#f4f1ea"}
                  stroke="#111514"
                  strokeWidth="22"
                />
                <text
                  x={offsetX}
                  y={dz}
                  textAnchor={offsetX < 0 ? "end" : "start"}
                  fontSize="232"
                  fontWeight={active ? 600 : 450}
                  fill={active ? "#f4f1ea" : "#d8d4ca"}
                  stroke="#101819"
                  paintOrder="stroke"
                  strokeWidth="54"
                  strokeLinejoin="round"
                >
                  {name}
                </text>
              </g>
            );
          })}
          <g className="you" ref={marker}>
            <g transform={`scale(${1 / zoom})`}>
              <circle r="148" fill="#c96b4b" stroke="#f4f1ea" strokeWidth="22" />
              <path d="M0-112 78 84 0 46-78 84Z" fill="#f4f1ea" />
            </g>
          </g>
        </g>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          <text x="-3720" y="3950" fontSize="175" fill="#8d9692">
            © OpenStreetMap contributors
          </text>
        </a>
        <g fontSize="195" fill="#a8a49c" textAnchor="middle" pointerEvents="none">
          {!detailed && (
            <>
              <text x="-1230" y="1480" opacity="0.58">
                南 湖
              </text>
              <text x="526" y="-1350" opacity="0.58">
                北 湖
              </text>
            </>
          )}
          <text x="2760" y="-3040">
            N
          </text>
          <path d="M2760 -2910l-92 310 92-74 92 74Z" fill="#d8d4ca" />
          <path d={`M${2960 - barWidth} 3360v92h${barWidth}v-92`} stroke="#a8a49c" strokeWidth="22" fill="none" />
          <text x={2960 - barWidth / 2} y="3760">
            {scaleMeters >= 1000 ? "1 公里" : `${scaleMeters} 米`}
          </text>
        </g>
      </svg>
      <div className="map-controls" aria-label="地图缩放控制">
        <button type="button" onClick={() => adjustZoom(1.5)} aria-label="放大地图" title="放大">
          <Icon name="plus" size={14} />
        </button>
        <button type="button" onClick={() => adjustZoom(1 / 1.5)} disabled={zoom <= 1.01} aria-label="缩小地图" title="缩小">
          <Icon name="minus" size={14} />
        </button>
        <button
          type="button"
          className={detailed ? "active" : undefined}
          onClick={toggleNearby}
          aria-label={detailed ? "返回全湖视图" : "放大至附近步道"}
          title={detailed ? "全湖图" : "附近步道"}
        >
          <Icon name="locate" size={14} />
        </button>
      </div>
    </div>
  );
}
