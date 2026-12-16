import type { Ref } from "react";
import Link from "next/link";
import { Icon } from "./icons";
import type { SceneDestination } from "./tours/destinations";

export const moods = [
  { name: "清晨", short: "晨", icon: "dawn" },
  { name: "晴昼", short: "昼", icon: "sun" },
  { name: "黄昏", short: "暮", icon: "dusk" },
  { name: "月夜", short: "夜", icon: "moon" },
  { name: "烟雨", short: "雨", icon: "rain" },
] as const;

type ToolbarProps = {
  destination: SceneDestination;
  destinations: readonly SceneDestination[];
  sceneMenuOpen: boolean;
  moodMenuOpen: boolean;
  sailing: boolean;
  audio: boolean;
  full: boolean;
  time: number;
  toggleSceneMenu: () => void;
  closeMenus: () => void;
  toggleMoodMenu: () => void;
  toggleBoat: () => void;
  toggleSound: () => void;
  toggleFull: () => void;
  hide: () => void;
  openHelp: () => void;
  selectTime: (index: number) => void;
};

export function TourToolbar({
  destination,
  destinations,
  sceneMenuOpen,
  moodMenuOpen,
  sailing,
  audio,
  full,
  time,
  toggleSceneMenu,
  closeMenus,
  toggleMoodMenu,
  toggleBoat,
  toggleSound,
  toggleFull,
  hide,
  openHelp,
  selectTime,
}: ToolbarProps) {
  return (
    <header className="hud tour-header">
      <div className="tour-brand">
        <Link className="hud-back" href="/" aria-label="返回全部景区图录" title="返回图录">
          <Icon name="back" size={16} />
        </Link>
        <span className="hud-divider" aria-hidden="true" />
        <div className="scene-switch">
          <button
            type="button"
            className="scene-trigger"
            aria-expanded={sceneMenuOpen}
            aria-label="切换漫游景区"
            onClick={toggleSceneMenu}
          >
            <span className="scene-title">{destination.name}</span>
            <span className="scene-city">{destination.city}</span>
            <Icon name="down" size={13} />
          </button>
          {sceneMenuOpen && (
            <>
              <div className="popover-dismiss" onClick={closeMenus} />
              <div className="scene-popover" role="menu" aria-label="选择景区">
                <div className="popover-label">收录景区</div>
                {destinations.map((item) => {
                  const isCurrent = item.id === destination.id;
                  return isCurrent ? (
                    <div key={item.id} className="scene-option is-current" aria-current="page">
                      <span className="opt-idx">{item.index}</span>
                      <span className="opt-name">{item.name}</span>
                      <span className="opt-city">{item.city}</span>
                      <span className="opt-dot" aria-hidden="true" />
                    </div>
                  ) : (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={false}
                      className="scene-option"
                      onClick={closeMenus}
                    >
                      <span className="opt-idx">{item.index}</span>
                      <span className="opt-name">{item.name}</span>
                      <span className="opt-city">{item.city}</span>
                      <Icon name="arrowRight" size={13} />
                    </Link>
                  );
                })}
                <div className="popover-sep" />
                <Link href="/" className="scene-option is-home" onClick={closeMenus}>
                  <Icon name="grid" size={13} />
                  <span>返回图录首页</span>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      <nav className="tour-controls" aria-label="漫游控制">
        {/* Desktop direct mood bar — non-blocking, works while walking */}
        <div className="mood-strip" role="group" aria-label="时段与天气 (快捷键 1-5)">
          {moods.map(({ name }, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={i === time}
              title={`${name} (${i + 1})`}
              onClick={() => selectTime(i)}
            >
              {name}
            </button>
          ))}
        </div>

        {/* Compact mobile mood selector */}
        <div className="mood-compact">
          <button
            type="button"
            className="ctrl-btn"
            aria-expanded={moodMenuOpen}
            aria-label="切换时段与天气"
            onClick={toggleMoodMenu}
          >
            <Icon name={moods[time].icon} size={15} />
            <span>{moods[time].name}</span>
            <Icon name="down" size={12} />
          </button>
          {moodMenuOpen && (
            <>
              <div className="popover-dismiss" onClick={closeMenus} />
              <div className="mood-popover" role="menu">
                {moods.map(({ name, icon }, i) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={i === time}
                    onClick={() => selectTime(i)}
                  >
                    <Icon name={icon} size={15} />
                    <span>{name}</span>
                    <span className="opt-key">{i + 1}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          className={`ctrl-btn mode-btn${sailing ? " is-active" : ""}`}
          aria-pressed={sailing}
          title={sailing ? "就近上岸 (B)" : "湖上泛舟 (B)"}
          onClick={toggleBoat}
        >
          <Icon name={sailing ? "pin" : "boat"} size={15} />
          <span>{sailing ? "上岸" : "泛舟"}</span>
        </button>

        <div className="util-bar">
          <button
            type="button"
            className={`util-btn${audio ? " is-active" : ""}`}
            aria-pressed={audio}
            aria-label={audio ? "关闭环境音" : "开启环境音"}
            data-tip={audio ? "静音" : "环境音"}
            onClick={toggleSound}
          >
            <Icon name={audio ? "sound" : "mute"} size={16} />
          </button>
          <button
            type="button"
            className="util-btn hide-desktop"
            aria-label="纯净观景 (H)"
            data-tip="隐藏界面 H"
            onClick={hide}
          >
            <Icon name="hide" size={16} />
          </button>
          <button
            type="button"
            className="util-btn"
            aria-label={full ? "退出全屏 (F)" : "全屏漫游 (F)"}
            data-tip={full ? "退出全屏" : "全屏 F"}
            onClick={toggleFull}
          >
            <Icon name={full ? "shrink" : "expand"} size={16} />
          </button>
          <button
            type="button"
            className="util-btn"
            aria-label="操作指南 (?)"
            data-tip="快捷键 ?"
            onClick={openHelp}
          >
            <Icon name="help" size={16} />
          </button>
        </div>
      </nav>
    </header>
  );
}

function MinimalCompass({ dial }: { dial: Ref<SVGGElement> }) {
  return (
    <svg className="mini-compass" aria-hidden="true" viewBox="-20 -20 40 40">
      <circle r="17" fill="none" stroke="currentColor" strokeOpacity="0.24" strokeWidth="0.9" />
      <g ref={dial}>
        <line x1="0" y1="-15" x2="0" y2="-11" stroke="#c96b4b" strokeWidth="1.5" />
        <path d="M0-9 2.4 0H-2.4Z" fill="#c96b4b" />
        <path d="M0 9 2.4 0H-2.4Z" fill="currentColor" fillOpacity="0.45" />
      </g>
    </svg>
  );
}

type NavigationProps = {
  dial: Ref<SVGGElement>;
  heading: Ref<HTMLSpanElement>;
  point: string;
  sailing: boolean;
  hint: boolean;
  openMap: () => void;
  stepWaypoint: (delta: -1 | 1) => void;
};

export function TourNavigation({
  dial,
  heading,
  point,
  sailing,
  hint,
  openMap,
  stepWaypoint,
}: NavigationProps) {
  return (
    <footer className="hud tour-footer">
      <div className="wayfinder">
        <button type="button" className="spot-trigger" aria-label="打开导览地图 (M)" onClick={openMap}>
          <MinimalCompass dial={dial} />
          <span className="spot-meta">
            <strong className="spot-name">{sailing ? "湖上泛舟" : point}</strong>
            <span className="spot-sub">
              <span ref={heading} className="bearing-readout">
                北 000°
              </span>
              <span className="dot-sep" aria-hidden="true">
                ·
              </span>
              <span className="map-cue">
                <Icon name="map" size={12} />
                导览图
              </span>
            </span>
          </span>
        </button>
        <div className="spot-stepper" aria-label="切换观景点">
          <button
            type="button"
            aria-label="上一观景点 ([)"
            title="上一景点 ["
            onClick={() => stepWaypoint(-1)}
          >
            <Icon name="left" size={14} />
          </button>
          <button
            type="button"
            aria-label="下一观景点 (])"
            title="下一景点 ]"
            onClick={() => stepWaypoint(1)}
          >
            <Icon name="right" size={14} />
          </button>
        </div>
      </div>

      <p className={`whisper-hint${hint ? "" : " is-hidden"}`} aria-hidden={!hint}>
        WASD 漫步 · 拖动环视 · 滚轮缩放 · 1–5 换天色 · [ ] 切景点 · M 导览图
      </p>
    </footer>
  );
}
