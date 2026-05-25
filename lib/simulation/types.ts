export const FACTION_IDS = ["chatgpt", "claude", "gemini", "grok"] as const;
export const COMBAT_UNIT_TYPES = ["soldier", "cavalry", "archer", "artillery", "pikeman", "berserker"] as const;
export const UNIT_TYPES = [...COMBAT_UNIT_TYPES, "commander"] as const;

export const UNIT_TYPE_LABELS = {
  soldier: "Fantassin",
  cavalry: "Cavalier",
  archer: "Archer",
  artillery: "Canon",
  pikeman: "Piquer",
  berserker: "Berserker",
  commander: "Commander"
} as const;

export const UNIT_TYPE_SHORT_LABELS = {
  soldier: "FAN",
  cavalry: "CAV",
  archer: "ARC",
  artillery: "CAN",
  pikeman: "PIQ",
  berserker: "BER",
  commander: "CMD"
} as const;

export const DEFAULT_ARMY_COMPOSITION = {
  soldier: 18,
  cavalry: 3,
  archer: 7,
  artillery: 2,
  pikeman: 6,
  berserker: 4
} as const;

export const ARMY_COMPOSITION_LIMITS = {
  soldier: 60,
  cavalry: 20,
  archer: 36,
  artillery: 10,
  pikeman: 36,
  berserker: 28
} as const;

export type FactionId = (typeof FACTION_IDS)[number];
export type CombatUnitType = (typeof COMBAT_UNIT_TYPES)[number];
export type UnitType = (typeof UNIT_TYPES)[number];
export type ArmyComposition = Record<CombatUnitType, number>;
export type UnitState = "idle" | "moving" | "attacking" | "retreating" | "dead";
export type BattleStatus = "ready" | "running" | "paused" | "ended";
export type LootCrateType = "medkit" | "supply" | "ammo" | "weapon" | "artillery" | "morale";
export type ObjectiveType = "capture" | "hold" | "escort" | "artifact";
export type MapEventKind = "bombardment" | "storm" | "fog" | "minefield" | "drone" | "supply_drop" | "gate_shift";
export type DiplomacyStatus = "alliance" | "ceasefire" | "betrayed";
export type HeatPointKind = "death" | "combat" | "frontline" | "storm";

export interface SimulationFeatureFlags {
  battleRoyale: boolean;
  survival: boolean;
  intelOverlay: boolean;
  dynamicObjectives: boolean;
  mapEvents: boolean;
  diplomacy: boolean;
  evolution: boolean;
  replay: boolean;
}

export type CommanderStrategy =
  | "aggressive"
  | "defensive"
  | "flank"
  | "retreat"
  | "hold_position"
  | "focus_fire";

export type MovementIntent =
  | "advance"
  | "retreat"
  | "left_flank"
  | "right_flank"
  | "center_push"
  | "hold";

export type CommanderPriority =
  | "preserve_units"
  | "kill_commander"
  | "capture_center"
  | "destroy_artillery";

export type UnitOrderMode =
  | "attack_move"
  | "hold_position"
  | "retreat"
  | "flank"
  | "focus_fire";

export type TerrainKind = "forest" | "hill" | "ruins" | "center" | "water";
export type BattleEventType =
  | "system"
  | "commander"
  | "combat"
  | "death"
  | "elimination"
  | "victory";

export interface Vector2 {
  x: number;
  y: number;
}

export interface SpawnArea extends Vector2 {
  width: number;
  height: number;
}

export interface SimulationConfig {
  width: number;
  height: number;
  tickRate: number;
  commanderIntervalTicks: number;
  maxTicks: number;
  seed: string;
  armyComposition: ArmyComposition;
  features: SimulationFeatureFlags;
}

export interface CommanderOrder {
  strategy: CommanderStrategy;
  targetFactionId: FactionId | null;
  movementIntent: MovementIntent;
  priority: CommanderPriority;
  message: string;
}

export interface UnitBehavior {
  mode: UnitOrderMode;
  destination: Vector2;
  rallyPoint?: Vector2;
  targetFactionId: FactionId | null;
  priority: CommanderPriority;
  priorityTargetType?: UnitType;
  issuedAtTick: number;
}

export interface Faction {
  id: FactionId;
  name: string;
  commanderName: string;
  color: string;
  accentColor: string;
  spawnArea: SpawnArea;
  kills: number;
  score: number;
  currentStrategy: CommanderStrategy;
  commanderMessage: string;
  currentOrder: CommanderOrder;
  eliminated: boolean;
  provider: "openai" | "anthropic" | "gemini" | "xai" | "mock";
  personality: string;
  traits: CommanderTraits;
  doctrine: FactionDoctrine;
}

export interface CommanderTraits {
  aggression: number;
  caution: number;
  flankBias: number;
  betrayal: number;
  centerBias: number;
  survivalFocus: number;
}

export interface FactionDoctrine {
  learnedRounds: number;
  objectiveBias: number;
  cavalryPreference: number;
  artilleryPreference: number;
  survivalBias: number;
}

export interface Unit {
  id: string;
  type: UnitType;
  factionId: FactionId;
  position: Vector2;
  velocity: Vector2;
  health: number;
  maxHealth: number;
  attackDamage: number;
  attackRange: number;
  movementSpeed: number;
  attackCooldownTicks: number;
  attackIntervalTicks: number;
  morale: number;
  supply: number;
  maxSupply: number;
  attackBoostTicks: number;
  defenseBoostTicks: number;
  currentOrder: UnitBehavior;
  targetId: string | null;
  state: UnitState;
  kills: number;
}

export interface TerrainZone {
  id: string;
  kind: TerrainKind;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  movementModifier: number;
  attackModifier: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface AttackEffect {
  id: string;
  from: Vector2;
  to: Vector2;
  factionId: FactionId;
  createdAtTick: number;
  kind: "rifle" | "charge" | "arrow" | "shell" | "pierce" | "frenzy" | "command";
}

export interface SafeZone {
  center: Vector2;
  radius: number;
  nextRadius: number;
  finalRadius: number;
  startedAtTick: number;
  shrinkEndsAtTick: number;
}

export interface LootCrate {
  id: string;
  type: LootCrateType;
  position: Vector2;
  createdAtTick: number;
  claimedByFactionId: FactionId | null;
  claimedByUnitId: string | null;
}

export interface BattleObjective {
  id: string;
  type: ObjectiveType;
  label: string;
  position: Vector2;
  radius: number;
  requiredHoldTicks: number;
  controllingFactionId: FactionId | null;
  completedByFactionId: FactionId | null;
  progressByFaction: Record<FactionId, number>;
  holdTicksByFaction: Record<FactionId, number>;
}

export interface MapEvent {
  id: string;
  kind: MapEventKind;
  position: Vector2;
  radius: number;
  startedAtTick: number;
  endsAtTick: number;
  message: string;
}

export interface DiplomacyPact {
  id: string;
  factions: [FactionId, FactionId];
  status: DiplomacyStatus;
  startedAtTick: number;
  endsAtTick: number;
  betrayedByFactionId: FactionId | null;
}

export interface TrailPoint {
  unitId: string;
  factionId: FactionId;
  position: Vector2;
  tick: number;
}

export interface HeatPoint {
  id: string;
  kind: HeatPointKind;
  position: Vector2;
  intensity: number;
  tick: number;
  factionId: FactionId | null;
}

export interface ReplayFrame {
  tick: number;
  leaderFactionId: FactionId | null;
  aliveByFaction: Record<FactionId, number>;
  safeZoneRadius: number | null;
  objectiveOwners: Record<string, FactionId | null>;
}

export interface BattleMemory {
  id: string;
  winnerFactionId: FactionId | null;
  durationTicks: number;
  scoreByFaction: Record<FactionId, number>;
  learnedAtTick: number;
}

export interface BattleEvent {
  id: string;
  tick: number;
  timestamp: string;
  factionId: FactionId | null;
  type: BattleEventType;
  message: string;
}

export interface FactionStatusSummary {
  factionId: FactionId;
  name: string;
  aliveUnits: number;
  aliveByType: Record<UnitType, number>;
  averageHealth: number;
  totalHealth: number;
  kills: number;
  currentStrategy: CommanderStrategy;
  commanderAlive: boolean;
  artilleryAlive: number;
  averageSupply: number;
  eliminated: boolean;
}

export interface CommanderInput {
  factionId: FactionId;
  factionName: string;
  currentTick: number;
  elapsedSeconds: number;
  ownFaction: FactionStatusSummary;
  enemies: FactionStatusSummary[];
  nearbyThreats: Array<{
    factionId: FactionId;
    distance: number;
    count: number;
  }>;
  centerControl: {
    controllingFactionId: FactionId | null;
    ownPresence: number;
    enemyPresence: number;
  };
  battleRoyale: {
    safeZoneRadius: number | null;
    ownUnitsOutsideSafeZone: number;
    activeCrates: number;
  };
  objectives: Array<{
    id: string;
    label: string;
    controllingFactionId: FactionId | null;
    ownProgress: number;
    completedByFactionId: FactionId | null;
  }>;
  diplomacy: Array<{
    factions: [FactionId, FactionId];
    status: DiplomacyStatus;
    endsAtTick: number;
  }>;
  recentEvents: BattleEvent[];
  lastStrategy: CommanderStrategy;
}

export interface BattleState {
  id: string;
  status: BattleStatus;
  tick: number;
  elapsedSeconds: number;
  config: SimulationConfig;
  factions: Faction[];
  units: Unit[];
  terrainZones: TerrainZone[];
  obstacles: Obstacle[];
  safeZone: SafeZone | null;
  lootCrates: LootCrate[];
  objectives: BattleObjective[];
  mapEvents: MapEvent[];
  diplomacy: DiplomacyPact[];
  trails: TrailPoint[];
  heatmap: HeatPoint[];
  replayFrames: ReplayFrame[];
  battleMemory: BattleMemory[];
  events: BattleEvent[];
  effects: AttackEffect[];
  winnerFactionId: FactionId | null;
}
