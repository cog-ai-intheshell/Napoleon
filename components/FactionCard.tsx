"use client";

import { UNIT_TYPES, UNIT_TYPE_SHORT_LABELS } from "@/lib/simulation/types";
import type { BattleState, Faction } from "@/lib/simulation/types";
import { summarizeFaction } from "@/lib/simulation/scoring";

interface FactionCardProps {
  battle: BattleState;
  faction: Faction;
}

export function FactionCard({ battle, faction }: FactionCardProps) {
  const summary = summarizeFaction(battle, faction);
  const averageHealth = Math.round(summary.averageHealth);
  const averageSupply = Math.round(summary.averageSupply);

  return (
    <article className="faction-card">
      <div className="faction-card-header">
        <div>
          <div className="faction-title">
            <span className="swatch" style={{ backgroundColor: faction.color }} />
            <h3>{faction.name}</h3>
          </div>
          <p>{faction.commanderName}</p>
        </div>
        <div className="faction-score">{faction.score}</div>
      </div>

      <div className="faction-mini-grid">
        <div>
          <span>Alive</span>
          <strong>{summary.aliveUnits}</strong>
        </div>
        <div>
          <span>Avg HP</span>
          <strong>{averageHealth}</strong>
        </div>
        <div>
          <span>Kills</span>
          <strong>{summary.kills}</strong>
        </div>
        <div>
          <span>Supply</span>
          <strong>{averageSupply}</strong>
        </div>
      </div>

      <div className="unit-pills">
        {UNIT_TYPES.map((type) => (
          <span key={type}>{UNIT_TYPE_SHORT_LABELS[type]} {summary.aliveByType[type]}</span>
        ))}
      </div>

      <div className="strategy-row">
        <span>Strategy</span>
        <strong>{faction.currentStrategy}</strong>
        <span>Doctrine R{faction.doctrine.learnedRounds} · OBJ {faction.doctrine.objectiveBias.toFixed(2)}</span>
        <p className="commander-message">{faction.commanderMessage}</p>
      </div>
    </article>
  );
}
