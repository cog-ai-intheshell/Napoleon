"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { BattleState, Faction, Unit, UnitType, Vector2 } from "@/lib/simulation/types";

interface BattlefieldCanvasProps {
  battle: BattleState;
}

interface UnitRecord {
  group: THREE.Group;
  healthFill: THREE.Mesh;
}

interface SceneRecord {
  camera: THREE.OrthographicCamera;
  effectsGroup: THREE.Group;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  unitGroups: Map<string, UnitRecord>;
  zoom: number;
}

const FIELD_WIDTH = 120;
const FIELD_DEPTH = 80;
const GROUND_WIDTH = 280;
const GROUND_DEPTH = 190;
const BASE_VIEW_HEIGHT = 76;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.8;
const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function hexColor(hex: string, multiplier = 1): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(multiplier);
}

function worldPoint(point: Vector2, battle: BattleState): THREE.Vector3 {
  return new THREE.Vector3(
    (point.x / battle.config.width - 0.5) * FIELD_WIDTH,
    0,
    (point.y / battle.config.height - 0.5) * FIELD_DEPTH
  );
}

function worldRect(rect: { x: number; y: number; width: number; height: number }, battle: BattleState) {
  return {
    center: worldPoint({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, battle),
    width: (rect.width / battle.config.width) * FIELD_WIDTH,
    depth: (rect.height / battle.config.height) * FIELD_DEPTH
  };
}

function worldRadii(radius: number, battle: BattleState) {
  return {
    x: (radius / battle.config.width) * FIELD_WIDTH,
    z: (radius / battle.config.height) * FIELD_DEPTH
  };
}

function factionMaterial(faction: Faction, multiplier = 0.5): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hexColor(faction.color, multiplier),
    emissive: hexColor(faction.color, 0.08),
    roughness: 0.82,
    metalness: 0.06
  });
}

function accentMaterial(faction: Faction): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: faction.color,
    emissive: faction.color,
    emissiveIntensity: 0.12,
    roughness: 0.68,
    metalness: 0.03
  });
}

function addBox(group: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addCylinder(
  group: THREE.Group,
  radius: number,
  height: number,
  position: [number, number, number],
  material: THREE.Material,
  rotation: [number, number, number] = [0, 0, 0]
) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 8), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function createFlagTexture(faction: Faction): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = faction.color;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(34, 34, 188, 188);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(248, 248, 248, 0.55)";
  ctx.lineWidth = 5;
  ctx.strokeRect(34, 34, 188, 188);
  ctx.fillStyle = "rgba(248, 248, 248, 0.94)";
  ctx.font = "900 64px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(faction.name.slice(0, 2).toUpperCase(), 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1280;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#a6bc73");
  gradient.addColorStop(0.55, "#8ea765");
  gradient.addColorStop(1, "#607d55");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const patches = [
    ["rgba(55, 89, 66, 0.36)", 118, 190, 360, 180],
    ["rgba(172, 130, 79, 0.22)", 760, 880, 520, 120],
    ["rgba(42, 64, 53, 0.32)", 1450, 780, 420, 260],
    ["rgba(216, 190, 117, 0.18)", 900, 1010, 650, 80],
    ["rgba(87, 116, 71, 0.38)", 1600, 140, 320, 150],
    ["rgba(31, 52, 49, 0.28)", 230, 940, 340, 180]
  ] as const;

  for (const [color, x, y, width, height] of patches) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((x + y) * 0.0008);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, width, height, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = "rgba(248, 248, 248, 0.2)";
  ctx.lineWidth = 4;

  for (let i = 0; i < 14; i += 1) {
    const x = 180 + i * 118;
    const y = 240 + (i % 5) * 80;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 74, y);
    ctx.lineTo(x + 74, y + 48);
    ctx.lineTo(x + 160, y + 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 168, y + 48, 12, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.lineTo(2048, 1040);
  ctx.moveTo(250, 1280);
  ctx.lineTo(1880, 0);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

function createSoldier(faction: Faction) {
  const group = new THREE.Group();
  const body = factionMaterial(faction, 0.42);
  const accent = accentMaterial(faction);
  const dark = new THREE.MeshStandardMaterial({ color: 0x101019, roughness: 0.9, metalness: 0.08 });

  addBox(group, [0.8, 1.35, 0.58], [0, 1.32, 0], body);
  addBox(group, [1.05, 0.34, 0.7], [0, 1.98, 0], dark);
  addBox(group, [0.34, 0.78, 0.34], [-0.22, 0.42, 0], dark);
  addBox(group, [0.34, 0.78, 0.34], [0.22, 0.42, 0], dark);
  addBox(group, [0.28, 0.72, 0.28], [-0.64, 1.35, 0], dark);
  addBox(group, [0.28, 0.72, 0.28], [0.64, 1.35, 0], dark);
  addBox(group, [0.52, 0.2, 0.7], [0, 2.58, 0], accent);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), body);
  head.position.set(0, 2.34, 0);
  head.castShadow = true;
  group.add(head);

  addBox(group, [0.12, 1.22, 0.12], [0.76, 1.36, -0.16], accent,);
  addBox(group, [0.12, 0.9, 0.58], [-0.74, 1.38, 0.18], accent);

  return group;
}

function createCavalry(faction: Faction) {
  const group = new THREE.Group();
  const body = factionMaterial(faction, 0.35);
  const accent = accentMaterial(faction);
  const dark = new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 0.95 });

  addBox(group, [1.8, 0.68, 0.68], [0, 0.92, 0], dark);
  addBox(group, [0.62, 0.62, 0.62], [0.95, 1.15, 0], dark);
  addBox(group, [0.24, 0.9, 0.24], [-0.55, 0.35, -0.25], dark);
  addBox(group, [0.24, 0.9, 0.24], [-0.55, 0.35, 0.25], dark);
  addBox(group, [0.24, 0.9, 0.24], [0.55, 0.35, -0.25], dark);
  addBox(group, [0.24, 0.9, 0.24], [0.55, 0.35, 0.25], dark);
  addBox(group, [0.62, 1.05, 0.5], [-0.1, 1.82, 0], body);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.72, 5), body);
  head.position.set(-0.1, 2.55, 0);
  head.castShadow = true;
  group.add(head);

  addCylinder(group, 0.055, 2.4, [0.52, 2.02, -0.46], accent, [Math.PI / 2.6, 0, 0.25]);
  group.scale.setScalar(1.16);
  return group;
}

function createArcher(faction: Faction) {
  const group = createSoldier(faction);
  const accent = accentMaterial(faction);
  const dark = new THREE.MeshStandardMaterial({ color: 0x080910, roughness: 0.9 });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.035, 6, 18, Math.PI * 1.3), accent);

  bow.position.set(-0.86, 1.62, 0.08);
  bow.rotation.set(Math.PI / 2, 0.08, Math.PI / 2);
  bow.castShadow = true;
  group.add(bow);
  addCylinder(group, 0.025, 1.7, [-0.86, 1.62, 0.08], dark, [0.14, 0, 0]);
  addCylinder(group, 0.035, 1.35, [0.7, 1.32, -0.42], accent, [Math.PI / 2.1, 0, 0.18]);

  return group;
}

function createPikeman(faction: Faction) {
  const group = createSoldier(faction);
  const accent = accentMaterial(faction);
  const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 5), accent);

  addCylinder(group, 0.045, 3.7, [0.76, 1.92, -0.36], accent, [Math.PI / 2.8, 0, -0.2]);
  spearHead.position.set(1.12, 3.55, -0.78);
  spearHead.rotation.set(Math.PI / 2.8, 0, -0.2);
  spearHead.castShadow = true;
  group.add(spearHead);

  return group;
}

function createBerserker(faction: Faction) {
  const group = createSoldier(faction);
  const accent = accentMaterial(faction);
  const dark = new THREE.MeshStandardMaterial({ color: 0x050509, roughness: 0.95 });

  addBox(group, [0.92, 0.22, 0.78], [0, 2.72, 0], accent);
  addCylinder(group, 0.055, 1.18, [-0.76, 1.5, -0.2], dark, [0.4, 0, -0.72]);
  addCylinder(group, 0.055, 1.18, [0.76, 1.5, -0.2], dark, [0.4, 0, 0.72]);
  addBox(group, [0.42, 0.14, 0.28], [-1.04, 1.96, -0.44], accent);
  addBox(group, [0.42, 0.14, 0.28], [1.04, 1.96, -0.44], accent);
  group.scale.set(1.12, 1.05, 1.12);

  return group;
}

function createArtillery(faction: Faction) {
  const group = new THREE.Group();
  const body = factionMaterial(faction, 0.48);
  const accent = accentMaterial(faction);
  const dark = new THREE.MeshStandardMaterial({ color: 0x101019, roughness: 0.86, metalness: 0.12 });

  addBox(group, [1.8, 0.35, 1.1], [0, 0.45, 0], body);
  addCylinder(group, 0.24, 2.25, [0.2, 0.82, -0.08], accent, [Math.PI / 2, 0, Math.PI / 2]);
  addCylinder(group, 0.38, 0.26, [-0.72, 0.42, -0.64], dark, [Math.PI / 2, 0, 0]);
  addCylinder(group, 0.38, 0.26, [-0.72, 0.42, 0.64], dark, [Math.PI / 2, 0, 0]);
  addCylinder(group, 0.38, 0.26, [0.72, 0.42, -0.64], dark, [Math.PI / 2, 0, 0]);
  addCylinder(group, 0.38, 0.26, [0.72, 0.42, 0.64], dark, [Math.PI / 2, 0, 0]);
  group.scale.setScalar(1.28);
  return group;
}

function createCommander(faction: Faction) {
  const group = createSoldier(faction);
  const flagTexture = createFlagTexture(faction);
  const flagMaterial = new THREE.MeshBasicMaterial({
    map: flagTexture,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), flagMaterial);
  flag.position.set(0.92, 3.5, -0.3);
  flag.rotation.y = -0.28;
  group.add(flag);
  addCylinder(group, 0.045, 4.2, [0.88, 2.22, -0.3], accentMaterial(faction));
  group.scale.setScalar(1.25);
  return group;
}

function createUnitGroup(unit: Unit, faction: Faction): UnitRecord {
  const unitGroup = (() => {
    switch (unit.type) {
      case "cavalry":
        return createCavalry(faction);
      case "archer":
        return createArcher(faction);
      case "artillery":
        return createArtillery(faction);
      case "pikeman":
        return createPikeman(faction);
      case "berserker":
        return createBerserker(faction);
      case "commander":
        return createCommander(faction);
      case "soldier":
        return createSoldier(faction);
    }
  })();

  const healthBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.12), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  healthBase.position.set(0, unit.type === "commander" ? 4.2 : 3.25, 0);
  unitGroup.add(healthBase);

  const healthFill = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: 0x27ae60 }));
  healthFill.position.set(0, healthBase.position.y + 0.08, 0);
  unitGroup.add(healthFill);

  return { group: unitGroup, healthFill };
}

function unitScale(type: UnitType): number {
  switch (type) {
    case "soldier":
      return 1.18;
    case "cavalry":
      return 1.34;
    case "archer":
      return 1.12;
    case "artillery":
      return 1.22;
    case "pikeman":
      return 1.24;
    case "berserker":
      return 1.28;
    case "commander":
      return 1.42;
  }
}

function updateUnitTransform(record: UnitRecord, unit: Unit, battle: BattleState) {
  const point = worldPoint(unit.position, battle);
  const ratio = Math.max(0, unit.health / unit.maxHealth);
  const bob = unit.state === "moving" || unit.state === "retreating" ? Math.sin(battle.tick * 0.42 + unit.position.x * 0.03) * 0.08 : 0;
  const scale = unitScale(unit.type);

  record.group.position.set(point.x, bob, point.z);
  record.group.scale.setScalar(scale);

  const destination = unit.currentOrder.destination;
  const deltaX = destination.x - unit.position.x;
  const deltaY = destination.y - unit.position.y;

  if (Math.abs(deltaX) + Math.abs(deltaY) > 2) {
    record.group.rotation.y = Math.atan2(deltaX, deltaY);
  }

  record.healthFill.scale.x = ratio;
  record.healthFill.position.x = -(1 - ratio) * 1.05;
  const healthMaterial = record.healthFill.material as THREE.MeshBasicMaterial;
  healthMaterial.color.set(ratio > 0.45 ? "#27AE60" : ratio > 0.2 ? "#f89540" : "#EB5757");
}

function disposeGroup(group: THREE.Group) {
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;

    if (mesh.geometry) {
      mesh.geometry.dispose();
    }

    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      material.dispose();
    }
  });
}

function addTerrain(scene: THREE.Scene, battle: BattleState) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_WIDTH, GROUND_DEPTH, 1, 1),
    new THREE.MeshStandardMaterial({
      map: createGroundTexture(),
      roughness: 1,
      metalness: 0,
      color: 0xffffff
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  for (const zone of battle.terrainZones) {
    const rect = worldRect(zone, battle);
    const color = zone.kind === "forest" ? 0x27ae60 : zone.kind === "hill" ? 0xf89540 : zone.kind === "center" ? 0x5d71fc : 0xf8f8f8;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(rect.width, rect.depth),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: zone.kind === "ruins" ? 0.13 : 0.16,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(rect.center.x, 0.06, rect.center.z);
    scene.add(mesh);
  }

  for (const faction of battle.factions) {
    const rect = worldRect(faction.spawnArea, battle);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(rect.width, rect.depth),
      new THREE.MeshBasicMaterial({
        color: faction.color,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(rect.center.x, 0.09, rect.center.z);
    scene.add(mesh);
  }

  const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x2f3331, roughness: 0.95 });

  for (const obstacle of battle.obstacles) {
    const point = worldPoint(obstacle, battle);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry((obstacle.radius / battle.config.width) * FIELD_WIDTH, 0), rockMaterial);
    rock.position.set(point.x, 1.1, point.z);
    rock.scale.y = 0.62;
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }
}

function addLighting(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xe8f2bd, 0x1d241b, 2.2));

  const sun = new THREE.DirectionalLight(0xffffff, 2.8);
  sun.position.set(-42, 78, 36);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x7f93ff, 0.8);
  rim.position.set(55, 34, -72);
  scene.add(rim);
}

function resizeRenderer(record: SceneRecord, canvas: HTMLCanvasElement) {
  const parent = canvas.parentElement;

  if (!parent) {
    return;
  }

  const { width, height } = parent.getBoundingClientRect();
  const renderWidth = Math.max(1, Math.floor(width));
  const renderHeight = Math.max(1, Math.floor(height));
  const aspect = renderWidth / renderHeight;
  const camera = record.camera;

  record.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  record.renderer.setSize(renderWidth, renderHeight, false);
  camera.left = (-BASE_VIEW_HEIGHT * aspect) / 2;
  camera.right = (BASE_VIEW_HEIGHT * aspect) / 2;
  camera.top = BASE_VIEW_HEIGHT / 2;
  camera.bottom = -BASE_VIEW_HEIGHT / 2;
  camera.zoom = record.zoom;
  camera.updateProjectionMatrix();
}

function getGroundPointFromClient(canvas: HTMLCanvasElement, camera: THREE.Camera, clientX: number, clientY: number) {
  const bounds = canvas.getBoundingClientRect();

  if (bounds.width === 0 || bounds.height === 0) {
    return null;
  }

  const pointer = new THREE.Vector2(
    ((clientX - bounds.left) / bounds.width) * 2 - 1,
    -(((clientY - bounds.top) / bounds.height) * 2 - 1)
  );
  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector3();

  camera.updateMatrixWorld(true);
  raycaster.setFromCamera(pointer, camera);

  return raycaster.ray.intersectPlane(GROUND_PLANE, point) ? point : null;
}

function updateCanvasCameraTelemetry(canvas: HTMLCanvasElement, camera: THREE.Camera, zoom: number) {
  canvas.dataset.zoom = zoom.toFixed(2);
  canvas.dataset.cameraX = camera.position.x.toFixed(2);
  canvas.dataset.cameraZ = camera.position.z.toFixed(2);
}

function addFlatRing(group: THREE.Group, center: THREE.Vector3, radiusX: number, radiusZ: number, color: THREE.ColorRepresentation, opacity: number, y = 0.18) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.96, 1, 96),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(center.x, y, center.z);
  ring.scale.set(radiusX, radiusZ, 1);
  group.add(ring);
}

function addFlatDisc(group: THREE.Group, center: THREE.Vector3, radiusX: number, radiusZ: number, color: THREE.ColorRepresentation, opacity: number, y = 0.14) {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1, 42),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(center.x, y, center.z);
  disc.scale.set(radiusX, radiusZ, 1);
  group.add(disc);
}

function addBattleRoyaleOverlays(record: SceneRecord, battle: BattleState) {
  if (battle.safeZone) {
    const center = worldPoint(battle.safeZone.center, battle);
    const radius = worldRadii(battle.safeZone.radius, battle);
    addFlatDisc(record.effectsGroup, center, radius.x, radius.z, 0x0b1012, 0.16, 0.11);
    addFlatRing(record.effectsGroup, center, radius.x, radius.z, 0xf8f8f8, 0.58, 0.22);
  }

  const crateColors = {
    medkit: 0x27ae60,
    supply: 0xf89540,
    ammo: 0xf8f8f8,
    weapon: 0x5d71fc,
    artillery: 0xeb5757,
    morale: 0xcdd4ff
  } as const;

  for (const crate of battle.lootCrates) {
    if (crate.claimedByUnitId) {
      continue;
    }

    const position = worldPoint(crate.position, battle);
    const material = new THREE.MeshStandardMaterial({
      color: crateColors[crate.type],
      emissive: crateColors[crate.type],
      emissiveIntensity: 0.25,
      roughness: 0.7
    });
    const crateMesh = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 1.25), material);
    crateMesh.position.set(position.x, 0.58, position.z);
    crateMesh.rotation.y = battle.tick * 0.015;
    crateMesh.castShadow = true;
    record.effectsGroup.add(crateMesh);
  }
}

function addObjectiveOverlays(record: SceneRecord, battle: BattleState) {
  for (const objective of battle.objectives) {
    const position = worldPoint(objective.position, battle);
    const radius = worldRadii(objective.radius, battle);
    const faction = objective.controllingFactionId ? battle.factions.find((candidate) => candidate.id === objective.controllingFactionId) : null;
    const color = faction?.color ?? "#f8f8f8";

    addFlatRing(record.effectsGroup, position, radius.x, radius.z, color, objective.completedByFactionId ? 0.78 : 0.34, 0.2);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 })
    );
    mast.position.set(position.x, 2.1, position.z);
    record.effectsGroup.add(mast);
  }
}

function addIntelOverlays(record: SceneRecord, battle: BattleState) {
  if (!battle.config.features.intelOverlay) {
    return;
  }

  const trailGroups = new Map<string, THREE.Vector3[]>();

  for (const point of battle.trails) {
    const points = trailGroups.get(point.unitId) ?? [];
    const world = worldPoint(point.position, battle);
    points.push(new THREE.Vector3(world.x, 0.24, world.z));
    trailGroups.set(point.unitId, points);
  }

  let trailCount = 0;
  for (const [unitId, points] of trailGroups) {
    if (points.length < 2 || trailCount > 90) {
      continue;
    }

    const factionId = battle.trails.find((point) => point.unitId === unitId)?.factionId;
    const faction = battle.factions.find((candidate) => candidate.id === factionId);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points.slice(-16)),
      new THREE.LineBasicMaterial({
        color: faction?.color ?? "#ffffff",
        transparent: true,
        opacity: 0.28
      })
    );
    record.effectsGroup.add(line);
    trailCount += 1;
  }

  for (const heat of battle.heatmap.slice(-120)) {
    const age = battle.tick - heat.tick;
    const alpha = Math.max(0, Math.min(0.42, (1 - age / 160) * heat.intensity));

    if (alpha <= 0.02) {
      continue;
    }

    const position = worldPoint(heat.position, battle);
    const color = heat.kind === "death" ? 0xeb5757 : heat.kind === "storm" ? 0xf89540 : heat.kind === "frontline" ? 0xcdd4ff : 0x5d71fc;
    addFlatDisc(record.effectsGroup, position, 1.5 + heat.intensity * 1.8, 1.2 + heat.intensity * 1.4, color, alpha, 0.16);
  }
}

function addMapEventOverlays(record: SceneRecord, battle: BattleState) {
  for (const event of battle.mapEvents) {
    const position = worldPoint(event.position, battle);
    const radius = worldRadii(event.radius, battle);
    const color = event.kind === "bombardment" ? 0xeb5757 : event.kind === "supply_drop" || event.kind === "drone" ? 0x27ae60 : 0xf89540;
    const age = battle.tick - event.startedAtTick;
    const life = Math.max(1, event.endsAtTick - event.startedAtTick);
    const alpha = Math.max(0.08, 0.35 * (1 - age / life));
    addFlatRing(record.effectsGroup, position, radius.x, radius.z, color, alpha, 0.26);
  }
}

function updateEffects(record: SceneRecord, battle: BattleState) {
  record.effectsGroup.clear();

  addBattleRoyaleOverlays(record, battle);
  addObjectiveOverlays(record, battle);
  addMapEventOverlays(record, battle);
  addIntelOverlays(record, battle);

  for (const effect of battle.effects) {
    const from = worldPoint(effect.from, battle);
    const to = worldPoint(effect.to, battle);
    const faction = battle.factions.find((candidate) => candidate.id === effect.factionId);
    const age = battle.tick - effect.createdAtTick;
    const alpha = Math.max(0.08, 1 - age / 12);
    const points = [new THREE.Vector3(from.x, 2.5, from.z), new THREE.Vector3(to.x, 2.5, to.z)];
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({
        color: faction?.accentColor ?? "#ffffff",
        transparent: true,
        opacity: alpha
      })
    );
    record.effectsGroup.add(line);

    if (effect.kind === "shell") {
      const flare = new THREE.Mesh(
        new THREE.SphereGeometry(0.8 * alpha, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xf89540, transparent: true, opacity: 0.6 * alpha })
      );
      flare.position.set(to.x, 1.4, to.z);
      record.effectsGroup.add(flare);
    }
  }
}

function updateUnits(record: SceneRecord, battle: BattleState) {
  const aliveIds = new Set<string>();

  for (const unit of battle.units) {
    if (unit.state === "dead" || unit.health <= 0) {
      continue;
    }

    aliveIds.add(unit.id);
    const faction = battle.factions.find((candidate) => candidate.id === unit.factionId);

    if (!faction) {
      continue;
    }

    let unitRecord = record.unitGroups.get(unit.id);

    if (!unitRecord) {
      unitRecord = createUnitGroup(unit, faction);
      record.unitGroups.set(unit.id, unitRecord);
      record.scene.add(unitRecord.group);
    }

    updateUnitTransform(unitRecord, unit, battle);
  }

  for (const [id, unitRecord] of record.unitGroups.entries()) {
    if (!aliveIds.has(id)) {
      record.scene.remove(unitRecord.group);
      disposeGroup(unitRecord.group);
      record.unitGroups.delete(id);
    }
  }
}

export function BattlefieldCanvas({ battle }: BattlefieldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SceneRecord | null>(null);
  const initialBattleRef = useRef(battle);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x91aa68);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x91aa68);
    scene.fog = new THREE.Fog(0x91aa68, 86, 176);

    const camera = new THREE.OrthographicCamera(-80, 80, 45, -45, 0.1, 300);
    camera.position.set(58, 78, 74);
    camera.lookAt(0, 0, 0);

    addLighting(scene);
    addTerrain(scene, initialBattleRef.current);

    const effectsGroup = new THREE.Group();
    scene.add(effectsGroup);

    const record: SceneRecord = {
      camera,
      effectsGroup,
      renderer,
      scene,
      unitGroups: new Map<string, UnitRecord>(),
      zoom: 1
    };
    sceneRef.current = record;
    resizeRenderer(record, canvas);
    updateCanvasCameraTelemetry(canvas, camera, record.zoom);

    const observer = new ResizeObserver(() => resizeRenderer(record, canvas));
    observer.observe(canvas.parentElement ?? canvas);

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const pointBeforeZoom = getGroundPointFromClient(canvas, camera, event.clientX, event.clientY);
      const nextZoom = clamp(record.zoom * Math.exp(-event.deltaY * 0.0014), MIN_ZOOM, MAX_ZOOM);

      if (nextZoom === record.zoom) {
        return;
      }

      record.zoom = nextZoom;
      camera.zoom = nextZoom;
      camera.updateProjectionMatrix();

      const pointAfterZoom = getGroundPointFromClient(canvas, camera, event.clientX, event.clientY);

      if (pointBeforeZoom && pointAfterZoom) {
        camera.position.add(pointBeforeZoom.clone().sub(pointAfterZoom));
        camera.updateMatrixWorld(true);
      }

      updateCanvasCameraTelemetry(canvas, camera, nextZoom);
    };
    canvas.addEventListener("wheel", handleWheel, { passive: false });

    let animationFrame = 0;
    const render = () => {
      animationFrame = requestAnimationFrame(render);
      renderer.render(scene, camera);
    };
    render();

    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
      canvas.removeEventListener("wheel", handleWheel);
      for (const unitRecord of record.unitGroups.values()) {
        disposeGroup(unitRecord.group);
      }
      renderer.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const record = sceneRef.current;

    if (!record) {
      return;
    }

    updateUnits(record, battle);
    updateEffects(record, battle);
  }, [battle]);

  return <canvas ref={canvasRef} className="battle-canvas" aria-label="3D battlefield simulation canvas" />;
}
