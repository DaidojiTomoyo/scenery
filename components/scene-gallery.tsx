"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "./icons";
import type { SceneDestination } from "./tours/destinations";

export function SceneGallery({ items }: { items: readonly SceneDestination[] }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const swipeStart = useRef<number | null>(null);
  const active = items[index] ?? items[0];

  const step = useCallback(
    (delta: -1 | 1) => {
      setIndex((prev) => (prev + delta + items.length) % items.length);
    },
    [items.length],
  );

  // Preserve compatibility with legacy `/?place=...` West Lake deep links.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.has("place") || query.has("time")) {
      router.replace(`/west-lake${window.location.search}`);
    }
  }, [router]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        step(1);
      } else if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        step(-1);
      } else if (e.code === "Enter" && document.activeElement === document.body) {
        router.push(active.href);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active.href, router, step]);

  return (
    <main
      className="gallery-root"
      onTouchStart={(e) => {
        swipeStart.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (swipeStart.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? swipeStart.current) - swipeStart.current;
        swipeStart.current = null;
        if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
      }}
    >
      {/* Full-bleed crossfading architectural plates */}
      <div className="gallery-stage" aria-hidden="true">
        {items.map((item, i) => (
          <div
            key={item.id}
            className={`stage-plate${i === index ? " is-active" : ""}`}
            style={{ backgroundImage: `url(${item.cover})` }}
          />
        ))}
        <div className="gallery-scrim" />
      </div>

      {/* Top exhibition header */}
      <header className="gallery-header">
        <div className="gallery-brand">
          <span className="brand-mark">景录</span>
          <span className="brand-rule" aria-hidden="true" />
          <span className="brand-sub">三维山水漫游志</span>
        </div>
        <div className="gallery-counter">
          <span className="counter-key">← → 切换</span>
          <span className="counter-num">
            {String(index + 1).padStart(2, "0")}
            <em> / {String(items.length).padStart(2, "0")}</em>
          </span>
        </div>
      </header>

      {/* Main editorial centerpiece */}
      <section className="gallery-hero" aria-live="polite">
        <div className="hero-meta">
          <span className="hero-idx">{active.index}</span>
          <span className="meta-dot" aria-hidden="true">
            ·
          </span>
          <span>
            {active.region} · {active.city}
          </span>
          <span className="meta-dot" aria-hidden="true">
            ·
          </span>
          <span className="hero-coord">{active.coordinates}</span>
        </div>

        <h1 className="hero-title">{active.name}</h1>
        <p className="hero-summary">{active.summary}</p>

        <div className="hero-specs">
          {active.metrics.map((metric, i) => (
            <span key={metric}>
              {i > 0 && <i className="spec-sep" aria-hidden="true" />}
              {metric}
            </span>
          ))}
        </div>

        <div className="hero-actions">
          <Link href={active.href} prefetch={false} className="enter-btn">
            <span>进入漫游</span>
            <Icon name="arrowRight" size={16} />
          </Link>
        </div>

        <div className="hero-spots" aria-label={`${active.name}精选视点直达`}>
          <span className="spots-label">直达视点</span>
          <div className="spots-links">
            {active.highlights.map((spot) => (
              <Link
                key={spot}
                href={`${active.href}?place=${encodeURIComponent(spot)}`}
                prefetch={false}
                className="spot-link"
              >
                {spot}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom scalable scene index rail */}
      <footer className="gallery-footer">
        <nav className="plate-rail" aria-label="全部收录景区">
          {items.map((item, i) => {
            const isActive = i === index;
            return (
              <button
                key={item.id}
                type="button"
                className={`plate-card${isActive ? " is-active" : ""}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => {
                  if (isActive) router.push(item.href);
                  else setIndex(i);
                }}
              >
                <span className="plate-bar" aria-hidden="true" />
                <div className="plate-inner">
                  <div
                    className="plate-thumb"
                    style={{ backgroundImage: `url(${item.cover})` }}
                    aria-hidden="true"
                  />
                  <div className="plate-info">
                    <span className="plate-kicker">
                      {item.index} · {item.city}
                    </span>
                    <strong>{item.name}</strong>
                    <small>{item.metrics[0]}</small>
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="rail-arrows" aria-label="翻阅景区">
          <button type="button" onClick={() => step(-1)} aria-label="上一个景区">
            <Icon name="left" size={16} />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="下一个景区">
            <Icon name="right" size={16} />
          </button>
        </div>
      </footer>
    </main>
  );
}
