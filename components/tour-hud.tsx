import type { Ref } from "react";
import Link from "next/link";
import { Brand, Icon } from "./icons";

export const moods = [
  { name: "清晨", icon: "dawn" },
  { name: "晴昼", icon: "sun" },
  { name: "黄昏", icon: "dusk" },
  { name: "月夜", icon: "moon" },
  { name: "烟雨", icon: "rain" },
] as const;

export type Destination = { city: string; name: string; href: string };
type ToolbarProps = {
  name: string;
  city: string;
  other: Destination;
  sailing: boolean;
  audio: boolean;
  full: boolean;
  time: number;
  timeOpen: boolean;
  toggleBoat: () => void;
  toggleSound: () => void;
  toggleFull: () => void;
  hide: () => void;
  toggleTime: () => void;
  selectTime: (index: number) => void;
};

export function TourToolbar({
  name,
  city,
  other,
  sailing,
  audio,
  full,
  time,
  timeOpen,
  toggleBoat,
  toggleSound,
  toggleFull,
  hide,
  toggleTime,
  selectTime,
}: ToolbarProps) {
  return (
    <header className="hud">
      <div className="destination">
        <Brand name={name} city={city} />
        <Link
          className="switch-lake glass"
          href={other.href}
          prefetch={false}
          aria-label={`切换景区，前往${other.city}${other.name}`}
        >
          <Icon name="switch" size={17} />
          {other.city} · {other.name}
        </Link>
      </div>
      <nav aria-label="漫游设置">
        <button className="glass launch" onClick={toggleBoat} aria-pressed={sailing}>
          <Icon name={sailing ? "pin" : "boat"} size={19} />
          {sailing ? "上岸" : "泛舟"}
        </button>
        <div className="time">
          <button className="glass" aria-expanded={timeOpen} aria-label="切换时段与天气" onClick={toggleTime}>
            <Icon name={moods[time].icon} />
            {moods[time].name}
            <Icon name="down" size={14} />
          </button>
          {timeOpen && (
            <>
              <div className="dismiss" onClick={toggleTime} />
              <div className="time-menu glass">
                {moods.map(({ name, icon }, i) => (
                  <button key={name} aria-pressed={i === time} onClick={() => selectTime(i)}>
                    <Icon name={icon} size={18} />
                    {name}
                    {i === time && <Icon name="check" size={16} />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <button
          className="round glass"
          aria-pressed={audio}
          aria-label={audio ? "关闭环境音" : "开启环境音"}
          onClick={toggleSound}
        >
          <Icon name={audio ? "sound" : "mute"} />
        </button>
        <button className="round glass hide-action" aria-label="隐藏界面 (H)" onClick={hide}>
          <Icon name="hide" />
        </button>
        <button className="round glass" aria-label={full ? "退出全屏" : "全屏漫游"} onClick={toggleFull}>
          <Icon name={full ? "shrink" : "expand"} />
        </button>
      </nav>
    </header>
  );
}

function Compass({ dial }: { dial: Ref<SVGGElement> }) {
  return (
    <svg className="compass" aria-hidden="true" viewBox="-50 -50 100 100">
      <circle r="48" fill="#0a282934" stroke="#fffa" strokeWidth=".8" />
      <g ref={dial}>
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${i * 6})`}
            stroke="#fff"
            strokeWidth={i % 5 === 0 ? 1.5 : 0.75}
            opacity={i % 5 === 0 ? 1 : 0.66}
            d={i % 5 === 0 ? "M0-44v6" : "M0-44v3"}
          />
        ))}
        <text y="-25" textAnchor="middle" fontSize="12" fill="white">
          N
        </text>
        <path fill="#f49363" d="M0-21 6 1H-6z" />
        <path fill="#fff" d="M0 21 6 1H-6z" />
        <path fill="#0003" d="M0 21 6 1 0-21z" />
        <circle r="2.3" fill="#fff" />
      </g>
    </svg>
  );
}

type NavigationProps = {
  dial: Ref<SVGGElement>;
  point: string;
  sailing: boolean;
  hint: boolean;
  openMap: () => void;
  openHelp: () => void;
};

export function TourNavigation({ dial, point, sailing, hint, openMap, openHelp }: NavigationProps) {
  return (
    <footer className="hud">
      <button className="location" aria-label="打开游览地图" onClick={openMap}>
        <Compass dial={dial} />
        <span>
          <strong>{sailing ? "湖上泛舟" : point}</strong>
          <small>
            <Icon name="map" size={16} />
            全湖地图
            <Icon name="right" size={14} />
          </small>
        </span>
      </button>
      {(hint || sailing) && (
        <div className="hints">
          <span>
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> {sailing ? "划船" : "移动"}
          </span>
          <span>
            <Icon name="mouse" size={20} />
            {sailing ? "拖动转向" : "拖动环视"}
          </span>
          <span>
            <kbd>Shift</kbd> 加速
          </span>
        </div>
      )}
      <button className="glass round help" aria-label="操作指南" onClick={openHelp}>
        <Icon name="help" size={22} />
      </button>
    </footer>
  );
}
