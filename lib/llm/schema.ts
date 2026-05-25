import { z } from "zod";
import { FACTION_IDS } from "@/lib/simulation/types";

export const CommanderStrategySchema = z.enum([
  "aggressive",
  "defensive",
  "flank",
  "retreat",
  "hold_position",
  "focus_fire"
]);

export const MovementIntentSchema = z.enum(["advance", "retreat", "left_flank", "right_flank", "center_push", "hold"]);
export const CommanderPrioritySchema = z.enum(["preserve_units", "kill_commander", "capture_center", "destroy_artillery"]);
export const FactionIdSchema = z.enum(FACTION_IDS);
export const BattleEventTypeSchema = z.enum(["system", "commander", "combat", "death", "elimination", "victory"]);

export const CommanderOrderSchema = z.object({
  strategy: CommanderStrategySchema,
  targetFactionId: FactionIdSchema.nullable(),
  movementIntent: MovementIntentSchema,
  priority: CommanderPrioritySchema,
  message: z.string().min(1).max(180)
});

const UnitCountSchema = z.object({
  soldier: z.number(),
  cavalry: z.number(),
  archer: z.number(),
  artillery: z.number(),
  pikeman: z.number(),
  berserker: z.number(),
  commander: z.number()
});

const FactionStatusSummarySchema = z.object({
  factionId: FactionIdSchema,
  name: z.string(),
  aliveUnits: z.number(),
  aliveByType: UnitCountSchema,
  averageHealth: z.number(),
  totalHealth: z.number(),
  kills: z.number(),
  currentStrategy: CommanderStrategySchema,
  commanderAlive: z.boolean(),
  artilleryAlive: z.number(),
  averageSupply: z.number(),
  eliminated: z.boolean()
});

export const CommanderInputSchema = z.object({
  factionId: FactionIdSchema,
  factionName: z.string(),
  currentTick: z.number(),
  elapsedSeconds: z.number(),
  ownFaction: FactionStatusSummarySchema,
  enemies: z.array(FactionStatusSummarySchema),
  nearbyThreats: z.array(
    z.object({
      factionId: FactionIdSchema,
      distance: z.number(),
      count: z.number()
    })
  ),
  centerControl: z.object({
    controllingFactionId: FactionIdSchema.nullable(),
    ownPresence: z.number(),
    enemyPresence: z.number()
  }),
  battleRoyale: z.object({
    safeZoneRadius: z.number().nullable(),
    ownUnitsOutsideSafeZone: z.number(),
    activeCrates: z.number()
  }),
  objectives: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      controllingFactionId: FactionIdSchema.nullable(),
      ownProgress: z.number(),
      completedByFactionId: FactionIdSchema.nullable()
    })
  ),
  diplomacy: z.array(
    z.object({
      factions: z.tuple([FactionIdSchema, FactionIdSchema]),
      status: z.enum(["alliance", "ceasefire", "betrayed"]),
      endsAtTick: z.number()
    })
  ),
  recentEvents: z.array(
    z.object({
      id: z.string(),
      tick: z.number(),
      timestamp: z.string(),
      factionId: FactionIdSchema.nullable(),
      type: BattleEventTypeSchema,
      message: z.string()
    })
  ),
  lastStrategy: CommanderStrategySchema
});

export function parseCommanderOrderText(text: string) {
  const trimmed = text.trim();
  const candidates = [trimmed];
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const json = JSON.parse(candidate);
      const parsed = CommanderOrderSchema.safeParse(json);

      if (parsed.success) {
        return parsed.data;
      }
    } catch {
      // Try the next candidate.
    }
  }

  return null;
}
