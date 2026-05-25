import { NextRequest, NextResponse } from "next/server";
import { AnthropicProvider } from "@/lib/llm/anthropicProvider";
import { GeminiProvider } from "@/lib/llm/geminiProvider";
import { MockProvider } from "@/lib/llm/mockProvider";
import { OpenAIProvider } from "@/lib/llm/openaiProvider";
import type { LLMProvider } from "@/lib/llm/provider";
import { providerKindForFaction } from "@/lib/llm/provider";
import { CommanderInputSchema } from "@/lib/llm/schema";
import { XAIProvider } from "@/lib/llm/xaiProvider";
import type { CommanderInput } from "@/lib/simulation/types";

export const runtime = "nodejs";

function providerForInput(input: CommanderInput): LLMProvider {
  const kind = providerKindForFaction(input.factionId);

  switch (kind) {
    case "openai":
      return new OpenAIProvider({
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL
      });
    case "anthropic":
      return new AnthropicProvider({
        apiKey: process.env.ANTHROPIC_API_KEY
      });
    case "gemini":
      return new GeminiProvider({
        apiKey: process.env.GEMINI_API_KEY
      });
    case "xai":
      return new XAIProvider({
        apiKey: process.env.XAI_API_KEY,
        model: process.env.XAI_MODEL
      });
    case "mock":
      return new MockProvider();
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { input?: unknown; mode?: "mock" | "real" };
  const parsed = CommanderInputSchema.safeParse(body.input ?? body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid commander input.",
        issues: parsed.error.issues
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const mock = new MockProvider();

  if (body.mode === "mock") {
    const order = await mock.generateOrder(input);
    return NextResponse.json({ order, provider: mock.name, fallback: false });
  }

  const provider = providerForInput(input);

  try {
    const order = await provider.generateOrder(input);
    return NextResponse.json({ order, provider: provider.name, fallback: false });
  } catch (error) {
    const order = await mock.generateOrder(input);

    return NextResponse.json({
      order,
      provider: mock.name,
      fallback: true,
      reason: error instanceof Error ? error.message : "Provider failed."
    });
  }
}
