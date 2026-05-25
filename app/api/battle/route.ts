import { NextResponse } from "next/server";
import { createInitialBattle } from "@/lib/simulation/engine";

export async function GET() {
  return NextResponse.json(createInitialBattle());
}
