import { OpenAIProvider } from "@/lib/llm/openaiProvider";

export class XAIProvider extends OpenAIProvider {
  constructor(options: { apiKey?: string; model?: string } = {}) {
    super({
      name: "xai",
      apiKey: options.apiKey,
      model: options.model ?? "grok-2-latest",
      baseUrl: "https://api.x.ai/v1"
    });
  }
}
