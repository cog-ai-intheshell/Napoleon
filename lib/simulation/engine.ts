import { resolveCombat } from "@/lib/simulation/combat";
import { updateMovement } from "@/lib/simulation/movement";
import { interpretOrderForUnit } from "@/lib/simulation/orderInterpreter";
import { calculateScores, getAliveUnits } from "@/lib/simulation/scoring";
import { createTerrain } from "@/lib/simulation/terrain";
import type {
  ArmyComposition,
  BattleEvent,
  BattleObjective,
  BattleState,
  CombatUnitType,
  CommanderOrder,
  DiplomacyPact,
  FactionDoctrine,
  Faction,
  FactionId,
  HeatPoint,
  LootCrate,
  MapEvent,
  ReplayFrame,
  SafeZone,
  SimulationConfig,
  SimulationFeatureFlags,
  TrailPoint,
  Unit,
  UnitBehavior,
  UnitType
} from "@/lib/simulation/types";
import { COMBAT_UNIT_TYPES, DEFAULT_ARMY_COMPOSITION, FACTION_IDS } from "@/lib/simulation/types";
import { distance, rectCenter } from "@/lib/utils/geometry";
import { createBattleEvent } from "@/lib/utils/logger";
import { SeededRandom } from "@/lib/utils/random";

const defaultFeatures: SimulationFeatureFlags = {
  battleRoyale: true,
  survival: true,
  intelOverlay: true,
  dynamicObjectives: true,
  mapEvents: true,
  diplomacy: true,
  evolution: true,
  replay: true
};

const defaultConfig: SimulationConfig = {
  width: 1200,
  height: 800,
  tickRate: 10,
  commanderIntervalTicks: 80,
  maxTicks: 3000,
  seed: "napole0n-alpha-001",
  armyComposition: { ...DEFAULT_ARMY_COMPOSITION },
  features: { ...defaultFeatures }
};

type SimulationConfigOverrides = Partial<Omit<SimulationConfig, "armyComposition">> & {
  armyComposition?: Partial<ArmyComposition>;
  features?: Partial<SimulationFeatureFlags>;
  doctrineMemory?: Partial<Record<FactionId, FactionDoctrine>>;
};

const defaultOrder: CommanderOrder = {
  strategy: "hold_position",
  targetFactionId: null,
  movementIntent: "hold",
  priority: "capture_center",
  message: "Awaiting simulation start."
};

const unitStats: Record<
  UnitType,
  Pick<Unit, "health" | "maxHealth" | "attackDamage" | "attackRange" | "movementSpeed" | "attackIntervalTicks">
> = {
  soldier: {
    health: 100,
    maxHealth: 100,
    attackDamage: 8,
    attackRange: 52,
    movementSpeed: 54,
    attackIntervalTicks: 9
  },
  cavalry: {
    health: 88,
    maxHealth: 88,
    attackDamage: 12,
    attackRange: 36,
    movementSpeed: 92,
    attackIntervalTicks: 8
  },
  archer: {
    health: 76,
    maxHealth: 76,
    attackDamage: 10,
    attackRange: 142,
    movementSpeed: 46,
    attackIntervalTicks: 14
  },
  artillery: {
    health: 72,
    maxHealth: 72,
    attackDamage: 34,
    attackRange: 245,
    movementSpeed: 26,
    attackIntervalTicks: 30
  },
  pikeman: {
    health: 112,
    maxHealth: 112,
    attackDamage: 11,
    attackRange: 48,
    movementSpeed: 44,
    attackIntervalTicks: 10
  },
  berserker: {
    health: 92,
    maxHealth: 92,
    attackDamage: 16,
    attackRange: 34,
    movementSpeed: 68,
    attackIntervalTicks: 7
  },
  commander: {
    health: 170,
    maxHealth: 170,
    attackDamage: 5,
    attackRange: 68,
    movementSpeed: 42,
    attackIntervalTicks: 18
  }
};

const defaultDoctrine: FactionDoctrine = {
  learnedRounds: 0,
  objectiveBias: 1,
  cavalryPreference: 1,
  artilleryPreference: 1,
  survivalBias: 1
};

const factionSetup: Record<FactionId, Omit<Faction, "kills" | "score" | "currentStrategy" | "commanderMessage" | "currentOrder" | "eliminated">> = {
  chatgpt: {
    id: "chatgpt",
    name: "ChatGPT",
    commanderName: "GPT Commander",
    color: "#5D71FC",
    accentColor: "#cdd4ff",
    spawnArea: { x: 62, y: 64, width: 192, height: 158 },
    provider: "openai",
    personality: "balanced tactical optimizer",
    traits: { aggression: 0.58, caution: 0.56, flankBias: 0.48, betrayal: 0.16, centerBias: 0.72, survivalFocus: 0.58 },
    doctrine: { ...defaultDoctrine }
  },
  claude: {
    id: "claude",
    name: "Claude",
    commanderName: "Claude Marshal",
    color: "#f89540",
    accentColor: "#ffd3a3",
    spawnArea: { x: 946, y: 64, width: 192, height: 158 },
    provider: "anthropic",
    personality: "cautious defensive analyst",
    traits: { aggression: 0.36, caution: 0.82, flankBias: 0.42, betrayal: 0.08, centerBias: 0.58, survivalFocus: 0.82 },
    doctrine: { ...defaultDoctrine, survivalBias: 1.12 }
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    commanderName: "Gemini Strategos",
    color: "#27AE60",
    accentColor: "#9ff1bd",
    spawnArea: { x: 62, y: 578, width: 192, height: 158 },
    provider: "gemini",
    personality: "adaptive flanking planner",
    traits: { aggression: 0.52, caution: 0.52, flankBias: 0.82, betrayal: 0.18, centerBias: 0.64, survivalFocus: 0.62 },
    doctrine: { ...defaultDoctrine, cavalryPreference: 1.12 }
  },
  grok: {
    id: "grok",
    name: "Grok",
    commanderName: "Grok Warlord",
    color: "#EB5757",
    accentColor: "#ffb7b7",
    spawnArea: { x: 946, y: 578, width: 192, height: 158 },
    provider: "xai",
    personality: "reckless artillery hunter",
    traits: { aggression: 0.86, caution: 0.24, flankBias: 0.55, betrayal: 0.38, centerBias: 0.48, survivalFocus: 0.32 },
    doctrine: { ...defaultDoctrine, artilleryPreference: 1.16 }
  }
};

function cloneBehavior(behavior: UnitBehavior): UnitBehavior {
  return {
    ...behavior,
    destination: { ...behavior.destination },
    rallyPoint: behavior.rallyPoint ? { ...behavior.rallyPoint } : undefined
  };
}

function cloneState(state: BattleState): BattleState {
  return {
    ...state,
    config: { ...state.config },
    factions: state.factions.map((faction) => ({
      ...faction,
      spawnArea: { ...faction.spawnArea },
      currentOrder: { ...faction.currentOrder },
      traits: { ...faction.traits },
      doctrine: { ...faction.doctrine }
    })),
    units: state.units.map((unit) => ({
      ...unit,
      position: { ...unit.position },
      velocity: { ...unit.velocity },
      currentOrder: cloneBehavior(unit.currentOrder)
    })),
    terrainZones: state.terrainZones.map((zone) => ({ ...zone })),
    obstacles: state.obstacles.map((obstacle) => ({ ...obstacle })),
    safeZone: state.safeZone ? { ...state.safeZone, center: { ...state.safeZone.center } } : null,
    lootCrates: state.lootCrates.map((crate) => ({ ...crate, position: { ...crate.position } })),
    objectives: state.objectives.map((objective) => ({
      ...objective,
      position: { ...objective.position },
      progressByFaction: { ...objective.progressByFaction },
      holdTicksByFaction: { ...objective.holdTicksByFaction }
    })),
    mapEvents: state.mapEvents.map((event) => ({ ...event, position: { ...event.position } })),
    diplomacy: state.diplomacy.map((pact) => ({ ...pact, factions: [...pact.factions] as [FactionId, FactionId] })),
    trails: state.trails.map((point) => ({ ...point, position: { ...point.position } })),
    heatmap: state.heatmap.map((point) => ({ ...point, position: { ...point.position } })),
    replayFrames: state.replayFrames.map((frame) => ({
      ...frame,
      aliveByFaction: { ...frame.aliveByFaction },
      objectiveOwners: { ...frame.objectiveOwners }
    })),
    battleMemory: state.battleMemory.map((memory) => ({ ...memory, scoreByFaction: { ...memory.scoreByFaction } })),
    events: [...state.events],
    effects: state.effects.map((effect) => ({
      ...effect,
      from: { ...effect.from },
      to: { ...effect.to }
    }))
  };
}

function makeInitialBehavior(faction: Faction, tick: number): UnitBehavior {
  return {
    mode: "hold_position",
    destination: rectCenter(faction.spawnArea),
    targetFactionId: null,
    priority: "capture_center",
    issuedAtTick: tick
  };
}

function makeFaction(id: FactionId, doctrineMemory?: Partial<Record<FactionId, FactionDoctrine>>): Faction {
  const savedDoctrine = doctrineMemory?.[id];

  return {
    ...factionSetup[id],
    traits: { ...factionSetup[id].traits },
    doctrine: savedDoctrine ? { ...factionSetup[id].doctrine, ...savedDoctrine } : { ...factionSetup[id].doctrine },
    kills: 0,
    score: 0,
    currentStrategy: "hold_position",
    commanderMessage: "Awaiting simulation start.",
    currentOrder: { ...defaultOrder },
    eliminated: false
  };
}

function makeUnit(params: {
  faction: Faction;
  type: UnitType;
  index: number;
  rng: SeededRandom;
  tick: number;
}): Unit {
  const { faction, type, index, rng, tick } = params;
  const stats = unitStats[type];
  const position = {
    x: rng.between(faction.spawnArea.x + 22, faction.spawnArea.x + faction.spawnArea.width - 22),
    y: rng.between(faction.spawnArea.y + 22, faction.spawnArea.y + faction.spawnArea.height - 22)
  };

  return {
    id: `${faction.id}-${type}-${index}`,
    type,
    factionId: faction.id,
    position,
    velocity: { x: 0, y: 0 },
    ...stats,
    attackCooldownTicks: rng.integer(0, Math.max(1, stats.attackIntervalTicks - 1)),
    morale: 1,
    supply: 100,
    maxSupply: 100,
    attackBoostTicks: 0,
    defenseBoostTicks: 0,
    currentOrder: makeInitialBehavior(faction, tick),
    targetId: null,
    state: "idle",
    kills: 0
  };
}

function sanitizeArmyComposition(composition: Partial<ArmyComposition> | undefined): ArmyComposition {
  return COMBAT_UNIT_TYPES.reduce<ArmyComposition>((summary, type) => {
    summary[type] = Math.max(0, Math.floor(composition?.[type] ?? DEFAULT_ARMY_COMPOSITION[type]));
    return summary;
  }, {} as ArmyComposition);
}

function resolveConfig(overrides: SimulationConfigOverrides): SimulationConfig {
  return {
    ...defaultConfig,
    ...overrides,
    armyComposition: sanitizeArmyComposition(overrides.armyComposition),
    features: {
      ...defaultFeatures,
      ...overrides.features
    }
  };
}

function spawnFactionUnits(faction: Faction, rng: SeededRandom, composition: ArmyComposition): Unit[] {
  const units: Unit[] = [];
  const groups: Array<{ type: CombatUnitType | "commander"; count: number }> = [
    ...COMBAT_UNIT_TYPES.map((type) => ({ type, count: composition[type] })),
    { type: "commander", count: 1 }
  ];

  for (const group of groups) {
    for (let index = 0; index < group.count; index += 1) {
      units.push(makeUnit({ faction, type: group.type, index, rng, tick: 0 }));
    }
  }

  return units;
}

function factionRecord<T>(value: T): Record<FactionId, T> {
  return FACTION_IDS.reduce<Record<FactionId, T>>((summary, factionId) => {
    summary[factionId] = value;
    return summary;
  }, {} as Record<FactionId, T>);
}

function createInitialSafeZone(config: SimulationConfig): SafeZone | null {
  if (!config.features.battleRoyale) {
    return null;
  }

  const initialRadius = Math.hypot(config.width, config.height) * 0.42;

  return {
    center: { x: config.width / 2, y: config.height / 2 },
    radius: initialRadius,
    nextRadius: initialRadius,
    finalRadius: Math.min(config.width, config.height) * 0.16,
    startedAtTick: config.tickRate * 18,
    shrinkEndsAtTick: Math.floor(config.maxTicks * 0.86)
  };
}

function createLootCrates(config: SimulationConfig, rng: SeededRandom): LootCrate[] {
  if (!config.features.battleRoyale && !config.features.survival) {
    return [];
  }

  const center = { x: config.width / 2, y: config.height / 2 };
  const crateTypes: LootCrate["type"][] = ["medkit", "supply", "ammo", "weapon", "artillery", "morale"];

  return crateTypes.map((type, index) => {
    const angle = (Math.PI * 2 * index) / crateTypes.length + rng.between(-0.18, 0.18);
    const radius = rng.between(42, 128);

    return {
      id: `crate-${type}-${index}`,
      type,
      position: {
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius
      },
      createdAtTick: 0,
      claimedByFactionId: null,
      claimedByUnitId: null
    };
  });
}

function createObjectives(config: SimulationConfig): BattleObjective[] {
  if (!config.features.dynamicObjectives) {
    return [];
  }

  const templates: Array<Pick<BattleObjective, "id" | "type" | "label" | "position" | "radius" | "requiredHoldTicks">> = [
    {
      id: "center-relay",
      type: "hold",
      label: "Center relay",
      position: { x: config.width / 2, y: config.height / 2 },
      radius: 96,
      requiredHoldTicks: config.tickRate * 28
    },
    {
      id: "north-antenna",
      type: "capture",
      label: "North antenna",
      position: { x: config.width * 0.5, y: config.height * 0.22 },
      radius: 78,
      requiredHoldTicks: config.tickRate * 22
    },
    {
      id: "south-artifact",
      type: "artifact",
      label: "South artifact",
      position: { x: config.width * 0.5, y: config.height * 0.78 },
      radius: 72,
      requiredHoldTicks: config.tickRate * 24
    }
  ];

  return templates.map((template) => ({
    ...template,
    controllingFactionId: null,
    completedByFactionId: null,
    progressByFaction: factionRecord(0),
    holdTicksByFaction: factionRecord(0)
  }));
}

function livingFactionCounts(state: BattleState): Record<FactionId, number> {
  return FACTION_IDS.reduce<Record<FactionId, number>>((summary, factionId) => {
    summary[factionId] = getAliveUnits(state.units, factionId).length;
    return summary;
  }, {} as Record<FactionId, number>);
}

function appendHeatPoint(state: BattleState, point: Omit<HeatPoint, "id" | "tick">): void {
  if (!state.config.features.intelOverlay) {
    return;
  }

  state.heatmap.push({
    ...point,
    id: `heat-${state.tick}-${state.heatmap.length}`,
    tick: state.tick
  });

  if (state.heatmap.length > 260) {
    state.heatmap.splice(0, state.heatmap.length - 260);
  }
}

function pushTrailSnapshot(state: BattleState): void {
  if (!state.config.features.intelOverlay || state.tick % 4 !== 0) {
    return;
  }

  const points: TrailPoint[] = getAliveUnits(state.units).map((unit) => ({
    unitId: unit.id,
    factionId: unit.factionId,
    position: { ...unit.position },
    tick: state.tick
  }));

  state.trails.push(...points);
  const oldestTick = state.tick - state.config.tickRate * 8;
  state.trails = state.trails.filter((point) => point.tick >= oldestTick).slice(-1200);
}

function pushReplayFrame(state: BattleState): void {
  if (!state.config.features.replay || state.tick % state.config.tickRate !== 0) {
    return;
  }

  const leader = [...state.factions].sort((a, b) => b.score - a.score)[0];
  const frame: ReplayFrame = {
    tick: state.tick,
    leaderFactionId: leader?.id ?? null,
    aliveByFaction: livingFactionCounts(state),
    safeZoneRadius: state.safeZone?.radius ?? null,
    objectiveOwners: state.objectives.reduce<Record<string, FactionId | null>>((summary, objective) => {
      summary[objective.id] = objective.controllingFactionId;
      return summary;
    }, {})
  };

  state.replayFrames.push(frame);

  if (state.replayFrames.length > 420) {
    state.replayFrames.splice(0, state.replayFrames.length - 420);
  }
}

function appendEvent(state: BattleState, event: Omit<BattleEvent, "id" | "timestamp">): void {
  state.events.push(
    createBattleEvent({
      tick: event.tick,
      tickRate: state.config.tickRate,
      sequence: state.events.length,
      factionId: event.factionId,
      type: event.type,
      message: event.message
    })
  );
}

function applyCommanderAura(units: Unit[]): void {
  const aliveCommanders = units.filter((unit) => unit.type === "commander" && unit.state !== "dead" && unit.health > 0);

  for (const unit of units) {
    if (unit.state === "dead") {
      unit.morale = 1;
      continue;
    }

    const commander = aliveCommanders.find((candidate) => candidate.factionId === unit.factionId);
    const hasAura = commander && Math.hypot(unit.position.x - commander.position.x, unit.position.y - commander.position.y) <= 145;
    unit.morale = hasAura ? (unit.type === "commander" ? 1.02 : 1.08) : 1;
  }
}

function isUnitIsolated(unit: Unit, units: Unit[]): boolean {
  const nearbyAllies = units.filter(
    (candidate) =>
      candidate.id !== unit.id &&
      candidate.factionId === unit.factionId &&
      candidate.state !== "dead" &&
      candidate.health > 0 &&
      distance(candidate.position, unit.position) <= 86
  );

  return nearbyAllies.length < 2;
}

function applySurvivalPressure(state: BattleState): void {
  if (!state.config.features.survival) {
    return;
  }

  for (const unit of state.units) {
    if (unit.state === "dead" || unit.health <= 0) {
      continue;
    }

    const isolated = isUnitIsolated(unit, state.units);
    const supplyDrain = (unit.type === "artillery" ? 0.038 : 0.028) * (isolated ? 1.55 : 1);
    unit.supply = Math.max(0, unit.supply - supplyDrain);

    const supplyMorale = unit.supply < 18 ? 0.72 : unit.supply < 42 ? 0.88 : 1;
    const isolationMorale = isolated ? 0.9 : 1;
    unit.morale *= supplyMorale * isolationMorale;

    if (unit.supply <= 0 && state.tick % 5 === 0) {
      unit.health = Math.max(0, unit.health - 0.7);
      appendHeatPoint(state, {
        kind: "storm",
        position: { ...unit.position },
        intensity: 0.32,
        factionId: unit.factionId
      });
    }
  }
}

function updateTimedBoosts(units: Unit[]): void {
  for (const unit of units) {
    unit.attackBoostTicks = Math.max(0, unit.attackBoostTicks - 1);
    unit.defenseBoostTicks = Math.max(0, unit.defenseBoostTicks - 1);
  }
}

function applySafeZone(state: BattleState): void {
  const safeZone = state.safeZone;

  if (!safeZone || !state.config.features.battleRoyale) {
    return;
  }

  if (state.tick >= safeZone.startedAtTick) {
    const progress = Math.min(1, (state.tick - safeZone.startedAtTick) / Math.max(1, safeZone.shrinkEndsAtTick - safeZone.startedAtTick));
    safeZone.radius = safeZone.nextRadius + (safeZone.finalRadius - safeZone.nextRadius) * progress;
  }

  if (state.tick === safeZone.startedAtTick) {
    appendEvent(state, {
      tick: state.tick,
      factionId: null,
      type: "system",
      message: "Hunger Games protocol active: the safe zone is shrinking."
    });
  }

  if (state.tick < safeZone.startedAtTick) {
    return;
  }

  for (const unit of state.units) {
    if (unit.state === "dead" || unit.health <= 0) {
      continue;
    }

    const outsideDistance = distance(unit.position, safeZone.center) - safeZone.radius;

    if (outsideDistance > 0) {
      unit.health = Math.max(0, unit.health - Math.min(4.2, 0.75 + outsideDistance * 0.012));
      unit.supply = Math.max(0, unit.supply - 0.16);
      unit.morale *= 0.88;

      if (state.tick % state.config.tickRate === 0) {
        appendHeatPoint(state, {
          kind: "storm",
          position: { ...unit.position },
          intensity: 0.48,
          factionId: unit.factionId
        });
      }
    }
  }
}

function claimLootCrates(state: BattleState): void {
  if (!state.config.features.battleRoyale && !state.config.features.survival) {
    return;
  }

  for (const crate of state.lootCrates) {
    if (crate.claimedByUnitId) {
      continue;
    }

    const unit = getAliveUnits(state.units).find((candidate) => distance(candidate.position, crate.position) <= 34);

    if (!unit) {
      continue;
    }

    crate.claimedByFactionId = unit.factionId;
    crate.claimedByUnitId = unit.id;

    switch (crate.type) {
      case "medkit":
        unit.health = Math.min(unit.maxHealth, unit.health + 38);
        unit.defenseBoostTicks = state.config.tickRate * 10;
        break;
      case "supply":
        unit.supply = unit.maxSupply;
        break;
      case "ammo":
        unit.attackCooldownTicks = 0;
        unit.attackBoostTicks = state.config.tickRate * 12;
        break;
      case "weapon":
        unit.attackDamage += 2.5;
        unit.attackBoostTicks = state.config.tickRate * 16;
        break;
      case "artillery":
        unit.attackDamage += unit.type === "artillery" ? 6 : 3.5;
        unit.attackRange += unit.type === "artillery" ? 36 : 18;
        break;
      case "morale":
        unit.morale *= 1.28;
        unit.supply = Math.min(unit.maxSupply, unit.supply + 35);
        break;
    }

    const faction = state.factions.find((candidate) => candidate.id === unit.factionId);
    appendEvent(state, {
      tick: state.tick,
      factionId: unit.factionId,
      type: "system",
      message: `${faction?.name ?? unit.factionId} secured ${crate.type} crate.`
    });
  }
}

function updateObjectives(state: BattleState): void {
  if (!state.config.features.dynamicObjectives) {
    return;
  }

  for (const objective of state.objectives) {
    if (objective.completedByFactionId) {
      continue;
    }

    const presence = factionRecord(0);

    for (const unit of getAliveUnits(state.units)) {
      if (distance(unit.position, objective.position) <= objective.radius) {
        presence[unit.factionId] += unit.type === "commander" ? 3 : unit.type === "cavalry" ? 1.3 : 1;
      }
    }

    const sorted = Object.entries(presence).sort((a, b) => b[1] - a[1]) as Array<[FactionId, number]>;
    const leader = sorted[0];
    const runnerUp = sorted[1];
    const controllingFactionId = leader && leader[1] > 0 && leader[1] > (runnerUp?.[1] ?? 0) + 0.5 ? leader[0] : null;

    objective.controllingFactionId = controllingFactionId;

    for (const factionId of FACTION_IDS) {
      if (factionId === controllingFactionId) {
        objective.holdTicksByFaction[factionId] += 1;
        objective.progressByFaction[factionId] = Math.min(1, objective.holdTicksByFaction[factionId] / objective.requiredHoldTicks);
      } else {
        objective.holdTicksByFaction[factionId] = Math.max(0, objective.holdTicksByFaction[factionId] - 0.35);
        objective.progressByFaction[factionId] = Math.min(1, objective.holdTicksByFaction[factionId] / objective.requiredHoldTicks);
      }
    }

    if (controllingFactionId && objective.holdTicksByFaction[controllingFactionId] >= objective.requiredHoldTicks) {
      objective.completedByFactionId = controllingFactionId;
      const faction = state.factions.find((candidate) => candidate.id === controllingFactionId);
      appendEvent(state, {
        tick: state.tick,
        factionId: controllingFactionId,
        type: "victory",
        message: `${faction?.name ?? controllingFactionId} completed objective: ${objective.label}.`
      });
    }
  }
}

function spawnLootDrop(state: BattleState, rng: SeededRandom, tickLabel: string): void {
  const types: LootCrate["type"][] = ["medkit", "supply", "ammo", "weapon", "morale"];
  const type = types[rng.integer(0, types.length - 1)] ?? "supply";
  const position = {
    x: rng.between(state.config.width * 0.28, state.config.width * 0.72),
    y: rng.between(state.config.height * 0.24, state.config.height * 0.76)
  };

  state.lootCrates.push({
    id: `drop-${tickLabel}-${state.lootCrates.length}`,
    type,
    position,
    createdAtTick: state.tick,
    claimedByFactionId: null,
    claimedByUnitId: null
  });

  appendEvent(state, {
    tick: state.tick,
    factionId: null,
    type: "system",
    message: `Supply drop landed: ${type}.`
  });
}

function updateMapEvents(state: BattleState): void {
  if (!state.config.features.mapEvents) {
    return;
  }

  state.mapEvents = state.mapEvents.filter((event) => event.endsAtTick >= state.tick);

  if (state.tick > 0 && state.tick % (state.config.tickRate * 18) === 0) {
    const rng = new SeededRandom(`${state.config.seed}-event-${state.tick}`);
    const kinds: MapEvent["kind"][] = ["bombardment", "storm", "fog", "minefield", "drone", "supply_drop", "gate_shift"];
    const kind = kinds[rng.integer(0, kinds.length - 1)] ?? "storm";
    const position = {
      x: rng.between(state.config.width * 0.18, state.config.width * 0.82),
      y: rng.between(state.config.height * 0.18, state.config.height * 0.82)
    };
    const radius = kind === "drone" || kind === "supply_drop" ? 90 : rng.between(70, 145);

    if (kind === "supply_drop") {
      spawnLootDrop(state, rng, String(state.tick));
    }

    const event: MapEvent = {
      id: `map-${state.tick}-${kind}`,
      kind,
      position,
      radius,
      startedAtTick: state.tick,
      endsAtTick: state.tick + state.config.tickRate * (kind === "bombardment" ? 5 : 14),
      message: `${kind.replace("_", " ")} event triggered.`
    };

    state.mapEvents.push(event);
    appendEvent(state, {
      tick: state.tick,
      factionId: null,
      type: "system",
      message: event.message
    });

    if (kind === "gate_shift" && state.safeZone) {
      state.safeZone.center.x = Math.max(190, Math.min(state.config.width - 190, state.safeZone.center.x + rng.between(-90, 90)));
      state.safeZone.center.y = Math.max(150, Math.min(state.config.height - 150, state.safeZone.center.y + rng.between(-70, 70)));
    }
  }

  for (const event of state.mapEvents) {
    if (event.kind === "bombardment" && state.tick % 5 === 0) {
      for (const unit of getAliveUnits(state.units)) {
        if (distance(unit.position, event.position) <= event.radius) {
          unit.health = Math.max(0, unit.health - 3.8);
          appendHeatPoint(state, {
            kind: "combat",
            position: { ...unit.position },
            intensity: 0.7,
            factionId: unit.factionId
          });
        }
      }
    }

    if ((event.kind === "storm" || event.kind === "fog") && state.tick % state.config.tickRate === 0) {
      for (const unit of getAliveUnits(state.units)) {
        if (distance(unit.position, event.position) <= event.radius) {
          unit.morale *= event.kind === "fog" ? 0.92 : 0.86;
          unit.supply = Math.max(0, unit.supply - (event.kind === "storm" ? 4 : 1.5));
          appendHeatPoint(state, {
            kind: "storm",
            position: { ...unit.position },
            intensity: 0.34,
            factionId: unit.factionId
          });
        }
      }
    }

    if (event.kind === "minefield" && state.tick % 7 === 0) {
      for (const unit of getAliveUnits(state.units)) {
        if (distance(unit.position, event.position) <= event.radius && Math.abs(unit.velocity.x) + Math.abs(unit.velocity.y) > 0.4) {
          unit.health = Math.max(0, unit.health - 2.2);
        }
      }
    }
  }
}

function activeFriendlyPact(state: BattleState, a: FactionId, b: FactionId): DiplomacyPact | null {
  return (
    state.diplomacy.find(
      (pact) =>
        pact.status !== "betrayed" &&
        pact.endsAtTick >= state.tick &&
        ((pact.factions[0] === a && pact.factions[1] === b) || (pact.factions[0] === b && pact.factions[1] === a))
    ) ?? null
  );
}

export function areFactionsFriendly(state: BattleState, a: FactionId, b: FactionId): boolean {
  return a === b || Boolean(activeFriendlyPact(state, a, b));
}

function updateDiplomacy(state: BattleState): void {
  if (!state.config.features.diplomacy || state.tick === 0 || state.tick % state.config.commanderIntervalTicks !== 0) {
    return;
  }

  state.diplomacy = state.diplomacy.filter((pact) => pact.endsAtTick >= state.tick || pact.status === "betrayed");
  const living = state.factions.filter((faction) => getAliveUnits(state.units, faction.id).length > 0).sort((a, b) => a.score - b.score);

  if (living.length < 3) {
    return;
  }

  const underdogs = living.slice(0, 2) as [Faction, Faction];
  const existing = activeFriendlyPact(state, underdogs[0].id, underdogs[1].id);

  if (!existing && state.tick % (state.config.commanderIntervalTicks * 2) === 0) {
    state.diplomacy.push({
      id: `pact-${state.tick}-${underdogs[0].id}-${underdogs[1].id}`,
      factions: [underdogs[0].id, underdogs[1].id],
      status: "ceasefire",
      startedAtTick: state.tick,
      endsAtTick: state.tick + state.config.tickRate * 34,
      betrayedByFactionId: null
    });
    appendEvent(state, {
      tick: state.tick,
      factionId: null,
      type: "commander",
      message: `${underdogs[0].name} and ${underdogs[1].name} negotiated a temporary ceasefire.`
    });
    return;
  }

  for (const pact of state.diplomacy) {
    if (pact.status === "betrayed" || pact.endsAtTick < state.tick) {
      continue;
    }

    const [a, b] = pact.factions;
    const factionA = state.factions.find((faction) => faction.id === a);
    const factionB = state.factions.find((faction) => faction.id === b);
    const betrayalRisk = Math.max(factionA?.traits.betrayal ?? 0, factionB?.traits.betrayal ?? 0);

    if (state.tick - pact.startedAtTick > state.config.tickRate * 16 && betrayalRisk > 0.3) {
      const betrayer = (factionA?.traits.betrayal ?? 0) >= (factionB?.traits.betrayal ?? 0) ? factionA : factionB;

      if (betrayer) {
        pact.status = "betrayed";
        pact.betrayedByFactionId = betrayer.id;
        pact.endsAtTick = state.tick;
        appendEvent(state, {
          tick: state.tick,
          factionId: betrayer.id,
          type: "commander",
          message: `${betrayer.name} betrayed a ceasefire and resumed targeting.`
        });
      }
    }
  }
}

function markEnvironmentalDeaths(state: BattleState): void {
  for (const unit of state.units) {
    if (unit.state === "dead" || unit.health > 0) {
      continue;
    }

    unit.state = "dead";
    unit.velocity = { x: 0, y: 0 };
    unit.targetId = null;
    appendHeatPoint(state, {
      kind: "death",
      position: { ...unit.position },
      intensity: 1,
      factionId: unit.factionId
    });

    const faction = state.factions.find((candidate) => candidate.id === unit.factionId);
    appendEvent(state, {
      tick: state.tick,
      factionId: unit.factionId,
      type: "death",
      message: `${faction?.name ?? unit.factionId} ${unit.type} was lost to the arena.`
    });
  }
}

function markEliminations(state: BattleState): void {
  for (const faction of state.factions) {
    const aliveCount = state.units.filter((unit) => unit.factionId === faction.id && unit.state !== "dead" && unit.health > 0).length;

    if (aliveCount === 0 && !faction.eliminated) {
      faction.eliminated = true;
      appendEvent(state, {
        tick: state.tick,
        factionId: faction.id,
        type: "elimination",
        message: `${faction.name} has been eliminated.`
      });
    }
  }
}

function endBattle(state: BattleState, winnerFactionId: FactionId | null, reason: string): BattleState {
  state.status = "ended";
  state.winnerFactionId = winnerFactionId;
  state.factions = calculateScores(state);
  learnFromBattle(state, winnerFactionId);

  const winnerName = winnerFactionId ? state.factions.find((faction) => faction.id === winnerFactionId)?.name : "No faction";
  appendEvent(state, {
    tick: state.tick,
    factionId: winnerFactionId,
    type: "victory",
    message: `${winnerName ?? "No faction"} wins. ${reason}`
  });

  return state;
}

function learnFromBattle(state: BattleState, winnerFactionId: FactionId | null): void {
  if (!state.config.features.evolution) {
    return;
  }

  const scoreByFaction = state.factions.reduce<Record<FactionId, number>>((summary, faction) => {
    summary[faction.id] = faction.score;
    return summary;
  }, {} as Record<FactionId, number>);

  state.battleMemory.push({
    id: `memory-${state.id}-${state.tick}`,
    winnerFactionId,
    durationTicks: state.tick,
    scoreByFaction,
    learnedAtTick: state.tick
  });

  for (const faction of state.factions) {
    const won = faction.id === winnerFactionId;
    const alive = getAliveUnits(state.units, faction.id);
    const cavalryAlive = alive.filter((unit) => unit.type === "cavalry").length;
    const artilleryAlive = alive.filter((unit) => unit.type === "artillery").length;
    const objectiveWins = state.objectives.filter((objective) => objective.completedByFactionId === faction.id).length;
    const survivalRatio = alive.length / Math.max(1, state.units.filter((unit) => unit.factionId === faction.id).length);

    faction.doctrine = {
      learnedRounds: faction.doctrine.learnedRounds + 1,
      objectiveBias: Math.max(0.75, Math.min(1.45, faction.doctrine.objectiveBias + (objectiveWins > 0 || won ? 0.04 : -0.015))),
      cavalryPreference: Math.max(0.75, Math.min(1.35, faction.doctrine.cavalryPreference + (cavalryAlive > 0 && won ? 0.03 : -0.01))),
      artilleryPreference: Math.max(0.75, Math.min(1.35, faction.doctrine.artilleryPreference + (artilleryAlive > 0 && faction.kills > 0 ? 0.025 : -0.008))),
      survivalBias: Math.max(0.78, Math.min(1.5, faction.doctrine.survivalBias + (survivalRatio > 0.42 ? 0.035 : -0.012)))
    };
  }
}

export function extractDoctrineMemory(state: BattleState): Record<FactionId, FactionDoctrine> {
  return state.factions.reduce<Record<FactionId, FactionDoctrine>>((summary, faction) => {
    summary[faction.id] = { ...faction.doctrine };
    return summary;
  }, {} as Record<FactionId, FactionDoctrine>);
}

function resolveVictory(state: BattleState): BattleState {
  const livingFactions = state.factions.filter((faction) => getAliveUnits(state.units, faction.id).length > 0);

  if (livingFactions.length <= 1) {
    return endBattle(state, livingFactions[0]?.id ?? null, "All rival factions are down.");
  }

  if (state.tick >= state.config.maxTicks) {
    state.factions = calculateScores(state);
    const winner = [...state.factions].sort((a, b) => b.score - a.score)[0];
    return endBattle(state, winner?.id ?? null, "Time limit reached; winner selected by score.");
  }

  state.factions = calculateScores(state);
  return state;
}

export function createInitialBattle(overrides: SimulationConfigOverrides = {}): BattleState {
  const config = resolveConfig(overrides);
  const rng = new SeededRandom(config.seed);
  const factions = FACTION_IDS.map((id) => makeFaction(id, overrides.doctrineMemory));
  const units = factions.flatMap((faction) => spawnFactionUnits(faction, rng, config.armyComposition));
  const { terrainZones, obstacles } = createTerrain(config.width, config.height);
  const state: BattleState = {
    id: `battle-${config.seed}`,
    status: "ready",
    tick: 0,
    elapsedSeconds: 0,
    config,
    factions,
    units,
    terrainZones,
    obstacles,
    safeZone: createInitialSafeZone(config),
    lootCrates: createLootCrates(config, rng),
    objectives: createObjectives(config),
    mapEvents: [],
    diplomacy: [],
    trails: [],
    heatmap: [],
    replayFrames: [],
    battleMemory: [],
    events: [],
    effects: [],
    winnerFactionId: null
  };

  appendEvent(state, {
    tick: 0,
    factionId: null,
    type: "system",
    message: "Simulation initialized in mock-safe alpha mode."
  });

  return {
    ...state,
    factions: calculateScores(state)
  };
}

export function startBattle(state: BattleState): BattleState {
  const next = cloneState(state);

  if (next.status === "running") {
    return next;
  }

  next.status = "running";
  appendEvent(next, {
    tick: next.tick,
    factionId: null,
    type: "system",
    message: "Battle started. Commanders are issuing high-level orders."
  });

  return next;
}

export function pauseBattle(state: BattleState): BattleState {
  const next = cloneState(state);

  if (next.status === "running") {
    next.status = "paused";
  }

  return next;
}

export function resumeBattle(state: BattleState): BattleState {
  const next = cloneState(state);

  if (next.status === "paused" || next.status === "ready") {
    next.status = "running";
  }

  return next;
}

export function applyCommanderOrder(state: BattleState, factionId: FactionId, order: CommanderOrder, source = "mock"): BattleState {
  if (state.status === "ended") {
    return state;
  }

  const next = cloneState(state);
  const faction = next.factions.find((candidate) => candidate.id === factionId);

  if (!faction || faction.eliminated) {
    return next;
  }

  const previousStrategy = faction.currentStrategy;
  faction.currentStrategy = order.strategy;
  faction.commanderMessage = order.message.slice(0, 180);
  faction.currentOrder = { ...order, message: order.message.slice(0, 180) };

  for (const unit of next.units) {
    if (unit.factionId === factionId && unit.state !== "dead") {
      unit.currentOrder = interpretOrderForUnit({ state: next, faction, unit, order });
      unit.state = order.strategy === "retreat" ? "retreating" : "moving";
      unit.targetId = null;
    }
  }

  const strategyText = previousStrategy === order.strategy ? `confirmed ${order.strategy}` : `switched to ${order.strategy}`;
  appendEvent(next, {
    tick: next.tick,
    factionId,
    type: "commander",
    message: `${faction.name} ${strategyText}: ${order.message} (${source})`
  });

  return next;
}

export function advanceBattle(state: BattleState): BattleState {
  if (state.status !== "running") {
    return state;
  }

  const next = cloneState(state);
  next.tick += 1;
  next.elapsedSeconds = next.tick / next.config.tickRate;
  next.effects = next.effects.filter((effect) => next.tick - effect.createdAtTick <= 12);

  updateTimedBoosts(next.units);
  applyCommanderAura(next.units);
  applySurvivalPressure(next);
  updateMapEvents(next);
  applySafeZone(next);
  updateMovement(next, next.units);
  claimLootCrates(next);
  updateObjectives(next);

  const combat = resolveCombat(next, next.units, next.factions);
  next.events.push(...combat.events);
  next.effects.push(...combat.effects);

  for (const effect of combat.effects) {
    appendHeatPoint(next, {
      kind: "combat",
      position: { ...effect.to },
      intensity: effect.kind === "shell" ? 0.9 : 0.45,
      factionId: effect.factionId
    });
  }

  markEnvironmentalDeaths(next);
  next.factions = calculateScores(next);
  updateDiplomacy(next);
  markEliminations(next);
  pushTrailSnapshot(next);
  pushReplayFrame(next);
  return resolveVictory(next);
}
