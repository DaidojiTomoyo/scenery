import { halls, plan, waterline } from "@/scenes/dongqian/config/yuebo";
import { useState } from "react";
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
import type { MapProps } from "./tour-dialog";

// Nearby views share a single label at this scale. All viewpoints stay in the list.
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
      <polygon points={waterline.join(" ")} fill="#286771" />
      <polygon points={hill.join(" ")} fill="#9caf67" />
      <circle cx={groveTree[0]} cy={groveTree[1]} r="3.8" fill="#3e6955" />
      <polygon points={museumCourt.map(([x, z]) => museum.world(x, z)).join(" ")} fill="#a6a484" />
      <g fill="#d3cead">
        {[temple, ...compounds, ...halls.map(plan), ...museumWalls].map((ring, i) => (
          <polygon key={i} points={ring.join(" ")} />
        ))}
      </g>
      <g fill="#d9b887">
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
        fill="#8f906e"
      />
      <polygon points={[...bank(1), ...bank(-1).reverse()].join(" ")} fill="#245f69" />
      <g fill="none" stroke="#ffe8b9" strokeWidth="3.2" strokeLinejoin="round">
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
        <circle key={i} cx={x} cy={z} r="3.6" fill="#faf7e6" stroke="#243e45" />
      ))}
    </>
  );
}

export function DongqianMap({ visit, marker, locate }: MapProps<WaypointId>) {
  const [focus, setFocus] = useState<{ x: number; z: number } | null>(null);
  const scale = focus ? 20 : 1;
  const toggle = () => setFocus(focus ? null : { ...locate() });
  return (
    <svg
      className="route dongqian"
      viewBox="-3980 -3790 7380 7980"
      aria-label={focus ? "东钱湖当前位置附近步行图" : "东钱湖全湖游览路线示意图"}
    >
      <defs>
        <linearGradient id="water" x1="0" y1="0" x2="0.53" y2="1">
          <stop stopColor="#478d90" />
          <stop offset="1" stopColor="#174958" />
        </linearGradient>
        <pattern id="ripples" width="206" height="150" patternUnits="userSpaceOnUse">
          <path stroke="#e4ffff1a" strokeWidth="10" fill="none" d="M0 10q51 45 103 0T206 10" />
        </pattern>
      </defs>
      <g
        transform={
          focus ? `translate(-290 200) scale(${scale}) translate(${-focus.x} ${-focus.z})` : undefined
        }
      >
        <rect x="-5000" y="-5000" width="10000" height="10000" fill="#546d58" />
        <polygon
          points={coast.join(" ")}
          stroke="#97af80"
          strokeWidth={124 / scale}
          strokeLinejoin="round"
          fill="url(#water)"
        />
        {!focus && <polygon points={coast.join(" ")} fill="url(#ripples)" />}
        <g fill="#839766" stroke="#97af80" strokeWidth={24 / scale}>
          {[...islets, ...islands].map((points, i) => (
            <polygon key={i} points={points.join(" ")} />
          ))}
        </g>
        {focus ? (
          <WalkingMap />
        ) : (
          <polyline points={causewayLine.join(" ")} fill="none" stroke="#f6e7bc" strokeWidth="42" />
        )}
        {!focus && (
          <polyline
            points={[...cycleway].reverse().concat(greenway, ringRoad).join(" ")}
            fill="none"
            stroke="#f6e7bc"
            strokeWidth="39"
          />
        )}
        {(focus ? closeLabels : labels).map(([id, dx, dz]) => {
          const { x, z, name } = waypoints[id];
          if (focus && (Math.abs(x - focus.x) > 165 || Math.abs(z - focus.z) > 140)) return null;
          if (focus && Math.abs(x - focus.x) > 80) dx = x > focus.x ? -220 : 220;
          return (
            <g
              key={id}
              className="map-item"
              transform={`translate(${x} ${z}) scale(${1 / scale})`}
              onClick={() => visit(id)}
            >
              <circle r="198" fill="transparent" />
              <circle r="112" fill="#fff3cf" stroke="#325349" strokeWidth="22" />
              <text
                x={dx}
                y={dz}
                textAnchor={dx < 0 ? "end" : "start"}
                fontSize="242"
                fontWeight="550"
                fill="white"
                stroke="#213d3c"
                paintOrder="stroke"
                strokeWidth="52"
                strokeLinejoin="round"
              >
                {name}
              </text>
            </g>
          );
        })}
        <g className="you" ref={marker}>
          <g transform={`scale(${1 / scale})`}>
            <circle r="148" fill="#b44e31" stroke="white" strokeWidth="22" />
            <path d="M0-119 84 88 0 48-84 88Z" fill="white" />
          </g>
        </g>
      </g>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        <text x="-3720" y="3970" fontSize="195" fill="white" textDecoration="underline">
          © OpenStreetMap contributors
        </text>
      </a>
      <g fontSize="207" fill="#fff5d1" textAnchor="middle">
        {!focus && (
          <>
            <text x="-1230" y="1480" opacity=".8">
              南　湖
            </text>
            <text x="526" y="-1350" opacity=".8">
              北　湖
            </text>
          </>
        )}
        <text x="2670" y="-2910">
          北
        </text>
        <path d="M2670 -2780l-130 416 130-96 130 96Z" />
        <path d="M1650 3160v96h1000v-96" stroke="#ffedbe" strokeWidth="24" fill="none" />
        <text x="2150" y="3550">
          {focus ? "50 米" : "1 公里"}
        </text>
      </g>
      <g
        role="button"
        tabIndex={0}
        aria-label={focus ? "查看全湖图" : "放大附近步道"}
        className="map-item"
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        }}
      >
        <rect
          x="-3720"
          y="-3540"
          width="2080"
          height="672"
          rx="336"
          fill="#193b41"
          stroke="#fffc"
          strokeWidth="14"
        />
        <text x="-2680" y="-3100" fontSize="298" fill="#fff8dd" textAnchor="middle">
          {focus ? "−  全湖图" : "＋  附近步道"}
        </text>
      </g>
    </svg>
  );
}
