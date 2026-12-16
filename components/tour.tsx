"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Joystick } from "@/components/joystick";
import { TourDialog, type Guidebook } from "@/components/tour-dialog";
import { moods, TourNavigation, TourToolbar } from "@/components/tour-hud";
import type { SceneDestination } from "@/components/tours/destinations";
import { lakesideAudio } from "@/engine/audio/sound";
import type { StartLake } from "@/scenes/create-lake";

type TourSettings<Id extends string, Region extends string> = Guidebook<Id> & {
  destination: SceneDestination;
  destinations: readonly SceneDestination[];
  homeId: Id;
  load: () => Promise<{ startLake: StartLake<Id> }>;
  region: (x: number, z: number) => Region;
  placeName: (id: Region) => string;
  waypointFromName: (name: string | null) => Id;
};

type Panel = "map" | "help" | null;
type Menu = "scenes" | "mood" | null;

const cardinals = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"] as const;

function formatHeading(yaw: number) {
  const deg = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
  const rounded = Math.round(deg) % 360;
  const dir = cardinals[Math.round(deg / 45) % 8];
  return `${dir} ${String(rounded).padStart(3, "0")}°`;
}

export function Tour<Id extends string, Region extends string>({
  settings,
}: {
  settings: TourSettings<Id, Region>;
}) {
  const { destination, destinations, homeId, load, region, placeName, waypointFromName, waypointOrder } = settings;
  const { name, city, coordinates, cover } = destination;
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<StartLake<Id>> | null>(null);
  const sound = useRef<ReturnType<typeof lakesideAudio> | null>(null);
  const dial = useRef<SVGGElement>(null);
  const heading = useRef<HTMLSpanElement>(null);
  const marker = useRef<SVGGElement>(null);
  const pose = useRef({ x: 0, z: 0, yaw: 0 });
  const quietTimer = useRef<number | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "lost">("loading");
  const [panel, setPanel] = useState<Panel>(null);
  const [menu, setMenu] = useState<Menu>(null);
  const [immersive, setImmersive] = useState(false);
  const [full, setFull] = useState(false);
  const [audio, setAudio] = useState(false);
  const [time, setTime] = useState(0);
  const [point, setPoint] = useState<Region>(() => {
    const { x, z } = settings.waypoints[homeId];
    return region(x, z);
  });
  const [travelling, setTravelling] = useState<Id | null>(null);
  const [fading, setFading] = useState(false);
  const [hint, setHint] = useState(true);
  const [quiet, setQuiet] = useState(false);
  const [sailing, setSailing] = useState(false);

  const selectTime = useCallback((index: number) => {
    if (index < 0 || index >= moods.length) return;
    const { icon } = moods[index];
    engine.current?.setMood(index);
    sound.current?.setWeather(icon === "moon", icon === "rain");
    setTime(index);
    setMenu(null);
  }, []);

  const toggleFull = useCallback(async () => {
    if (!document.fullscreenEnabled) {
      setImmersive(true);
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setImmersive(true);
    }
  }, []);

  const travelTo = useCallback(async (id: Id, closeMap = false) => {
    setTravelling(id);
    setFading(true);
    try {
      await Promise.all([
        engine.current?.prepare(id),
        new Promise((resolve) => window.setTimeout(resolve, 140)),
      ]);
      engine.current?.teleport(id);
      if (closeMap) setPanel(null);
    } finally {
      setTravelling(null);
      window.setTimeout(() => setFading(false), 60);
    }
  }, []);

  const stepWaypoint = useCallback(
    (delta: -1 | 1) => {
      if (travelling !== null) return;
      const currentIdx = waypointOrder.indexOf(point as unknown as Id);
      const base = currentIdx >= 0 ? currentIdx : 0;
      const next = waypointOrder[(base + delta + waypointOrder.length) % waypointOrder.length];
      void travelTo(next, false);
    },
    [point, travelling, travelTo, waypointOrder],
  );

  useEffect(() => {
    let cancelled = false;
    let location: Region | undefined;
    let moved = false;
    function lost() {
      engine.current?.dispose();
      engine.current = null;
      sound.current?.dispose();
      sound.current = null;
      setStatus("lost");
    }
    load()
      .then(async ({ startLake }) => {
        if (cancelled) return;
        setStatus("loading");
        setAudio(false);
        setHint(true);
        setPanel(null);
        setMenu(null);
        setTravelling(null);
        const query = new URLSearchParams(window.location.search);
        const start = waypointFromName(query.get("place"));
        const mood = Math.max(
          0,
          moods.findIndex(({ name: moodName }) => moodName === query.get("time")),
        );
        if (query.get("ui") === "0") setImmersive(true);
        engine.current = startLake(
          canvas.current!,
          (x, z, yaw) => {
            const current = region(x, z);
            if (location !== current) {
              location = current;
              setPoint(location);
            }
            if (yaw !== pose.current.yaw) {
              if (dial.current) dial.current.style.transform = `rotate(${yaw}rad)`;
              if (heading.current) heading.current.textContent = formatHeading(yaw);
            }
            pose.current.x = x;
            pose.current.z = z;
            pose.current.yaw = yaw;
          },
          () => {
            if (!moved) {
              setHint(false);
              moved = true;
            }
            setQuiet(true);
            if (quietTimer.current !== null) window.clearTimeout(quietTimer.current);
            quietTimer.current = window.setTimeout(() => setQuiet(false), 1600);
          },
          lost,
          setSailing,
          start,
          mood,
        );
        await engine.current.ready;
        if (!cancelled) {
          setTime(mood);
          setStatus("ready");
        }
      })
      .catch((error) => {
        if (cancelled || error?.name === "AbortError") return;
        console.error("场景初始化失败", error);
        lost();
      });
    const fullscreen = () => setFull(!!document.fullscreenElement);
    fullscreen();
    document.addEventListener("fullscreenchange", fullscreen);
    return () => {
      cancelled = true;
      if (quietTimer.current !== null) window.clearTimeout(quietTimer.current);
      document.removeEventListener("fullscreenchange", fullscreen);
      engine.current?.dispose();
      engine.current = null;
      sound.current?.dispose();
      sound.current = null;
    };
  }, [load, region, waypointFromName]);

  // Sync compass readout & map marker whenever panel or status transitions
  useEffect(() => {
    const modal = panel === "map" || panel === "help";
    engine.current?.pauseInput(modal, modal);
    const { x, z, yaw } = pose.current;
    if (dial.current) dial.current.style.transform = `rotate(${yaw}rad)`;
    if (heading.current) heading.current.textContent = formatHeading(yaw);
    if (marker.current) marker.current.style.transform = `translate(${x}px,${z}px) rotate(${-yaw}rad)`;

    function keys(e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return;
      if (e.code === "Escape") {
        setPanel(null);
        setMenu(null);
        setImmersive(false);
        return;
      }
      if (panel === "map" && e.code === "KeyM") {
        setPanel(null);
        return;
      }
      if (panel === "help" && (e.key === "?" || e.code === "Slash")) {
        setPanel(null);
        return;
      }
      if (panel || status !== "ready") return;

      if (e.code === "KeyH") setImmersive((v) => !v);
      else if (e.code === "KeyB") engine.current?.toggleBoat();
      else if (e.code === "KeyM") {
        setMenu(null);
        setPanel("map");
      } else if (e.code === "KeyR") {
        void travelTo(homeId, false);
      } else if (e.code === "KeyF") {
        void toggleFull();
      } else if (e.key === "?" || (e.code === "Slash" && e.shiftKey)) {
        setMenu(null);
        setPanel("help");
      } else if (e.code === "BracketLeft") {
        stepWaypoint(-1);
      } else if (e.code === "BracketRight") {
        stepWaypoint(1);
      } else if (e.key >= "1" && e.key <= "5") {
        selectTime(Number(e.key) - 1);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [panel, status, homeId, selectTime, stepWaypoint, toggleFull, travelTo]);

  // Gently auto-hide the initial whisper hint after 7s even if user just admires the view
  useEffect(() => {
    if (status !== "ready" || !hint) return;
    const id = window.setTimeout(() => setHint(false), 7000);
    return () => window.clearTimeout(id);
  }, [status, hint]);

  function closePanel() {
    setPanel(null);
  }

  function toggleSound() {
    sound.current ??= lakesideAudio();
    const { icon } = moods[time];
    sound.current.setWeather(icon === "moon", icon === "rain");
    sound.current.play(!audio);
    setAudio(!audio);
  }

  return (
    <main
      className={`tour-root${immersive ? " immersive" : ""}${panel ? " has-panel" : ""}${quiet && !menu && !panel ? " is-quiet" : ""}`}
    >
      <canvas ref={canvas} aria-label={`${name}三维场景，拖动环视，WASD 移动，B 泛舟或上岸`} />
      <div className="tour-scrim" aria-hidden="true" />
      <div className={`transition-veil${fading ? " is-active" : ""}`} aria-hidden="true" />

      {status !== "ready" ? (
        <div className="curtain" role="status">
          <div className="curtain-bg" style={{ backgroundImage: `url(${cover})` }} aria-hidden="true" />
          <div className="curtain-body">
            <span className="curtain-meta">
              {city} · {coordinates}
            </span>
            <h1>{name}</h1>
            {status === "loading" ? (
              <>
                <div className="curtain-bar" />
                <p>载入三维湖山</p>
              </>
            ) : (
              <>
                <p>无法初始化三维画布，请确认浏览器已启用 WebGL 2 与硬件加速。</p>
                <button type="button" className="curtain-retry" onClick={() => location.reload()}>
                  重新载入
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          <TourToolbar
            destination={destination}
            destinations={destinations}
            sceneMenuOpen={menu === "scenes"}
            moodMenuOpen={menu === "mood"}
            sailing={sailing}
            audio={audio}
            full={full}
            time={time}
            toggleSceneMenu={() => setMenu(menu === "scenes" ? null : "scenes")}
            closeMenus={() => setMenu(null)}
            toggleMoodMenu={() => setMenu(menu === "mood" ? null : "mood")}
            toggleBoat={() => engine.current?.toggleBoat()}
            toggleSound={toggleSound}
            toggleFull={toggleFull}
            hide={() => {
              setMenu(null);
              setImmersive(true);
            }}
            openHelp={() => {
              setMenu(null);
              setPanel("help");
            }}
            selectTime={selectTime}
          />
          <TourNavigation
            dial={dial}
            heading={heading}
            point={placeName(point)}
            sailing={sailing}
            hint={hint}
            openMap={() => {
              setMenu(null);
              setPanel("map");
            }}
            stepWaypoint={stepWaypoint}
          />
          <Joystick
            move={(x, y) => {
              engine.current?.joystick(x, y);
              setHint(false);
            }}
          />
          {immersive && (
            <button
              type="button"
              className="restore-hud"
              aria-label="显示界面 (H)"
              title="显示界面 (H)"
              onClick={() => setImmersive(false)}
            >
              <Icon name="eye" size={16} />
            </button>
          )}
          <TourDialog
            sceneName={name}
            guide={settings}
            panel={panel}
            marker={marker}
            locate={() => pose.current}
            current={sailing ? null : point}
            travelling={travelling}
            visit={(id) => void travelTo(id, true)}
            close={closePanel}
          />
        </>
      )}
    </main>
  );
}
