import type { BattleEvent, BattleEventType, FactionId } from "@/lib/simulation/types";

export function formatTickTime(tick: number, tickRate: number): string {
  const totalSeconds = Math.floor(tick / tickRate);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");

  return `${minutes}:${seconds}`;
}

export function createBattleEvent(params: {
  tick: number;
  tickRate: number;
  sequence: number;
  factionId: FactionId | null;
  type: BattleEventType;
  message: string;
}): BattleEvent {
  return {
    id: `${params.tick}-${params.sequence}-${params.type}`,
    tick: params.tick,
    timestamp: formatTickTime(params.tick, params.tickRate),
    factionId: params.factionId,
    type: params.type,
    message: params.message
  };
}
