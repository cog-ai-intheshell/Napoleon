import { rectCenter } from "@/lib/utils/geometry";
import type {
  BattleState,
  CommanderOrder,
  Faction,
  FactionId,
  Unit,
  UnitBehavior,
  UnitType,
  Vector2
} from "@/lib/simulation/types";

function getWeakestEnemy(state: BattleState, factionId: FactionId): FactionId | null {
  const candidates = state.factions
    .filter((faction) => faction.id !== factionId && !faction.eliminated)
    .map((faction) => {
      const health = state.units
        .filter((unit) => unit.factionId === faction.id && unit.state !== "dead")
        .reduce((sum, unit) => sum + unit.health, 0);

      return { factionId: faction.id, health };
    })
    .filter((candidate) => candidate.health > 0)
    .sort((a, b) => a.health - b.health);

  return candidates[0]?.factionId ?? null;
}

function priorityTargetType(order: CommanderOrder): UnitType | undefined {
  if (order.priority === "destroy_artillery") {
    return "artillery";
  }

  if (order.priority === "kill_commander") {
    return "commander";
  }

  return undefined;
}

function flankPoint(state: BattleState, faction: Faction, intent: "left_flank" | "right_flank"): Vector2 {
  const spawnCenter = rectCenter(faction.spawnArea);
  const fromTop = spawnCenter.y < state.config.height / 2;
  const leftLane = intent === "left_flank";
  const x = leftLane ? state.config.width * 0.18 : state.config.width * 0.82;
  const y = fromTop ? state.config.height * 0.72 : state.config.height * 0.28;

  return { x, y };
}

function targetDestination(state: BattleState, order: CommanderOrder, fallbackFactionId: FactionId | null): Vector2 {
  const targetFaction = state.factions.find((faction) => faction.id === (order.targetFactionId ?? fallbackFactionId));

  if (!targetFaction) {
    return { x: state.config.width / 2, y: state.config.height / 2 };
  }

  return rectCenter(targetFaction.spawnArea);
}

export function interpretOrderForUnit(params: {
  state: BattleState;
  faction: Faction;
  unit: Unit;
  order: CommanderOrder;
}): UnitBehavior {
  const { state, faction, order } = params;
  const fallbackTargetFactionId = getWeakestEnemy(state, faction.id);
  const targetFactionId = order.targetFactionId ?? fallbackTargetFactionId;
  const center = { x: state.config.width / 2, y: state.config.height / 2 };
  const spawnCenter = rectCenter(faction.spawnArea);
  const priority = order.priority;
  const priorityType = priorityTargetType(order);

  if (order.strategy === "retreat" || order.movementIntent === "retreat") {
    return {
      mode: "retreat",
      destination: spawnCenter,
      targetFactionId,
      priority,
      priorityTargetType: priorityType,
      issuedAtTick: state.tick
    };
  }

  if (order.strategy === "defensive" || order.strategy === "hold_position" || order.movementIntent === "hold") {
    return {
      mode: "hold_position",
      destination: spawnCenter,
      targetFactionId,
      priority,
      priorityTargetType: priorityType,
      issuedAtTick: state.tick
    };
  }

  if (order.strategy === "flank" || order.movementIntent === "left_flank" || order.movementIntent === "right_flank") {
    const intent = order.movementIntent === "right_flank" ? "right_flank" : "left_flank";
    const rallyPoint = flankPoint(state, faction, intent);
    const cavalryBias = params.unit.type === "cavalry" ? targetDestination(state, order, fallbackTargetFactionId) : rallyPoint;

    return {
      mode: "flank",
      destination: cavalryBias,
      rallyPoint,
      targetFactionId,
      priority,
      priorityTargetType: priorityType,
      issuedAtTick: state.tick
    };
  }

  if (order.strategy === "focus_fire" || order.priority === "destroy_artillery" || order.priority === "kill_commander") {
    return {
      mode: "focus_fire",
      destination: targetDestination(state, order, fallbackTargetFactionId),
      targetFactionId,
      priority,
      priorityTargetType: priorityType,
      issuedAtTick: state.tick
    };
  }

  return {
    mode: "attack_move",
    destination: order.movementIntent === "center_push" ? center : targetDestination(state, order, fallbackTargetFactionId),
    targetFactionId,
    priority,
    priorityTargetType: priorityType,
    issuedAtTick: state.tick
  };
}
