import type { LLMProvider } from "@/lib/llm/provider";
import type { CommanderInput, CommanderOrder } from "@/lib/simulation/types";

export class GeminiProvider implements LLMProvider {
  name = "gemini";
  private apiKey?: string;

  constructor(options: { apiKey?: string } = {}) {
    this.apiKey = options.apiKey;
  }

  async generateOrder(input: CommanderInput): Promise<CommanderOrder> {
    void input;

    if (!this.apiKey) {
      throw new Error("Gemini API key is missing.");
    }

    throw new Error("GeminiProvider is a placeholder in this MVP. Falling back to MockProvider.");
  }
}
