import type { Obstacle, TerrainZone } from "@/lib/simulation/types";

export function createTerrain(width: number, height: number): {
  terrainZones: TerrainZone[];
  obstacles: Obstacle[];
} {
  return {
    terrainZones: [
      {
        id: "center-command-zone",
        kind: "center",
        label: "Center Relay",
        x: width * 0.41,
        y: height * 0.34,
        width: width * 0.18,
        height: height * 0.32,
        movementModifier: 1,
        attackModifier: 1.02
      },
      {
        id: "north-forest",
        kind: "forest",
        label: "Signal Woods",
        x: width * 0.22,
        y: height * 0.12,
        width: width * 0.21,
        height: height * 0.16,
        movementModifier: 0.72,
        attackModifier: 0.92
      },
      {
        id: "south-ruins",
        kind: "ruins",
        label: "Ruined Battery",
        x: width * 0.56,
        y: height * 0.71,
        width: width * 0.21,
        height: height * 0.15,
        movementModifier: 0.82,
        attackModifier: 1.08
      },
      {
        id: "west-ridge",
        kind: "hill",
        label: "West Ridge",
        x: width * 0.1,
        y: height * 0.48,
        width: width * 0.17,
        height: height * 0.14,
        movementModifier: 0.9,
        attackModifier: 1.12
      },
      {
        id: "east-marsh",
        kind: "water",
        label: "Telemetry Marsh",
        x: width * 0.76,
        y: height * 0.39,
        width: width * 0.14,
        height: height * 0.18,
        movementModifier: 0.62,
        attackModifier: 0.88
      }
    ],
    obstacles: [
      { id: "antenna-array", x: width * 0.49, y: height * 0.27, radius: 28 },
      { id: "burned-tank", x: width * 0.35, y: height * 0.56, radius: 34 },
      { id: "relay-tower", x: width * 0.64, y: height * 0.45, radius: 30 },
      { id: "supply-crates", x: width * 0.5, y: height * 0.73, radius: 24 }
    ]
  };
}

export function terrainStyle(kind: TerrainZone["kind"]): {
  fill: string;
  stroke: string;
} {
  switch (kind) {
    case "center":
      return { fill: "rgba(93, 113, 252, 0.1)", stroke: "rgba(93, 113, 252, 0.32)" };
    case "forest":
      return { fill: "rgba(39, 174, 96, 0.1)", stroke: "rgba(39, 174, 96, 0.3)" };
    case "hill":
      return { fill: "rgba(248, 149, 64, 0.1)", stroke: "rgba(248, 149, 64, 0.28)" };
    case "ruins":
      return { fill: "rgba(248, 248, 248, 0.055)", stroke: "rgba(248, 248, 248, 0.12)" };
    case "water":
      return { fill: "rgba(93, 113, 252, 0.07)", stroke: "rgba(93, 113, 252, 0.18)" };
  }
}
