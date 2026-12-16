import type { Ref } from "react";
import { coast, islands, suBridges, trails } from "@/scenes/west-lake/config/geography";
import { mapLabels, waypoints, type WaypointId } from "@/scenes/west-lake/config/waypoints";

export function LakeMap({ visit, marker }: { visit: (id: WaypointId) => void; marker: Ref<SVGGElement> }) {
  return (
    <svg className="route" viewBox="-1160 -2140 3540 3990" aria-label="西湖全湖游览路线示意图">
      <defs>
        <linearGradient id="lakeInk" x1=".1" y1="0" x2=".8" y2="1">
          <stop stopColor="#32747d" />
          <stop offset="1" stopColor="#194e5c" />
        </linearGradient>
        <pattern id="ripples" width="99" height="72" patternUnits="userSpaceOnUse">
          <path stroke="#d5fbf11c" strokeWidth="5" fill="none" d="M0 4q25 22 50 0T100 4" />
        </pattern>
      </defs>
      <rect x="-1160" y="-2140" width="3540" height="3990" fill="#546d58" />
      <polygon
        points={coast.join(" ")}
        fill="url(#lakeInk)"
        stroke="#a0bb86"
        strokeWidth="75"
        strokeLinejoin="round"
      />
      <polygon points={coast.join(" ")} fill="url(#ripples)" />
      {islands.map((ring, i) => (
        <polygon
          key={i}
          points={ring.join(" ")}
          fill={i === 1 ? "none" : "#739267"}
          stroke="#a1bb81"
          strokeWidth="30"
        />
      ))}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {trails.map(({ points, kind }, i) => (
          <polyline
            key={i}
            points={points.join(" ")}
            stroke={kind === "shore" ? "#ede2b8" : "#ffedbd"}
            strokeWidth={kind === "bai" || kind === "su" ? 27 : 12}
          />
        ))}
        <path
          d="M940 -1570V-1840L995 -1870M940 -1840H896"
          stroke="#ffedbd"
          strokeDasharray="27 20"
          strokeWidth="16"
        />
        <path d="M0 -1420V1340M1495 -1300H1525" stroke="#ffedbd" strokeWidth="24" />
        {suBridges.map((z) => (
          <path key={z} d={`M-28 ${z}h56`} strokeWidth="27" stroke="#b98457" />
        ))}
      </g>
      <g fontSize="96" fill="#fff5d1" textAnchor="middle">
        <text x="-335" y="490" opacity=".68">
          西里湖
        </text>
        <text x="1300" y="298" opacity=".68">
          外 西 湖
        </text>
        <text x="110" y="-760">
          苏
          <tspan x="110" dy="124">
            堤
          </tspan>
        </text>
        <text x="1130" y="-1140">
          白 堤
        </text>
        <text x="2100" y="-1630">
          北
        </text>
        <path d="M2100 -1550l-64 217 64-54 64 54Z" />
        <path d="M-906 1522v47h500v-47" stroke="currentColor" strokeWidth="14" fill="none" />
        <text x="-656" y="1712">
          500 米
        </text>
      </g>
      {mapLabels.map(([id, dx, dz]) => {
        const { x, z, name } = waypoints[id];
        return (
          <g key={id} className="map-item" transform={`translate(${x} ${z})`} onClick={() => visit(id)}>
            <circle r="118" fill="transparent" />
            <circle r="57" fill="#fff4d6" stroke="#27483d" strokeWidth="12" />
            <text
              x={dx}
              y={dz}
              textAnchor={dx < 0 ? "end" : dx > 0 ? "start" : "middle"}
              fontSize="113"
              fontWeight="550"
              fill="white"
              stroke="#203f41"
              paintOrder="stroke"
              strokeWidth="24"
              strokeLinejoin="round"
            >
              {name}
            </text>
          </g>
        );
      })}
      <g className="you" ref={marker}>
        <circle r="76" fill="#b44e31" stroke="white" strokeWidth="10" />
        <path d="M0-59 42 44 0 24-42 44Z" fill="white" />
      </g>
    </svg>
  );
}
