"use client";

import { useEffect, useRef, useState } from "react";
import { Brand, Icon } from "@/components/icons";
import { Joystick } from "@/components/joystick";
import { TourDialog } from "@/components/tour-dialog";
import { moods, TourNavigation, TourToolbar } from "@/components/tour-hud";
import { lakesideAudio } from "@/engine/audio/sound";
import type { startLake } from "@/scenes/west-lake";
import {
  homeId,
  region,
  waypointFromName,
  type RegionId,
  type WaypointId,
} from "@/scenes/west-lake/config/waypoints";

type Panel = "time" | "map" | "help" | null;

export default function Home() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof startLake> | null>(null);
  const sound = useRef<ReturnType<typeof lakesideAudio> | null>(null);
  const dial = useRef<SVGGElement>(null);
  const marker = useRef<SVGGElement>(null);
  const pose = useRef({ x: 0, z: 0, yaw: 0 });
  const [status, setStatus] = useState<"loading" | "ready" | "lost">("loading");
  const [panel, setPanel] = useState<Panel>(null);
  const [immersive, setImmersive] = useState(false);
  const [full, setFull] = useState(false);
  const [audio, setAudio] = useState(false);
  const [time, setTime] = useState(0);
  const [point, setPoint] = useState<RegionId>(homeId);
  const [travelling, setTravelling] = useState<WaypointId | null>(null);
  const [hint, setHint] = useState(true);
  const [sailing, setSailing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let location: RegionId = homeId;
    let moved = false;
    function lost() {
      engine.current?.dispose();
      engine.current = null;
      sound.current?.dispose();
      sound.current = null;
      setStatus("lost");
    }
    import("@/scenes/west-lake")
      .then(async ({ startLake }) => {
        if (cancelled) return;
        const query = new URLSearchParams(window.location.search);
        const start = waypointFromName(query.get("place"));
        const mood = Math.max(
          0,
          moods.findIndex(({ name }) => name === query.get("time")),
        );
        engine.current = startLake(
          canvas.current!,
          (x, z, yaw) => {
            const current = region(x, z);
            if (location !== current) {
              location = current;
              setPoint(location);
            }
            if (dial.current && yaw !== pose.current.yaw) dial.current.style.transform = `rotate(${yaw}rad)`;
            pose.current.x = x;
            pose.current.z = z;
            pose.current.yaw = yaw;
          },
          () => {
            if (!moved) {
              setHint(false);
              moved = true;
            }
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
    document.addEventListener("fullscreenchange", fullscreen);
    return () => {
      cancelled = true;
      document.removeEventListener("fullscreenchange", fullscreen);
      engine.current?.dispose();
      sound.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const modal = panel === "map" || panel === "help";
    engine.current?.pauseInput(!!panel, modal);
    const { x, z, yaw } = pose.current;
    if (dial.current) dial.current.style.transform = `rotate(${yaw}rad)`;
    if (marker.current) marker.current.style.transform = `translate(${x}px,${z}px) rotate(${-yaw}rad)`;
    function keys(e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return;
      if (e.code === "Escape") {
        closePanel();
        setImmersive(false);
      }
      if (!panel && status === "ready") {
        if (e.code === "KeyH") setImmersive((v) => !v);
        if (e.code === "KeyB") engine.current?.toggleBoat();
        if (e.code === "KeyM") setPanel("map");
        if (e.code === "KeyR") engine.current?.teleport(homeId);
      } else if (panel === "map" && e.code === "KeyM") closePanel();
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [panel, status]);

  useEffect(() => {
    if (panel !== "map" || travelling === null) return;
    let active = true;
    void engine.current?.prepare(travelling).then(() => {
      if (!active) return;
      engine.current?.teleport(travelling);
      setTravelling(null);
      setPanel(null);
    });
    return () => {
      active = false;
    };
  }, [panel, travelling]);

  function closePanel() {
    setTravelling(null);
    setPanel(null);
  }

  function selectTime(index: number) {
    const { icon } = moods[index];
    engine.current?.setMood(index);
    sound.current?.setWeather(icon === "moon", icon === "rain");
    setTime(index);
    setPanel(null);
  }

  function toggleSound() {
    sound.current ??= lakesideAudio();
    const { icon } = moods[time];
    sound.current.setWeather(icon === "moon", icon === "rain");
    sound.current.play(!audio);
    setAudio(!audio);
  }

  async function toggleFull() {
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
  }

  return (
    <main className={immersive ? "immersive" : ""}>
      <canvas ref={canvas} aria-label="西湖三维场景，拖动环视，使用 WASD 移动，B 泛舟或上岸" />
      <div className="vignette" />
      {status !== "ready" ? (
        <div className="splash" role="status">
          <Brand />
          {status === "loading" ? (
            <>
              <div className="loading" />
              <p>正在铺开湖光山色</p>
            </>
          ) : (
            <>
              <p>无法显示三维场景，请确认浏览器已启用 WebGL 2 和硬件加速。</p>
              <button onClick={() => location.reload()}>重新载入</button>
            </>
          )}
        </div>
      ) : (
        <>
          <TourToolbar
            sailing={sailing}
            audio={audio}
            full={full}
            time={time}
            timeOpen={panel === "time"}
            toggleBoat={() => engine.current?.toggleBoat()}
            toggleSound={toggleSound}
            toggleFull={toggleFull}
            hide={() => setImmersive(true)}
            toggleTime={() => setPanel(panel === "time" ? null : "time")}
            selectTime={selectTime}
          />
          <TourNavigation
            dial={dial}
            point={point}
            sailing={sailing}
            hint={hint}
            openMap={() => setPanel("map")}
            openHelp={() => setPanel("help")}
          />
          <Joystick
            move={(x, y) => {
              engine.current?.joystick(x, y);
              setHint(false);
            }}
          />
          {immersive && (
            <button
              className="round glass restore"
              aria-label="显示界面 (H)"
              onClick={() => setImmersive(false)}
            >
              <Icon name="eye" />
            </button>
          )}
          <TourDialog
            panel={panel === "time" ? null : panel}
            marker={marker}
            current={sailing ? null : point}
            travelling={travelling}
            visit={setTravelling}
            close={closePanel}
          />
        </>
      )}
    </main>
  );
}
