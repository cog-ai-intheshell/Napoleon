import { distance, rectCenter } from "@/lib/utils/geometry";
import type { BattleState, Faction, FactionId, Unit, UnitType } from "@/lib/simulation/types";
import { UNIT_TYPES } from "@/lib/simulation/types";

export function getAliveUnits(units: Unit[], factionId?: FactionId): Unit[] {
  return units.filter((unit) => unit.state !== "dead" && unit.health > 0 && (!factionId || unit.factionId === factionId));
}

export function summarizeFaction(state: BattleState, faction: Faction) {
  const alive = getAliveUnits(state.units, faction.id);
  const totalHealth = alive.reduce((sum, unit) => sum + unit.health, 0);
  const totalSupply = alive.reduce((sum, unit) => sum + unit.supply, 0);
  const aliveByType = UNIT_TYPES.reduce<Record<UnitType, number>>(
    (summary, type) => {
      summary[type] = alive.filter((unit) => unit.type === type).length;
      return summary;
    },
    {} as Record<UnitType, number>
  );

  return {
    factionId: faction.id,
    name: faction.name,
    aliveUnits: alive.length,
    aliveByType,
    averageHealth: alive.length > 0 ? totalHealth / alive.length : 0,
    totalHealth,
    kills: faction.kills,
    currentStrategy: faction.currentStrategy,
    commanderAlive: aliveByType.commander > 0,
    artilleryAlive: aliveByType.artillery,
    averageSupply: alive.length > 0 ? totalSupply / alive.length : 0,
    eliminated: faction.eliminated
  };
}

export function getCenterControl(state: BattleState): {
  controllingFactionId: FactionId | null;
  presenceByFaction: Record<FactionId, number>;
} {
  const center = state.terrainZones.find((zone) => zone.kind === "center");
  const centerPoint = center ? rectCenter(center) : { x: state.config.width / 2, y: state.config.height / 2 };
  const radius = center ? Math.max(center.width, center.height) * 0.58 : 150;
  const presenceByFaction = state.factions.reduce<Record<FactionId, number>>((summary, faction) => {
    summary[faction.id] = 0;
    return summary;
  }, {} as Record<FactionId, number>);

  for (const unit of getAliveUnits(state.units)) {
    const controlValue = unit.type === "commander" ? 3 : unit.type === "artillery" ? 1.5 : 1;

    if (distance(unit.position, centerPoint) <= radius) {
      presenceByFaction[unit.factionId] += controlValue;
    }
  }

  const sorted = Object.entries(presenceByFaction).sort((a, b) => b[1] - a[1]) as Array<[FactionId, number]>;
  const controllingFactionId = sorted[0] && sorted[0][1] > 0 && sorted[0][1] > (sorted[1]?.[1] ?? 0) + 1 ? sorted[0][0] : null;

  return { controllingFactionId, presenceByFaction };
}

export function centerControlScore(state: BattleState, factionId: FactionId): number {
  const control = getCenterControl(state);
  const presence = control.presenceByFaction[factionId] ?? 0;
  const controlBonus = control.controllingFactionId === factionId ? 35 : 0;

  return presence * 3 + controlBonus;
}

export function calculateFactionScore(state: BattleState, faction: Faction): number {
  const alive = getAliveUnits(state.units, faction.id);
  const totalRemainingHealth = alive.reduce((sum, unit) => sum + unit.health, 0);
  const objectiveScore = state.objectives.reduce((sum, objective) => {
    const progress = objective.progressByFaction[faction.id] ?? 0;
    const completion = objective.completedByFactionId === faction.id ? 60 : 0;
    return sum + progress * 25 + completion;
  }, 0);

  return Math.round(alive.length * 10 + totalRemainingHealth * 0.2 + faction.kills * 15 + centerControlScore(state, faction.id) + objectiveScore);
}

export function calculateScores(state: BattleState): Faction[] {
  return state.factions.map((faction) => ({
    ...faction,
    score: calculateFactionScore(state, faction)
  }));
}
