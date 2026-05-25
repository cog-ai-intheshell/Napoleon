"use client";

import { Download, Gauge, Radio, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { CSSProperties } from "react";
import { FilledPauseIcon, FilledPlayIcon } from "@/components/FilledIcons";
import { ARMY_COMPOSITION_LIMITS, COMBAT_UNIT_TYPES, UNIT_TYPE_LABELS } from "@/lib/simulation/types";
import type { SimulationFeatureFlags } from "@/lib/simulation/types";
import type { BattleSpeed } from "@/store/battleStore";
import { useBattleStore } from "@/store/battleStore";

const speeds: BattleSpeed[] = [0.5, 1, 2, 4];
type RangeStyle = CSSProperties & { "--range-progress": string };
const featureLabels: Array<[keyof SimulationFeatureFlags, string]> = [
  ["battleRoyale", "Battle Royale"],
  ["survival", "Survival resources"],
  ["intelOverlay", "Heatmaps + trails"],
  ["dynamicObjectives", "Dynamic objectives"],
  ["mapEvents", "Map events"],
  ["diplomacy", "AI diplomacy"],
  ["evolution", "Round learning"],
  ["replay", "Replay frames"]
];

export function ControlPanel() {
  const battle = useBattleStore((state) => state.battle);
  const isRunning = useBattleStore((state) => state.isRunning);
  const speed = useBattleStore((state) => state.speed);
  const realMode = useBattleStore((state) => state.realMode);
  const armyComposition = useBattleStore((state) => state.armyComposition);
  const featureFlags = useBattleStore((state) => state.featureFlags);
  const startBattle = useBattleStore((state) => state.startBattle);
  const pauseBattle = useBattleStore((state) => state.pauseBattle);
  const restartBattle = useBattleStore((state) => state.restartBattle);
  const setSpeed = useBattleStore((state) => state.setSpeed);
  const setRealMode = useBattleStore((state) => state.setRealMode);
  const setArmyUnitCount = useBattleStore((state) => state.setArmyUnitCount);
  const toggleArmyUnitType = useBattleStore((state) => state.toggleArmyUnitType);
  const setFeatureFlag = useBattleStore((state) => state.setFeatureFlag);
  const combatUnitsPerArmy = COMBAT_UNIT_TYPES.reduce((sum, type) => sum + armyComposition[type], 0);
  const totalUnitsPerArmy = combatUnitsPerArmy + 1;

  const exportLogs = () => {
    const blob = new Blob([JSON.stringify(battle.events, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `napole0n-battle-log-${battle.config.seed}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="control-section">
      <h2>Simulation</h2>
      <div className="control-stack">
        <div className="sidebar-action-row">
        <button
          type="button"
          onClick={isRunning ? pauseBattle : startBattle}
          className="primary-button"
        >
          {isRunning ? <FilledPauseIcon className="filled-icon" size={16} /> : <FilledPlayIcon className="filled-icon" size={16} />}
          {isRunning ? "Pause" : battle.status === "paused" ? "Resume" : "Start"}
        </button>
        <button
          type="button"
          onClick={restartBattle}
          className="secondary-button"
        >
          <RotateCcw size={16} />
          Restart
        </button>
        <button
          type="button"
          onClick={exportLogs}
          className="secondary-button"
        >
          <Download size={16} />
          Export JSON
        </button>
      </div>

        <div>
          <label className="toggle-field" aria-label="Simulation speed">
            <span className="toggle-copy">
              <Gauge size={16} />
              Speed
            </span>
            <span>{speed}x</span>
          </label>
          <div className="segmented-control">
            {speeds.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setSpeed(value)}
                aria-pressed={speed === value}
              >
                {value}x
              </button>
            ))}
          </div>
        </div>

        <label className="toggle-field">
          <span className="toggle-copy">
            <Radio size={16} />
            {realMode ? "Real LLM" : "Mock"}
          </span>
          <input
            type="checkbox"
            checked={realMode}
            onChange={(event) => setRealMode(event.target.checked)}
          />
        </label>

        <div className="feature-toggle-list">
          {featureLabels.map(([feature, label]) => (
            <label className="toggle-field compact-toggle" key={feature}>
              <span>{label}</span>
              <input
                type="checkbox"
                checked={featureFlags[feature]}
                onChange={(event) => setFeatureFlag(feature, event.target.checked)}
              />
            </label>
          ))}
        </div>

        <div className="army-builder">
          <div className="army-builder-header">
            <span className="toggle-copy">
              <SlidersHorizontal size={16} />
              Army size
            </span>
            <strong>{totalUnitsPerArmy}/team</strong>
          </div>

          <div className="unit-control-list">
            {COMBAT_UNIT_TYPES.map((type) => {
              const count = armyComposition[type];
              const enabled = count > 0;
              const max = ARMY_COMPOSITION_LIMITS[type];
              const rangeStyle = { "--range-progress": `${(count / max) * 100}%` } as RangeStyle;

              return (
                <div className="army-unit-control" key={type}>
                  <label className="toggle-field" htmlFor={`army-toggle-${type}`}>
                    <span>{UNIT_TYPE_LABELS[type]}</span>
                    <input
                      id={`army-toggle-${type}`}
                      type="checkbox"
                      checked={enabled}
                      onChange={() => toggleArmyUnitType(type)}
                    />
                  </label>
                  <label className="slider-field" htmlFor={`army-slider-${type}`}>
                    <span>Units</span>
                    <output>{count}</output>
                    <input
                      id={`army-slider-${type}`}
                      type="range"
                      min={0}
                      max={max}
                      value={count}
                      style={rangeStyle}
                      onChange={(event) => setArmyUnitCount(type, Number(event.target.value))}
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
