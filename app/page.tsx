"use client";

import { useEffect, useRef, useState } from "react";
import { BattleLog } from "@/components/BattleLog";
import { BattlefieldCanvas } from "@/components/BattlefieldCanvas";
import { ControlPanel } from "@/components/ControlPanel";
import { FactionCard } from "@/components/FactionCard";
import { FilledExitFullscreenIcon, FilledFullscreenIcon } from "@/components/FilledIcons";
import { useBattleStore } from "@/store/battleStore";
import { formatTickTime } from "@/lib/utils/logger";
import { getAliveUnits } from "@/lib/simulation/scoring";

type InterfaceTheme = "light" | "dark";

const THEME_STORAGE_KEY = "napole0n-theme";

export default function Home() {
  const simulationRef = useRef<HTMLElement | null>(null);
  const didRestoreThemeRef = useRef(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [theme, setTheme] = useState<InterfaceTheme>("dark");
  const battle = useBattleStore((state) => state.battle);
  const isRunning = useBattleStore((state) => state.isRunning);
  const speed = useBattleStore((state) => state.speed);
  const tick = useBattleStore((state) => state.tick);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const interval = window.setInterval(() => {
      tick();
    }, 1000 / (battle.config.tickRate * speed));

    return () => window.clearInterval(interval);
  }, [battle.config.tickRate, isRunning, speed, tick]);

  useEffect(() => {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark";
    const frame = window.requestAnimationFrame(() => setTheme(storedTheme));

    document.body.dataset.theme = storedTheme;

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!didRestoreThemeRef.current) {
      didRestoreThemeRef.current = true;
      return;
    }

    document.body.dataset.theme = theme;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const syncFullscreen = () => {
      if (!document.fullscreenElement) {
        setIsExpanded(false);
      }
    };

    document.addEventListener("fullscreenchange", syncFullscreen);

    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const winner = battle.winnerFactionId ? battle.factions.find((faction) => faction.id === battle.winnerFactionId) : null;
  const aliveUnits = getAliveUnits(battle.units).length;
  const totalKills = battle.factions.reduce((sum, faction) => sum + faction.kills, 0);
  const leader = [...battle.factions].sort((a, b) => b.score - a.score)[0];
  const activeCrates = battle.lootCrates.filter((crate) => !crate.claimedByUnitId).length;
  const completedObjectives = battle.objectives.filter((objective) => objective.completedByFactionId).length;
  const activePacts = battle.diplomacy.filter((pact) => pact.status !== "betrayed" && pact.endsAtTick >= battle.tick).length;
  const safeZoneRadius = battle.safeZone ? Math.round(battle.safeZone.radius) : null;
  const toggleFullscreen = async () => {
    if (isExpanded) {
      if (document.fullscreenElement === simulationRef.current) {
        await document.exitFullscreen();
      }

      setIsExpanded(false);
      return;
    }

    setIsExpanded(true);

    try {
      await simulationRef.current?.requestFullscreen();
    } catch {
      // Keep the CSS fullscreen fallback when native fullscreen is unavailable.
    }
  };
  const toggleTheme = () => setTheme((currentTheme) => (currentTheme === "dark" ? "light" : "dark"));

  return (
    <main className="app-shell">
      <aside className="sidebar thin-scrollbar">
        <div className="sidebar-inner">
          <header className="brand">
            <p className="brand-kicker">AI battle lab</p>
            <h1>Project Napoleon</h1>
            <p>Autonomous commanders, compact telemetry, live tactical canvas.</p>
          </header>

          <ControlPanel />

          <section className="control-section">
            <h2>Factions</h2>
            <div className="faction-stack">
              {battle.factions.map((faction) => (
                <FactionCard key={faction.id} battle={battle} faction={faction} />
              ))}
            </div>
          </section>
        </div>
      </aside>

      <section className="workspace">
        <article ref={simulationRef} className={`simulation-card ${isExpanded ? "is-expanded" : ""}`}>
          <header className="sim-header">
            <div className="header-actions">
              <button
                type="button"
                className="header-button icon-header-button"
                aria-label={isExpanded ? "Exit fullscreen" : "Enter fullscreen"}
                title={isExpanded ? "Exit fullscreen" : "Enter fullscreen"}
                onClick={toggleFullscreen}
              >
                {isExpanded ? <FilledExitFullscreenIcon className="filled-icon" size={18} /> : <FilledFullscreenIcon className="filled-icon" size={18} />}
              </button>
              <button
                type="button"
                className="header-button theme-toggle-button"
                aria-label={theme === "dark" ? "Enable light mode" : "Enable dark mode"}
                aria-pressed={theme === "dark"}
                suppressHydrationWarning
                title={theme === "dark" ? "Enable light mode" : "Enable dark mode"}
                onClick={toggleTheme}
              >
                {theme === "dark" ? "☀" : "☾"}
              </button>
              <div className="status-chip">
                <span>Timer</span>
                {formatTickTime(battle.tick, battle.config.tickRate)}
              </div>
              <div className="status-chip">
                <span>Status</span>
                {battle.status}
              </div>
              <div className="status-chip">
                <span>Leader</span>
                {winner?.name ?? leader?.name ?? "None"}
              </div>
            </div>
            <h2>Battlefield</h2>
            <p>Tick {battle.tick} / {battle.config.maxTicks}</p>
          </header>

          <div className="scene-frame">
            <BattlefieldCanvas battle={battle} />
            <div className="canvas-overlay">
              <span className="chip">{aliveUnits} alive</span>
              <span className="chip">{totalKills} kills</span>
              <span className="chip">{activeCrates} crates</span>
              {safeZoneRadius ? <span className="chip">zone {safeZoneRadius}</span> : null}
              <span className="chip">{battle.config.tickRate} tps</span>
            </div>
          </div>
        </article>

        <div className="bottom-grid">
          <section className="data-card metrics-card">
            <h2>Battle Data</h2>
            <div className="metrics-grid">
              <div className="metric">
                <span>Alive units</span>
                <strong>{aliveUnits}</strong>
              </div>
              <div className="metric">
                <span>Total kills</span>
                <strong>{totalKills}</strong>
              </div>
              <div className="metric">
                <span>Top score</span>
                <strong>{leader?.score ?? 0}</strong>
              </div>
              <div className="metric">
                <span>Winner</span>
                <strong>{winner?.name ?? "Pending"}</strong>
              </div>
              <div className="metric">
                <span>Events</span>
                <strong>{battle.events.length}</strong>
              </div>
              <div className="metric">
                <span>Speed</span>
                <strong>{speed}x</strong>
              </div>
              <div className="metric">
                <span>Objectives</span>
                <strong>{completedObjectives}/{battle.objectives.length}</strong>
              </div>
              <div className="metric">
                <span>Diplomacy</span>
                <strong>{activePacts}</strong>
              </div>
              <div className="metric">
                <span>Replay frames</span>
                <strong>{battle.replayFrames.length}</strong>
              </div>
              <div className="metric">
                <span>Heat points</span>
                <strong>{battle.heatmap.length}</strong>
              </div>
            </div>
          </section>

          <BattleLog battle={battle} />
        </div>
      </section>
    </main>
  );
}
