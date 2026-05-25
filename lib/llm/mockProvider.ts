import type { LLMProvider } from "@/lib/llm/provider";
import type { CommanderInput, CommanderOrder, FactionId } from "@/lib/simulation/types";

function selectWeakestEnemy(input: CommanderInput): FactionId | null {
  const target = [...input.enemies]
    .filter((enemy) => enemy.aliveUnits > 0 && !enemy.eliminated)
    .sort((a, b) => a.totalHealth - b.totalHealth)[0];

  return target?.factionId ?? null;
}

function selectMostDangerousEnemy(input: CommanderInput): FactionId | null {
  const target = [...input.enemies]
    .filter((enemy) => enemy.aliveUnits > 0 && !enemy.eliminated)
    .sort((a, b) => b.kills * 35 + b.totalHealth - (a.kills * 35 + a.totalHealth))[0];

  return target?.factionId ?? null;
}

export class MockProvider implements LLMProvider {
  name = "mock";

  async generateOrder(input: CommanderInput): Promise<CommanderOrder> {
    const lowHealth = input.ownFaction.averageHealth < 45 || input.ownFaction.aliveUnits < 12;
    const underThreat = input.nearbyThreats.some((threat) => threat.count >= 6 && threat.distance < 230);
    const centerOwned = input.centerControl.controllingFactionId === input.factionId;
    const weakestEnemy = selectWeakestEnemy(input);
    const dangerousEnemy = selectMostDangerousEnemy(input);
    const artilleryTarget = input.enemies.find((enemy) => enemy.artilleryAlive > 0 && enemy.aliveUnits > 0)?.factionId ?? dangerousEnemy;

    if (lowHealth) {
      return {
        strategy: input.ownFaction.aliveUnits < 7 ? "retreat" : "defensive",
        targetFactionId: dangerousEnemy,
        movementIntent: input.ownFaction.aliveUnits < 7 ? "retreat" : "hold",
        priority: "preserve_units",
        message: `${input.factionName} is preserving depleted forces and tightening the perimeter.`
      };
    }

    if (input.factionId === "chatgpt") {
      return {
        strategy: centerOwned ? "focus_fire" : "aggressive",
        targetFactionId: centerOwned ? artilleryTarget : weakestEnemy,
        movementIntent: centerOwned ? "advance" : "center_push",
        priority: centerOwned ? "destroy_artillery" : "capture_center",
        message: centerOwned ? "Holding center advantage while removing enemy artillery." : "Advancing on the center relay with coordinated pressure."
      };
    }

    if (input.factionId === "claude") {
      return {
        strategy: underThreat ? "defensive" : "focus_fire",
        targetFactionId: underThreat ? dangerousEnemy : weakestEnemy,
        movementIntent: underThreat ? "hold" : "advance",
        priority: underThreat ? "preserve_units" : "kill_commander",
        message: underThreat ? "Stabilizing lines before committing reserves." : "Targeting leadership to reduce enemy cohesion."
      };
    }

    if (input.factionId === "gemini") {
      const goRight = Math.floor(input.currentTick / 80) % 2 === 0;

      return {
        strategy: "flank",
        targetFactionId: weakestEnemy,
        movementIntent: goRight ? "right_flank" : "left_flank",
        priority: centerOwned ? "destroy_artillery" : "capture_center",
        message: goRight ? "Rotating cavalry through the right lane." : "Sending a left flank to stretch enemy targeting."
      };
    }

    return {
      strategy: underThreat ? "aggressive" : "focus_fire",
      targetFactionId: artilleryTarget,
      movementIntent: underThreat ? "advance" : "center_push",
      priority: artilleryTarget ? "destroy_artillery" : "kill_commander",
      message: underThreat ? "Counterpunching through the closest threat." : "Driving artillery hunters toward the loudest guns."
    };
  }
}
