import { useEffect, useRef, useState, type ComponentType, type Ref } from "react";
import { Icon } from "./icons";

export type MapProps<Id extends string> = {
  marker: Ref<SVGGElement>;
  locate: () => { x: number; z: number };
  visit: (id: Id) => void;
  current: string | null;
  hovered: Id | null;
  onHover: (id: Id | null) => void;
};

export type Guidebook<Id extends string> = {
  Map: ComponentType<MapProps<Id>>;
  waypoints: Record<Id, { name: string; intro: string; x: number; z: number }>;
  waypointOrder: readonly Id[];
  mapNote: string;
  extraHelp: string;
  attribution: string;
};

type DialogProps<Id extends string> = {
  sceneName: string;
  guide: Guidebook<Id>;
  marker: Ref<SVGGElement>;
  locate: () => { x: number; z: number };
  visit: (id: Id) => void;
  current: string | null;
  panel: "map" | "help" | null;
  travelling: Id | null;
  close: () => void;
};

const shortcuts = [
  ["行走 / 划船", "W A S D · 方向键"],
  ["环视四周", "按住拖动 · Q / E"],
  ["加速移动", "按住 Shift"],
  ["拉近 / 复位焦距", "鼠标滚轮 · 双击"],
  ["切换时段天气", "1 – 5"],
  ["前 / 后观景点", "[  /  ]"],
  ["泛舟 / 上岸", "B"],
  ["导览地图 / 起点", "M  /  R"],
  ["纯净观景 / 全屏", "H  /  F"],
] as const;

export function TourDialog<Id extends string>({
  sceneName,
  guide,
  marker,
  locate,
  visit,
  current,
  panel,
  travelling,
  close,
}: DialogProps<Id>) {
  const [hovered, setHovered] = useState<Id | null>(null);
  const activeBtn = useRef<HTMLButtonElement>(null);
  const { Map, waypoints, waypointOrder, mapNote, extraHelp, attribution } = guide;

  useEffect(() => {
    if (panel === "map") {
      activeBtn.current?.scrollIntoView({ block: "nearest" });
    }
  }, [panel]);

  if (!panel) return null;

  if (panel === "help") {
    return (
      <div className="sheet-backdrop" onClick={close} role="presentation">
        <section
          className="help-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="操作与快捷键"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="sheet-head">
            <div>
              <span className="sheet-kicker">操作参考</span>
              <h2>快捷键与漫游说明</h2>
            </div>
            <button type="button" className="sheet-close" aria-label="关闭" onClick={close}>
              <Icon name="close" size={16} />
            </button>
          </header>
          <dl className="shortcut-list">
            {shortcuts.map(([action, key]) => (
              <div key={action}>
                <dt>{action}</dt>
                <dd>{key}</dd>
              </div>
            ))}
          </dl>
          <div className="help-foot">
            <p>触屏设备支持左下摇杆慢行，单指滑动转向。</p>
            <p>
              {extraHelp}{" "}
              <a href={attribution} target="_blank" rel="noreferrer">
                地理数据与署名 ↗
              </a>
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="drawer-backdrop" onClick={close} role="presentation">
      <aside
        className="map-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`${sceneName}导览地图`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sheet-head">
          <div>
            <span className="sheet-kicker">
              {sceneName} · {waypointOrder.length} 处观景点
            </span>
            <h2>景致导览</h2>
          </div>
          <button type="button" className="sheet-close" aria-label="关闭导览图 (M)" onClick={close}>
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="drawer-map">
          <Map
            visit={visit}
            marker={marker}
            locate={locate}
            current={current}
            hovered={hovered}
            onHover={setHovered}
          />
        </div>

        <div className="drawer-list" role="list" aria-label="观景点列表">
          {waypointOrder.map((id, idx) => {
            const { name, intro } = waypoints[id];
            const isCurrent = current === id;
            const isHovered = hovered === id;
            const isGoing = travelling === id;
            return (
              <button
                key={id}
                ref={isCurrent ? activeBtn : undefined}
                type="button"
                role="listitem"
                className={`spot-row${isCurrent ? " is-current" : ""}${isHovered ? " is-hovered" : ""}`}
                aria-current={isCurrent ? "location" : undefined}
                onPointerEnter={() => setHovered(id)}
                onPointerLeave={() => setHovered(null)}
                onClick={() => visit(id)}
              >
                <span className="spot-num">{String(idx + 1).padStart(2, "0")}</span>
                <span className="spot-body">
                  <strong>{name}</strong>
                  <small>{intro}</small>
                </span>
                <span className="spot-state">
                  {isGoing ? "前往中" : isCurrent ? <span className="current-dot" aria-label="当前位置" /> : <Icon name="arrowRight" size={13} />}
                </span>
              </button>
            );
          })}
        </div>

        <footer className="drawer-foot" role="status">
          {travelling !== null ? `正在前往 ${waypoints[travelling].name}…` : mapNote}
        </footer>
      </aside>
    </div>
  );
}
