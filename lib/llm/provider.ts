import type { CommanderInput, CommanderOrder, FactionId } from "@/lib/simulation/types";

export interface LLMProvider {
  name: string;
  generateOrder(input: CommanderInput): Promise<CommanderOrder>;
}

export type ProviderKind = "mock" | "openai" | "anthropic" | "gemini" | "xai";

export function providerKindForFaction(factionId: FactionId): ProviderKind {
  switch (factionId) {
    case "chatgpt":
      return "openai";
    case "claude":
      return "anthropic";
    case "gemini":
      return "gemini";
    case "grok":
      return "xai";
  }
}
