import { distance, pointInZone } from "@/lib/utils/geometry";
import type {
  AttackEffect,
  BattleEvent,
  BattleState,
  Faction,
  FactionId,
  Unit,
  UnitType
} from "@/lib/simulation/types";
import { createBattleEvent } from "@/lib/utils/logger";

const effectKindByUnit: Record<UnitType, AttackEffect["kind"]> = {
  soldier: "rifle",
  cavalry: "charge",
  archer: "arrow",
  artillery: "shell",
  pikeman: "pierce",
  berserker: "frenzy",
  commander: "command"
};

function areFriendlyInState(state: BattleState | undefined, a: FactionId, b: FactionId): boolean {
  if (!state || a === b) {
    return a === b;
  }

  return state.diplomacy.some(
    (pact) =>
      pact.status !== "betrayed" &&
      pact.endsAtTick >= state.tick &&
      ((pact.factions[0] === a && pact.factions[1] === b) || (pact.factions[0] === b && pact.factions[1] === a))
  );
}

export function selectTargetForUnit(unit: Unit, units: Unit[], maxRange?: number, state?: BattleState): Unit | null {
  if (unit.state === "dead") {
    return null;
  }

  const targetFactionId = unit.currentOrder.targetFactionId;
  const priorityType = unit.currentOrder.priorityTargetType;
  const enemies = units
    .filter((candidate) => {
      if (areFriendlyInState(state, unit.factionId, candidate.factionId) || candidate.state === "dead" || candidate.health <= 0) {
        return false;
      }

      if (maxRange !== undefined && distance(unit.position, candidate.position) > maxRange) {
        return false;
      }

      return true;
    })
    .map((candidate) => {
      let score = distance(unit.position, candidate.position);

      if (targetFactionId && candidate.factionId !== targetFactionId) {
        score += 260;
      }

      if (priorityType && candidate.type !== priorityType) {
        score += 180;
      }

      if (candidate.type === "commander") {
        score -= unit.currentOrder.priority === "kill_commander" ? 90 : 20;
      }

      if (candidate.health < candidate.maxHealth * 0.35) {
        score -= 25;
      }

      return { candidate, score };
    })
    .sort((a, b) => a.score - b.score);

  return enemies[0]?.candidate ?? null;
}

function terrainAttackModifier(state: BattleState, unit: Unit): number {
  const activeZone = state.terrainZones.find((zone) => pointInZone(unit.position, zone));
  return activeZone?.attackModifier ?? 1;
}

function damageForAttacker(state: BattleState, attacker: Unit, target: Unit): number {
  const terrainModifier = terrainAttackModifier(state, attacker);
  const cavalryCharge = attacker.type === "cavalry" && distance(attacker.position, target.position) > attacker.attackRange * 0.55 ? 1.18 : 1;
  const pikemanCounter = attacker.type === "pikeman" && target.type === "cavalry" ? 1.38 : 1;
  const berserkerWoundBonus = attacker.type === "berserker" ? 1 + (1 - attacker.health / attacker.maxHealth) * 0.38 : 1;
  const attackBoost = attacker.attackBoostTicks > 0 ? 1.22 : 1;
  const defenseBoost = target.defenseBoostTicks > 0 ? 0.78 : 1;
  const commanderDamagePenalty = attacker.type === "commander" ? 0.45 : 1;

  return Math.max(
    1,
    attacker.attackDamage * attacker.morale * terrainModifier * cavalryCharge * pikemanCounter * berserkerWoundBonus * attackBoost * defenseBoost * commanderDamagePenalty
  );
}

export function resolveCombat(state: BattleState, units: Unit[], factions: Faction[]): {
  events: BattleEvent[];
  effects: AttackEffect[];
} {
  const events: BattleEvent[] = [];
  const effects: AttackEffect[] = [];
  let eventSequence = state.events.length;
  const factionById = new Map<FactionId, Faction>(factions.map((faction) => [faction.id, faction]));

  for (const unit of units) {
    if (unit.attackCooldownTicks > 0) {
      unit.attackCooldownTicks -= 1;
    }
  }

  for (const attacker of units) {
    if (attacker.state === "dead" || attacker.health <= 0 || attacker.currentOrder.mode === "retreat") {
      continue;
    }

    const target = selectTargetForUnit(attacker, units, attacker.attackRange, state);

    if (!target) {
      if (attacker.state === "attacking") {
        attacker.state = "idle";
      }
      attacker.targetId = null;
      continue;
    }

    attacker.state = "attacking";
    attacker.targetId = target.id;

    if (attacker.attackCooldownTicks > 0) {
      continue;
    }

    const damage = damageForAttacker(state, attacker, target);
    target.health = Math.max(0, target.health - damage);
    attacker.attackCooldownTicks = attacker.attackIntervalTicks;

    effects.push({
      id: `${state.tick}-${attacker.id}-${target.id}`,
      from: { ...attacker.position },
      to: { ...target.position },
      factionId: attacker.factionId,
      createdAtTick: state.tick,
      kind: effectKindByUnit[attacker.type]
    });

    if (attacker.type === "artillery" && state.tick % (state.config.tickRate * 2) === 0) {
      events.push(
        createBattleEvent({
          tick: state.tick,
          tickRate: state.config.tickRate,
          sequence: eventSequence,
          factionId: attacker.factionId,
          type: "combat",
          message: `${factionById.get(attacker.factionId)?.name ?? attacker.factionId} artillery hit ${factionById.get(target.factionId)?.name ?? target.factionId} ${target.type}.`
        })
      );
      eventSequence += 1;
    }

    if (target.health <= 0 && target.state !== "dead") {
      target.state = "dead";
      target.velocity = { x: 0, y: 0 };
      target.targetId = null;
      attacker.kills += 1;
      const faction = factionById.get(attacker.factionId);

      if (faction) {
        faction.kills += 1;
      }

      events.push(
        createBattleEvent({
          tick: state.tick,
          tickRate: state.config.tickRate,
          sequence: eventSequence,
          factionId: attacker.factionId,
          type: "death",
          message: `${factionById.get(attacker.factionId)?.name ?? attacker.factionId} ${attacker.type} destroyed ${factionById.get(target.factionId)?.name ?? target.factionId} ${target.type}.`
        })
      );
      eventSequence += 1;
    }
  }

  return { events, effects };
}
