"use client";

import { useEffect, useRef } from "react";
import type { BattleEvent, BattleState, FactionId } from "@/lib/simulation/types";

interface BattleLogProps {
  battle: BattleState;
}

function eventColor(event: BattleEvent): string {
  switch (event.type) {
    case "commander":
      return "event-commander";
    case "combat":
      return "event-combat";
    case "death":
      return "event-death";
    case "elimination":
      return "event-elimination";
    case "victory":
      return "event-victory";
    case "system":
      return "event-system";
  }
}

function factionColor(battle: BattleState, factionId: FactionId | null): string {
  if (!factionId) {
    return "#94a3b8";
  }

  return battle.factions.find((faction) => faction.id === factionId)?.color ?? "#94a3b8";
}

export function BattleLog({ battle }: BattleLogProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [battle.events.length]);

  return (
    <aside className="data-card battle-log-card">
      <div className="battle-log-header">
        <h2>Battle Logs</h2>
        <span className="battle-log-count">{battle.events.length}</span>
      </div>
      <div ref={listRef} className="battle-log-list thin-scrollbar">
        <div className="battle-log-inner">
          {battle.events.map((event) => (
            <div key={event.id} className="battle-log-row">
              <span className="battle-log-time">[{event.timestamp}]</span>
              <span className="battle-log-dot" style={{ backgroundColor: factionColor(battle, event.factionId) }} />
              <span className={eventColor(event)}>{event.message}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
