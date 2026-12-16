import { useEffect, useRef, type ComponentType, type Ref } from "react";
import { Icon } from "./icons";

export type MapProps<Id extends string> = {
  marker: Ref<SVGGElement>;
  locate: () => { x: number; z: number };
  visit: (id: Id) => void;
};

export type Guidebook<Id extends string> = {
  Map: ComponentType<MapProps<Id>>;
  waypoints: Record<Id, { name: string; intro: string; x: number; z: number }>;
  waypointOrder: readonly Id[];
  mapNote: string;
  extraHelp: string;
  attribution: string;
};

type PlacesProps<Id extends string> = MapProps<Id> & {
  current: string | null;
  guide: Guidebook<Id>;
};

function Places<Id extends string>({ marker, locate, current, visit, guide }: PlacesProps<Id>) {
  const { Map, waypoints, waypointOrder } = guide;
  return (
    <div className="places">
      <Map visit={visit} marker={marker} locate={locate} />
      <div>
        {waypointOrder.map((id) => {
          const { name, intro } = waypoints[id];
          return (
            <button key={id} aria-current={current === id ? "location" : undefined} onClick={() => visit(id)}>
              <strong>
                {name}
                {current === id ? <Icon name="pin" size={16} /> : <Icon name="right" size={15} />}
              </strong>
              <small>{intro}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Guide({ extraHelp, attribution }: Pick<Guidebook<string>, "extraHelp" | "attribution">) {
  return (
    <div className="guide">
      <div>
        行走<span>W A S D　或方向键</span>
      </div>
      <div>
        环顾四周<span>按住拖动　或 Q / E</span>
      </div>
      <div>
        泛舟 / 就近上岸<span>B</span>
      </div>
      <div>
        加速移动<span>按住 Shift</span>
      </div>
      <div>
        拉近或拉远<span>鼠标滚轮</span>
      </div>
      <div>
        地图 / 回到起点<span>M / R</span>
      </div>
      <div>
        隐藏或显示界面<span>H</span>
      </div>
      <p>在触屏上，左手使用摇杆移动，右手滑动环顾四周。</p>
      <p>
        {extraHelp}
        <a href={attribution} target="_blank" rel="noreferrer">
          地理数据与署名
        </a>
      </p>
    </div>
  );
}

type DialogProps<Id extends string> = PlacesProps<Id> & {
  panel: "map" | "help" | null;
  travelling: Id | null;
  close: () => void;
};

export function TourDialog<Id extends string>({ panel, travelling, close, ...places }: DialogProps<Id>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = panel === "map" ? "游览地图" : "操作指南";

  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);

  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      aria-label={title}
    >
      <section>
        <div className="heading">
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {panel === "map" ? (
          <Places {...places} />
        ) : (
          <Guide extraHelp={places.guide.extraHelp} attribution={places.guide.attribution} />
        )}
        <p className="note" role="status">
          {travelling !== null
            ? "正在前往" + places.guide.waypoints[travelling].name + "…"
            : panel === "map"
              ? places.guide.mapNote
              : "点「泛舟」驶入附近水域，点「上岸」回到最近的步道。"}
        </p>
      </section>
    </dialog>
  );
}
