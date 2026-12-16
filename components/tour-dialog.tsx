import { useEffect, useRef, type Ref } from "react";
import {
  waypoints,
  waypointOrder,
  type RegionId,
  type WaypointId,
} from "@/scenes/west-lake/config/waypoints";
import { Icon } from "./icons";
import { LakeMap } from "./lake-map";

type PlacesProps = {
  marker: Ref<SVGGElement>;
  current: RegionId | null;
  visit: (id: WaypointId) => void;
};

function Places({ marker, current, visit }: PlacesProps) {
  return (
    <div className="places">
      <LakeMap visit={visit} marker={marker} />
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

function Guide() {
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
        从宝石山选择泛舟会转到山脚水域。
        <a href="/lake/terrain.txt" target="_blank" rel="noreferrer">
          山地数据与署名
        </a>
      </p>
    </div>
  );
}

type DialogProps = PlacesProps & {
  panel: "map" | "help" | null;
  travelling: WaypointId | null;
  close: () => void;
};

export function TourDialog({ panel, travelling, close, ...places }: DialogProps) {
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
        {panel === "map" ? <Places {...places} /> : <Guide />}
        <p className="note" role="status">
          {travelling !== null
            ? "正在前往" + waypoints[travelling].name + "…"
            : panel === "map"
              ? "点选地标直达 · 环湖步道约 10.6 公里 · 模拟布局"
              : "点「泛舟」驶入附近水域，点「上岸」回到最近的步道。"}
        </p>
      </section>
    </dialog>
  );
}
