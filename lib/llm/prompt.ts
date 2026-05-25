import { getCenterControl, summarizeFaction } from "@/lib/simulation/scoring";
import type { BattleState, CommanderInput, FactionId, Unit, Vector2 } from "@/lib/simulation/types";
import { distance } from "@/lib/utils/geometry";

export const COMMANDER_SYSTEM_PROMPT =
  "You are a military commander controlling one faction in a real-time battle simulation. You must output only valid JSON. Your objective is to maximize the survival and victory probability of your faction. You do not control individual units directly. You choose high-level strategy.";

export function buildCommanderUserPrompt(input: CommanderInput): string {
  return [
    `Faction: ${input.factionName}`,
    `Current tick: ${input.currentTick}`,
    `Elapsed seconds: ${Math.round(input.elapsedSeconds)}`,
    `Own faction status: ${JSON.stringify(input.ownFaction)}`,
    `Enemy factions status: ${JSON.stringify(input.enemies)}`,
    `Nearby threats: ${JSON.stringify(input.nearbyThreats)}`,
    `Center control: ${JSON.stringify(input.centerControl)}`,
    `Battle royale pressure: ${JSON.stringify(input.battleRoyale)}`,
    `Dynamic objectives: ${JSON.stringify(input.objectives)}`,
    `Diplomacy pacts: ${JSON.stringify(input.diplomacy)}`,
    `Recent battle events: ${JSON.stringify(input.recentEvents.map((event) => `[${event.timestamp}] ${event.message}`))}`,
    `Last strategy: ${input.lastStrategy}`,
    "Return only JSON matching this schema:",
    '{"strategy":"aggressive|defensive|flank|retreat|hold_position|focus_fire","targetFactionId":"chatgpt|claude|gemini|grok|null","movementIntent":"advance|retreat|left_flank|right_flank|center_push|hold","priority":"preserve_units|kill_commander|capture_center|destroy_artillery","message":"short commander log"}'
  ].join("\n");
}

export function buildCommanderMessages(input: CommanderInput) {
  return [
    { role: "system" as const, content: COMMANDER_SYSTEM_PROMPT },
    { role: "user" as const, content: buildCommanderUserPrompt(input) }
  ];
}

function averagePosition(units: Unit[]): Vector2 {
  if (units.length === 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: units.reduce((sum, unit) => sum + unit.position.x, 0) / units.length,
    y: units.reduce((sum, unit) => sum + unit.position.y, 0) / units.length
  };
}

export function createCommanderInput(state: BattleState, factionId: FactionId): CommanderInput {
  const faction = state.factions.find((candidate) => candidate.id === factionId);

  if (!faction) {
    throw new Error(`Unknown faction: ${factionId}`);
  }

  const ownUnits = state.units.filter((unit) => unit.factionId === factionId && unit.state !== "dead");
  const ownCenter = averagePosition(ownUnits);
  const ownFaction = summarizeFaction(state, faction);
  const enemies = state.factions.filter((candidate) => candidate.id !== factionId).map((candidate) => summarizeFaction(state, candidate));
  const centerControl = getCenterControl(state);
  const activeCrates = state.lootCrates.filter((crate) => !crate.claimedByUnitId).length;
  const ownUnitsOutsideSafeZone = state.safeZone
    ? ownUnits.filter((unit) => distance(unit.position, state.safeZone!.center) > state.safeZone!.radius).length
    : 0;
  const nearbyThreats = enemies
    .filter((enemy) => enemy.aliveUnits > 0)
    .map((enemy) => {
      const enemyUnits = state.units.filter((unit) => unit.factionId === enemy.factionId && unit.state !== "dead");
      const enemyCenter = averagePosition(enemyUnits);
      const nearbyCount = enemyUnits.filter((unit) => distance(unit.position, ownCenter) <= 210).length;

      return {
        factionId: enemy.factionId,
        distance: Math.round(distance(ownCenter, enemyCenter)),
        count: nearbyCount
      };
    })
    .sort((a, b) => a.distance - b.distance);

  return {
    factionId,
    factionName: faction.name,
    currentTick: state.tick,
    elapsedSeconds: state.elapsedSeconds,
    ownFaction,
    enemies,
    nearbyThreats,
    centerControl: {
      controllingFactionId: centerControl.controllingFactionId,
      ownPresence: centerControl.presenceByFaction[factionId] ?? 0,
      enemyPresence: Object.entries(centerControl.presenceByFaction)
        .filter(([id]) => id !== factionId)
        .reduce((sum, [, value]) => sum + value, 0)
    },
    battleRoyale: {
      safeZoneRadius: state.safeZone?.radius ?? null,
      ownUnitsOutsideSafeZone,
      activeCrates
    },
    objectives: state.objectives.map((objective) => ({
      id: objective.id,
      label: objective.label,
      controllingFactionId: objective.controllingFactionId,
      ownProgress: objective.progressByFaction[factionId] ?? 0,
      completedByFactionId: objective.completedByFactionId
    })),
    diplomacy: state.diplomacy.map((pact) => ({
      factions: pact.factions,
      status: pact.status,
      endsAtTick: pact.endsAtTick
    })),
    recentEvents: state.events.slice(-12),
    lastStrategy: faction.currentStrategy
  };
}
