import { buildCommanderMessages } from "@/lib/llm/prompt";
import type { LLMProvider } from "@/lib/llm/provider";
import { parseCommanderOrderText } from "@/lib/llm/schema";
import type { CommanderInput, CommanderOrder } from "@/lib/simulation/types";

interface OpenAIProviderOptions {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  name?: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

export class OpenAIProvider implements LLMProvider {
  name: string;
  private apiKey?: string;
  private baseUrl: string;
  private model: string;

  constructor(options: OpenAIProviderOptions = {}) {
    this.name = options.name ?? "openai";
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? "https://api.openai.com/v1";
    this.model = options.model ?? "gpt-4o-mini";
  }

  async generateOrder(input: CommanderInput): Promise<CommanderOrder> {
    if (!this.apiKey) {
      throw new Error(`${this.name} API key is missing.`);
    }

    const messages = buildCommanderMessages(input);
    const first = await this.callJsonModel(messages);
    const parsed = parseCommanderOrderText(first);

    if (parsed) {
      return parsed;
    }

    const repaired = await this.callJsonModel([
      ...messages,
      {
        role: "user",
        content: `Repair this invalid commander response into valid JSON only, matching the schema exactly:\n${first}`
      }
    ]);
    const repairedParsed = parseCommanderOrderText(repaired);

    if (!repairedParsed) {
      throw new Error(`${this.name} returned invalid commander JSON after one repair attempt.`);
    }

    return repairedParsed;
  }

  private async callJsonModel(messages: Array<{ role: "system" | "user"; content: string }>): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.25,
        response_format: { type: "json_object" }
      })
    });
    const data = (await response.json()) as ChatCompletionResponse;

    if (!response.ok) {
      throw new Error(data.error?.message ?? `${this.name} request failed with ${response.status}.`);
    }

    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error(`${this.name} returned an empty response.`);
    }

    return content;
  }
}
