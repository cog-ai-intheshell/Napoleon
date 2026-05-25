import type { Obstacle, TerrainZone, Vector2 } from "@/lib/simulation/types";

export function distance(a: Vector2, b: Vector2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalize(vector: Vector2): Vector2 {
  const length = Math.hypot(vector.x, vector.y);

  if (length === 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: vector.x / length,
    y: vector.y / length
  };
}

export function moveToward(from: Vector2, to: Vector2, maxDistance: number): Vector2 {
  const delta = { x: to.x - from.x, y: to.y - from.y };
  const length = Math.hypot(delta.x, delta.y);

  if (length <= maxDistance || length === 0) {
    return { ...to };
  }

  const direction = normalize(delta);
  return {
    x: from.x + direction.x * maxDistance,
    y: from.y + direction.y * maxDistance
  };
}

export function pointInZone(point: Vector2, zone: TerrainZone): boolean {
  return (
    point.x >= zone.x &&
    point.x <= zone.x + zone.width &&
    point.y >= zone.y &&
    point.y <= zone.y + zone.height
  );
}

export function obstaclePush(point: Vector2, obstacle: Obstacle, padding = 8): Vector2 {
  const radius = obstacle.radius + padding;
  const delta = {
    x: point.x - obstacle.x,
    y: point.y - obstacle.y
  };
  const length = Math.hypot(delta.x, delta.y);

  if (length >= radius || length === 0) {
    return point;
  }

  const direction = normalize(delta);
  return {
    x: obstacle.x + direction.x * radius,
    y: obstacle.y + direction.y * radius
  };
}

export function clampToBattlefield(point: Vector2, width: number, height: number, padding = 20): Vector2 {
  return {
    x: clamp(point.x, padding, width - padding),
    y: clamp(point.y, padding, height - padding)
  };
}

export function rectCenter(rect: { x: number; y: number; width: number; height: number }): Vector2 {
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2
  };
}
