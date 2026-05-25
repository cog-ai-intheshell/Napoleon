import type { LLMProvider } from "@/lib/llm/provider";
import type { CommanderInput, CommanderOrder } from "@/lib/simulation/types";

export class AnthropicProvider implements LLMProvider {
  name = "anthropic";
  private apiKey?: string;

  constructor(options: { apiKey?: string } = {}) {
    this.apiKey = options.apiKey;
  }

  async generateOrder(input: CommanderInput): Promise<CommanderOrder> {
    void input;

    if (!this.apiKey) {
      throw new Error("Anthropic API key is missing.");
    }

    throw new Error("AnthropicProvider is a placeholder in this MVP. Falling back to MockProvider.");
  }
}
