"use client";

import { create } from "zustand";
import { MockProvider } from "@/lib/llm/mockProvider";
import { createCommanderInput } from "@/lib/llm/prompt";
import { CommanderOrderSchema } from "@/lib/llm/schema";
import {
  advanceBattle,
  applyCommanderOrder,
  createInitialBattle,
  extractDoctrineMemory,
  pauseBattle as pauseBattleState,
  resumeBattle,
  startBattle as startBattleState
} from "@/lib/simulation/engine";
import { ARMY_COMPOSITION_LIMITS, DEFAULT_ARMY_COMPOSITION } from "@/lib/simulation/types";
import type {
  ArmyComposition,
  BattleMemory,
  BattleState,
  CombatUnitType,
  CommanderOrder,
  FactionDoctrine,
  FactionId,
  SimulationConfig,
  SimulationFeatureFlags
} from "@/lib/simulation/types";

export type BattleSpeed = 0.5 | 1 | 2 | 4;

interface BattleStore {
  battle: BattleState;
  isRunning: boolean;
  speed: BattleSpeed;
  realMode: boolean;
  armyComposition: ArmyComposition;
  featureFlags: SimulationFeatureFlags;
  doctrineMemory: Partial<Record<FactionId, FactionDoctrine>>;
  battleHistory: BattleMemory[];
  pendingCommanderCalls: Partial<Record<FactionId, boolean>>;
  startBattle: () => void;
  pauseBattle: () => void;
  restartBattle: () => void;
  setSpeed: (speed: BattleSpeed) => void;
  setRealMode: (enabled: boolean) => void;
  setArmyUnitCount: (type: CombatUnitType, count: number) => void;
  toggleArmyUnitType: (type: CombatUnitType) => void;
  setFeatureFlag: (feature: keyof SimulationFeatureFlags, enabled: boolean) => void;
  tick: () => void;
  requestCommanderOrders: (snapshot?: BattleState) => void;
}

const mockProvider = new MockProvider();
const initialBattle = createInitialBattle();

function clampArmyCount(type: CombatUnitType, count: number) {
  return Math.max(0, Math.min(ARMY_COMPOSITION_LIMITS[type], Math.round(count)));
}

function resetBattleWithConfig(
  config: SimulationConfig,
  armyComposition: ArmyComposition,
  featureFlags: SimulationFeatureFlags,
  doctrineMemory: Partial<Record<FactionId, FactionDoctrine>>
): BattleState {
  return createInitialBattle({
    ...config,
    armyComposition,
    features: featureFlags,
    doctrineMemory
  });
}

async function requestOrderFromApi(input: ReturnType<typeof createCommanderInput>, realMode: boolean): Promise<{
  order: CommanderOrder;
  source: string;
}> {
  const response = await fetch("/api/commander", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      input,
      mode: realMode ? "real" : "mock"
    })
  });

  if (!response.ok) {
    throw new Error(`Commander API failed with ${response.status}.`);
  }

  const payload = (await response.json()) as {
    order?: unknown;
    provider?: string;
    fallback?: boolean;
  };
  const parsed = CommanderOrderSchema.safeParse(payload.order);

  if (!parsed.success) {
    throw new Error("Commander API returned invalid order JSON.");
  }

  return {
    order: parsed.data,
    source: payload.fallback ? `${payload.provider ?? "mock"} fallback` : payload.provider ?? "api"
  };
}

export const useBattleStore = create<BattleStore>((set, get) => ({
  battle: initialBattle,
  isRunning: false,
  speed: 1,
  realMode: false,
  armyComposition: { ...initialBattle.config.armyComposition },
  featureFlags: { ...initialBattle.config.features },
  doctrineMemory: {},
  battleHistory: [],
  pendingCommanderCalls: {},

  startBattle: () => {
    const current = get().battle;
    const armyComposition = get().armyComposition;
    const featureFlags = get().featureFlags;
    const doctrineMemory = get().doctrineMemory;
    const battle =
      current.status === "ended"
        ? startBattleState(createInitialBattle({ seed: current.config.seed, armyComposition, features: featureFlags, doctrineMemory }))
        : current.status === "paused"
          ? resumeBattle(current)
          : startBattleState(current);

    set({ battle, isRunning: true });
    get().requestCommanderOrders(battle);
  },

  pauseBattle: () => {
    set((state) => ({
      battle: pauseBattleState(state.battle),
      isRunning: false
    }));
  },

  restartBattle: () => {
    const seed = get().battle.config.seed;
    const armyComposition = get().armyComposition;
    const featureFlags = get().featureFlags;
    const doctrineMemory = get().doctrineMemory;

    set({
      battle: createInitialBattle({ seed, armyComposition, features: featureFlags, doctrineMemory }),
      isRunning: false,
      pendingCommanderCalls: {}
    });
  },

  setSpeed: (speed) => set({ speed }),

  setRealMode: (enabled) => set({ realMode: enabled }),

  setArmyUnitCount: (type, count) => {
    set((state) => {
      const armyComposition = {
        ...state.armyComposition,
        [type]: clampArmyCount(type, count)
      };

      return {
        armyComposition,
        battle: resetBattleWithConfig(state.battle.config, armyComposition, state.featureFlags, state.doctrineMemory),
        isRunning: false,
        pendingCommanderCalls: {}
      };
    });
  },

  toggleArmyUnitType: (type) => {
    set((state) => {
      const currentCount = state.armyComposition[type];
      const armyComposition = {
        ...state.armyComposition,
        [type]: currentCount > 0 ? 0 : DEFAULT_ARMY_COMPOSITION[type]
      };

      return {
        armyComposition,
        battle: resetBattleWithConfig(state.battle.config, armyComposition, state.featureFlags, state.doctrineMemory),
        isRunning: false,
        pendingCommanderCalls: {}
      };
    });
  },

  setFeatureFlag: (feature, enabled) => {
    set((state) => {
      const featureFlags = {
        ...state.featureFlags,
        [feature]: enabled
      };

      return {
        featureFlags,
        battle: resetBattleWithConfig(state.battle.config, state.armyComposition, featureFlags, state.doctrineMemory),
        isRunning: false,
        pendingCommanderCalls: {}
      };
    });
  },

  tick: () => {
    const { battle, isRunning } = get();

    if (!isRunning || battle.status !== "running") {
      return;
    }

    const next = advanceBattle(battle);
    const didEnd = battle.status === "running" && next.status === "ended";

    set({
      battle: next,
      isRunning: next.status === "running",
      ...(didEnd
        ? {
            doctrineMemory: extractDoctrineMemory(next),
            battleHistory: [...get().battleHistory, ...next.battleMemory].slice(-12)
          }
        : {})
    });

    if (next.status === "running" && next.tick > 0 && next.tick % next.config.commanderIntervalTicks === 0) {
      get().requestCommanderOrders(next);
    }
  },

  requestCommanderOrders: (snapshot) => {
    const state = get();
    const battle = snapshot ?? state.battle;

    if (battle.status !== "running") {
      return;
    }

    for (const faction of battle.factions) {
      if (faction.eliminated || state.pendingCommanderCalls[faction.id]) {
        continue;
      }

      const input = createCommanderInput(battle, faction.id);

      set((current) => ({
        pendingCommanderCalls: {
          ...current.pendingCommanderCalls,
          [faction.id]: true
        }
      }));

      void (async () => {
        try {
          const result = state.realMode
            ? await requestOrderFromApi(input, true)
            : {
                order: await mockProvider.generateOrder(input),
                source: "mock"
              };

          set((current) => {
            if (current.battle.status !== "running" || current.battle.tick < battle.tick) {
              return {
                pendingCommanderCalls: {
                  ...current.pendingCommanderCalls,
                  [faction.id]: false
                }
              };
            }

            return {
              battle: applyCommanderOrder(current.battle, faction.id, result.order, result.source),
              pendingCommanderCalls: {
                ...current.pendingCommanderCalls,
                [faction.id]: false
              }
            };
          });
        } catch {
          const fallbackOrder = await mockProvider.generateOrder(input);

          set((current) => ({
            battle:
              current.battle.status === "running"
                ? applyCommanderOrder(current.battle, faction.id, fallbackOrder, "mock fallback")
                : current.battle,
            pendingCommanderCalls: {
              ...current.pendingCommanderCalls,
              [faction.id]: false
            }
          }));
        }
      })();
    }
  }
}));
