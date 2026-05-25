import { clampToBattlefield, distance, moveToward, obstaclePush, pointInZone } from "@/lib/utils/geometry";
import { selectTargetForUnit } from "@/lib/simulation/combat";
import type { BattleState, Unit, Vector2 } from "@/lib/simulation/types";

function terrainMovementModifier(state: BattleState, position: Vector2): number {
  const activeZones = state.terrainZones.filter((zone) => pointInZone(position, zone));

  if (activeZones.length === 0) {
    return 1;
  }

  return activeZones.reduce((modifier, zone) => modifier * zone.movementModifier, 1);
}

function resolveDestination(state: BattleState, unit: Unit, units: Unit[]): Vector2 {
  const order = unit.currentOrder;

  if (order.mode === "retreat" || order.mode === "hold_position") {
    return order.destination;
  }

  if (order.mode === "flank" && order.rallyPoint && distance(unit.position, order.rallyPoint) > 44) {
    return order.rallyPoint;
  }

  const target = selectTargetForUnit(unit, units, undefined, state);

  if (target) {
    return target.position;
  }

  return order.destination;
}

export function updateMovement(state: BattleState, units: Unit[]): void {
  const secondsPerTick = 1 / state.config.tickRate;

  for (const unit of units) {
    if (unit.state === "dead" || unit.health <= 0) {
      continue;
    }

    const order = unit.currentOrder;
    const inRangeTarget = selectTargetForUnit(unit, units, unit.attackRange, state);

    if (inRangeTarget && order.mode !== "retreat") {
      unit.state = "attacking";
      unit.targetId = inRangeTarget.id;
      unit.velocity = { x: 0, y: 0 };
      continue;
    }

    const destination = resolveDestination(state, unit, units);
    const holdRadius = unit.type === "artillery" ? 70 : unit.type === "archer" ? 58 : 46;
    const shouldHold = order.mode === "hold_position" && distance(unit.position, destination) <= holdRadius;

    if (shouldHold) {
      unit.state = "idle";
      unit.velocity = { x: 0, y: 0 };
      unit.targetId = null;
      continue;
    }

    const oldPosition = { ...unit.position };
    const speed = unit.movementSpeed * terrainMovementModifier(state, unit.position) * secondsPerTick;
    let nextPosition = moveToward(unit.position, destination, speed);

    for (const obstacle of state.obstacles) {
      nextPosition = obstaclePush(nextPosition, obstacle);
    }

    nextPosition = clampToBattlefield(nextPosition, state.config.width, state.config.height);
    unit.position = nextPosition;
    unit.velocity = {
      x: nextPosition.x - oldPosition.x,
      y: nextPosition.y - oldPosition.y
    };
    unit.state = order.mode === "retreat" ? "retreating" : "moving";
    unit.targetId = null;
  }
}
