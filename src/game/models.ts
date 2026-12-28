import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { TILE_SIZE, VehicleState } from './types';

export interface SharedMaterials {
  concreteDark: THREE.MeshStandardMaterial;
  concreteMid: THREE.MeshStandardMaterial;
  concreteLight: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  pumpYellow: THREE.MeshStandardMaterial;
  safetyOrange: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  caution: THREE.MeshStandardMaterial;
  pipeShell: THREE.MeshStandardMaterial;
  pipeActive: THREE.MeshStandardMaterial;
  windowDay: THREE.MeshStandardMaterial;
  windowWarm: THREE.MeshStandardMaterial;
  glassDark: THREE.MeshPhysicalMaterial;
  tire: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  leafA: THREE.MeshStandardMaterial;
  leafB: THREE.MeshStandardMaterial;
  leafC: THREE.MeshStandardMaterial;
  debris: THREE.MeshStandardMaterial;
  beaconOn: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedMaterials(tex: ProceduralTextureSet): SharedMaterials {
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  return {
    concreteDark: reg(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.04 })),
    concreteMid: reg(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82, metalness: 0.05 })),
    concreteLight: reg(new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.78, metalness: 0.04 })),
    steel: reg(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.86 })),
    steelDark: reg(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.82 })),
    brass: reg(new THREE.MeshStandardMaterial({ color: 0xd9a13a, roughness: 0.25, metalness: 0.88 })),
    pumpYellow: reg(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.22 })),
    safetyOrange: reg(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.44, metalness: 0.12 })),
    sandbag: reg(new THREE.MeshStandardMaterial({ color: 0xc2aa82, roughness: 0.94, metalness: 0.0 })),
    caution: reg(new THREE.MeshStandardMaterial({ map: tex.cautionStripe, color: 0xffffff, roughness: 0.48, metalness: 0.05 })),
    pipeShell: reg(new THREE.MeshStandardMaterial({ color: 0x4f46e5, roughness: 0.45, metalness: 0.35 })),
    pipeActive: reg(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.5,
        roughness: 0.25,
        metalness: 0.2,
      }),
    ),
    windowDay: reg(
      new THREE.MeshStandardMaterial({
        color: 0x3b5c78,
        emissive: 0x1e3a5f,
        emissiveIntensity: 0.2,
        roughness: 0.15,
        metalness: 0.72,
      }),
    ),
    windowWarm: reg(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.15,
      }),
    ),
    glassDark: reg(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
    ),
    tire: reg(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92, metalness: 0.02 })),
    headlight: reg(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfde047,
        emissiveIntensity: 1.15,
        roughness: 0.12,
      }),
    ),
    taillight: reg(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      }),
    ),
    bark: reg(new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.92, metalness: 0.0 })),
    leafA: reg(new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.8, metalness: 0.0 })),
    leafB: reg(new THREE.MeshStandardMaterial({ color: 0x4f9446, roughness: 0.76, metalness: 0.0 })),
    leafC: reg(new THREE.MeshStandardMaterial({ color: 0x2f6331, roughness: 0.82, metalness: 0.0 })),
    debris: reg(new THREE.MeshStandardMaterial({ color: 0x714f26, roughness: 0.92, metalness: 0.0 })),
    beaconOn: reg(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      }),
    ),
    gravel: reg(new THREE.MeshStandardMaterial({ color: 0x8b8f94, roughness: 0.94, metalness: 0.02 })),
    contactShadow: reg(
      new THREE.MeshBasicMaterial({
        map: tex.contactShadow,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    ),
    dispose: () => {
      mats.forEach((m) => m.dispose());
    },
  };
}

/** Composite urban building (6-12 parts, bottom-center pivoted at y = 0). */
export function createBuildingMesh(variant: number, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const palettes = [0xd6cbb8, 0xc7d2de, 0xcfc4bd, 0xbec9d4];
  const accentPalettes = [0x334e68, 0x7c2d12, 0x1e3a5f, 0x365314];

  const height = [2.25, 3.1, 1.85, 2.65][variant % 4];
  const w = TILE_SIZE * 0.8;
  const d = TILE_SIZE * 0.8;

  const facadeMat = new THREE.MeshStandardMaterial({
    color: palettes[variant % palettes.length],
    roughness: 0.78,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentPalettes[variant % accentPalettes.length],
    roughness: 0.52,
    metalness: 0.16,
  });

  // Base concrete plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, d + 0.08), mats.concreteDark);
  plinth.position.y = 0.11;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main tower volume
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), facadeMat);
  body.position.y = 0.22 + height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Ground-floor awning / storefront canopy
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.09, d + 0.14), trimMat);
  awning.position.y = 0.68;
  awning.castShadow = true;
  g.add(awning);

  // Window bands (alternate warm/cool glass for alive rainy city)
  const floors = Math.max(2, Math.floor(height / 0.7));
  for (let f = 0; f < floors; f++) {
    const wy = 0.98 + f * 0.58;
    if (wy > 0.2 + height - 0.25) break;
    for (let i = -1; i <= 1; i++) {
      const lit = (variant + f + i + 5) % 3 === 0;
      const winMat = lit ? mats.windowWarm : mats.windowDay;
      // Front/Back windows
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, d + 0.03), winMat);
      wf.position.set(i * 0.44, wy, 0);
      g.add(wf);
      // Left/Right windows
      const ws = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.28, 0.32), winMat);
      ws.position.set(0, wy, i * 0.44);
      g.add(ws);
    }
  }

  // Roof parapet lip
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.14, d + 0.1), mats.concreteMid);
  roof.position.y = 0.22 + height + 0.07;
  roof.castShadow = true;
  g.add(roof);

  // Rooftop mechanical AC unit + stainless water tank (Thai urban architecture!)
  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.36), mats.concreteLight);
  ac.position.set(-0.28, 0.22 + height + 0.26, -0.2);
  ac.castShadow = true;
  g.add(ac);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 12), mats.steel);
  tank.position.set(0.32, 0.22 + height + 0.35, 0.24);
  tank.castShadow = true;
  g.add(tank);

  const tankCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 12), mats.steelDark);
  tankCap.position.set(0.32, 0.22 + height + 0.62, 0.24);
  g.add(tankCap);

  return g;
}

/** Composite urban tree (4 parts, grounded bottom-center). */
export function createTreeMesh(mats: SharedMaterials, seed: number): THREE.Group {
  const g = new THREE.Group();
  const s = 0.85 + ((seed * 37) % 30) / 100;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.56, 7), mats.bark);
  trunk.position.y = 0.28;
  trunk.castShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), mats.leafA);
  c1.position.set(0, 0.72, 0);
  c1.scale.set(1.05, 0.86, 1.0);
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), mats.leafB);
  c2.position.set(0.18, 0.86, 0.12);
  c2.castShadow = true;
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mats.leafC);
  c3.position.set(-0.16, 0.62, -0.14);
  g.add(c3);

  g.scale.setScalar(s);
  return g;
}

/** Curved steel street lamp with glowing head (4 parts). */
export function createStreetLampMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.18, 8), mats.steelDark);
  base.position.y = 0.09;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 1.38, 8), mats.steel);
  pole.position.y = 0.84;
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.04), mats.steel);
  arm.position.set(0.14, 1.52, 0);
  g.add(arm);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.1), mats.headlight);
  lamp.position.set(0.28, 1.49, 0);
  g.add(lamp);

  return g;
}

/** Storm Drain Grate embedded on road surface (7 parts). */
export function createDrainGrateMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  // Recessed dark sump interior
  const sump = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.04, 1.12),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.95, metalness: 0.1 }),
  );
  sump.position.y = 0.015;
  g.add(sump);

  // Outer concrete frame (4 sides)
  const frameGeoH = new THREE.BoxGeometry(1.26, 0.06, 0.1);
  const frameGeoV = new THREE.BoxGeometry(0.1, 0.06, 1.1);
  const f1 = new THREE.Mesh(frameGeoH, mats.concreteMid);
  f1.position.set(0, 0.03, 0.58);
  const f2 = new THREE.Mesh(frameGeoH, mats.concreteMid);
  f2.position.set(0, 0.03, -0.58);
  const f3 = new THREE.Mesh(frameGeoV, mats.concreteMid);
  f3.position.set(0.58, 0.03, 0);
  const f4 = new THREE.Mesh(frameGeoV, mats.concreteMid);
  f4.position.set(-0.58, 0.03, 0);
  g.add(f1, f2, f3, f4);

  // Steel grate crossbars
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.035, 0.055), mats.steel);
    bar.position.set(0, 0.04, i * 0.2);
    bar.castShadow = true;
    g.add(bar);
  }
  // Center spine
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.038, 1.06), mats.steelDark);
  spine.position.y = 0.042;
  g.add(spine);

  // Subtle cyan intake flow ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.42, 18),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.062;
  ring.name = 'flowRing';
  g.add(ring);

  return g;
}

/** Municipal Water Pump Station with animated impeller and status beacon (10 parts). */
export function createPumpStationMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Concrete pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 1.52), mats.concreteDark);
  pad.position.y = 0.07;
  pad.castShadow = true;
  pad.receiveShadow = true;
  g.add(pad);

  // Safety yellow perimeter curb
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.05, 1.58), mats.caution);
  trim.position.y = 0.03;
  g.add(trim);

  // Cylindrical motor housing
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.85, 14), mats.pumpYellow);
  motor.rotation.z = Math.PI / 2;
  motor.position.set(-0.08, 0.48, -0.1);
  motor.castShadow = true;
  g.add(motor);

  // Cooling fins collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 14), mats.steelDark);
  collar.rotation.z = Math.PI / 2;
  collar.position.set(0.18, 0.48, -0.1);
  g.add(collar);

  // Spinning brass impeller inside open housing ring
  const rotor = new THREE.Group();
  rotor.name = 'impeller';
  rotor.position.set(0.39, 0.48, -0.1);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10), mats.brass);
  hub.rotation.z = Math.PI / 2;
  rotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.09), mats.brass);
    blade.rotation.x = (i * Math.PI) / 4;
    rotor.add(blade);
  }
  g.add(rotor);

  // Intake vertical pipe going underground
  const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.65, 12), mats.steel);
  intake.position.set(-0.42, 0.34, 0.25);
  intake.castShadow = true;
  g.add(intake);

  // Horizontal discharge pipe toward canal side
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), mats.steel);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0.28, 0.72, 0.26);
  pipe.castShadow = true;
  g.add(pipe);

  // Control cabinet box
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 0.28), mats.concreteLight);
  box.position.set(-0.46, 0.42, -0.44);
  box.castShadow = true;
  g.add(box);

  // Beacon post & amber dome
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), mats.steelDark);
  post.position.set(-0.46, 0.85, -0.44);
  g.add(post);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), mats.beaconOn);
  beacon.position.set(-0.46, 1.04, -0.44);
  beacon.name = 'beacon';
  g.add(beacon);

  return g;
}

/** Retention Basin / แก้มลิง (stepped concrete basin + rising inner water plane). */
export function createRetentionBasinMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Gravel rim frame (4 sides)
  const rimW = new THREE.BoxGeometry(1.88, 0.18, 0.22);
  const rimD = new THREE.BoxGeometry(0.22, 0.18, 1.44);
  const r1 = new THREE.Mesh(rimW, mats.concreteMid);
  r1.position.set(0, 0.09, 0.83);
  const r2 = new THREE.Mesh(rimW, mats.concreteMid);
  r2.position.set(0, 0.09, -0.83);
  const r3 = new THREE.Mesh(rimD, mats.concreteMid);
  r3.position.set(0.83, 0.09, 0);
  const r4 = new THREE.Mesh(rimD, mats.concreteMid);
  r4.position.set(-0.83, 0.09, 0);
  r1.castShadow = r2.castShadow = r3.castShadow = r4.castShadow = true;
  r1.receiveShadow = r2.receiveShadow = r3.receiveShadow = r4.receiveShadow = true;
  g.add(r1, r2, r3, r4);

  // Dark pebble basin floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.5), mats.gravel);
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  g.add(floor);

  // Corner safety bollards (4 accents)
  const bollardGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8);
  const corners = [
    [-0.84, -0.84],
    [0.84, -0.84],
    [-0.84, 0.84],
    [0.84, 0.84],
  ];
  for (const [cx, cz] of corners) {
    const b = new THREE.Mesh(bollardGeo, mats.safetyOrange);
    b.position.set(cx, 0.28, cz);
    g.add(b);
  }

  // Rising inner water volume
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.78,
    clearcoat: 0.9,
  });
  const pool = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.36, 1.46), waterMat);
  pool.position.y = 0.05;
  pool.scale.y = 0.05;
  pool.name = 'basinWater';
  g.add(pool);

  return g;
}

/** Stacked Sandbag & Engineering Caution Barrier (8 parts). */
export function createFloodBarrierMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const bagGeo = new THREE.BoxGeometry(0.56, 0.18, 0.3);

  // Lower row of 3 sandbags
  for (let i = -1; i <= 1; i++) {
    const bag = new THREE.Mesh(bagGeo, mats.sandbag);
    bag.position.set(i * 0.56, 0.09, 0);
    bag.rotation.y = (i * 0.07);
    bag.castShadow = true;
    bag.receiveShadow = true;
    g.add(bag);
  }
  // Upper staggered row of 2 sandbags
  for (const xOff of [-0.28, 0.28]) {
    const bag = new THREE.Mesh(bagGeo, mats.sandbag);
    bag.position.set(xOff, 0.26, 0);
    bag.castShadow = true;
    g.add(bag);
  }

  // Engineering caution crossbar
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.18, 0.06), mats.caution);
  board.position.set(0, 0.54, 0);
  board.castShadow = true;
  g.add(board);

  // 2 side stanchions
  for (const sx of [-0.74, 0.74]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.68, 8), mats.safetyOrange);
    post.position.set(sx, 0.34, 0);
    g.add(post);
  }

  return g;
}

/** Leaf & trash debris cluster signaling a clogged drain (click X to clear!). */
export function createDebrisClusterMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const offsets: Array<[number, number, number]> = [
    [-0.2, 0.08, 0.1],
    [0.24, 0.09, -0.14],
    [0.02, 0.1, 0.24],
    [-0.14, 0.08, -0.22],
    [0.12, 0.12, 0.04],
  ];
  offsets.forEach(([x, y, z], i) => {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.11 + (i % 2) * 0.04, 0),
      i === 4 ? mats.safetyOrange : mats.debris,
    );
    m.scale.set(1.2, 0.65, 1.0);
    m.position.set(x, y, z);
    m.rotation.set(i, i * 1.4, 0);
    g.add(m);
  });
  // Warning marker ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 20),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  g.add(ring);
  return g;
}

/** Outfall culvert headwall with trash rack discharging into canal. */
export function createOutfallMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Heavy concrete headwall slab
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.82, 1.75), mats.concreteDark);
  wall.position.y = 0.22;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Dark culvert arch mouth facing +X (east canal)
  const mouth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14),
    new THREE.MeshStandardMaterial({ color: 0x09131c, roughness: 0.9 }),
  );
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0.84, 0.14, 0);
  g.add(mouth);

  // Metal trash rack bars across mouth
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.04), mats.steel);
    bar.position.set(0.96, 0.16, i * 0.13);
    g.add(bar);
  }

  // Cyan discharge glow apron
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.06, 0.92),
    mats.pipeActive,
  );
  apron.position.set(1.06, -0.1, 0);
  apron.name = 'outfallFlow';
  g.add(apron);

  // Safety rail on top
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.65), mats.pumpYellow);
  rail.position.set(0.76, 0.86, 0);
  g.add(rail);
  for (const rz of [-0.72, 0, 0.72]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), mats.steelDark);
    post.position.set(0.76, 0.72, rz);
    g.add(post);
  }

  return g;
}

/** Composite 3D Vehicle (Sedan / Pickup / City Bus) oriented facing +X at y = 0. */
export function createVehicleMesh(
  kind: VehicleState['kind'],
  colorHex: number,
  mats: SharedMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.45,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  });

  const isBus = kind === 'bus';
  const isPickup = kind === 'pickup';
  const length = isBus ? 1.56 : isPickup ? 1.12 : 1.02;
  const width = isBus ? 0.58 : 0.48;
  const bodyH = isBus ? 0.58 : 0.24;

  // Main chassis body
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(length, bodyH, width), bodyMat);
  chassis.position.y = isBus ? 0.42 : 0.22;
  chassis.castShadow = true;
  g.add(chassis);

  // Cabin / greenhouse
  if (isBus) {
    const windows = new THREE.Mesh(new THREE.BoxGeometry(length - 0.12, 0.24, width + 0.02), mats.glassDark);
    windows.position.set(0.02, 0.52, 0);
    g.add(windows);
    const roofAc = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 0.36), mats.concreteLight);
    roofAc.position.set(-0.08, 0.75, 0);
    g.add(roofAc);
  } else {
    const cabLen = isPickup ? 0.46 : 0.58;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(cabLen, 0.2, width - 0.06), bodyMat);
    cab.position.set(isPickup ? 0.1 : -0.04, 0.42, 0);
    cab.castShadow = true;
    g.add(cab);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(cabLen + 0.03, 0.13, width - 0.04), mats.glassDark);
    glass.position.set(isPickup ? 0.1 : -0.04, 0.43, 0);
    g.add(glass);

    if (isPickup) {
      // Cargo bed liner
      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, width - 0.1), mats.steelDark);
      bed.position.set(-0.3, 0.33, 0);
      g.add(bed);
    }
  }

  // 4 Wheels with hubcaps
  const wGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12);
  wGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.09, 8);
  rimGeo.rotateX(Math.PI / 2);
  const wx = isBus ? 0.48 : 0.32;
  const wz = width / 2 + 0.01;
  for (const x of [-wx, wx]) {
    for (const z of [-wz, wz]) {
      const wheel = new THREE.Mesh(wGeo, mats.tire);
      wheel.position.set(x, 0.11, z);
      g.add(wheel);
      const rim = new THREE.Mesh(rimGeo, mats.steel);
      rim.position.set(x, 0.11, z);
      g.add(rim);
    }
  }

  // Headlights (+X front)
  for (const hz of [-width * 0.32, width * 0.32]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.1), mats.headlight);
    hl.position.set(length / 2 + 0.01, isBus ? 0.28 : 0.23, hz);
    g.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.1), mats.taillight);
    tl.position.set(-length / 2 - 0.01, isBus ? 0.28 : 0.23, hz);
    tl.name = 'taillight';
    g.add(tl);
  }

  // Contact shadow disc
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(length * 1.15, width * 1.45), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  g.add(shadow);

  return g;
}

/** Concrete bridge deck & outer guardrails spanning canal tiles wherever roads cross. */
export function createBridgeDeckMesh(
  mats: SharedMaterials,
  orient: 'ew' | 'ns',
  roadTex?: THREE.Texture,
  railNeg = true,
  railPos = true,
): THREE.Group {
  const g = new THREE.Group();
  const topMat = roadTex
    ? new THREE.MeshStandardMaterial({ map: roadTex, color: 0xffffff, roughness: 0.72, metalness: 0.04 })
    : mats.concreteDark;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE + 0.04, 0.14, TILE_SIZE + 0.04), mats.concreteDark);
  deck.position.y = 0.04;
  deck.receiveShadow = true;
  g.add(deck);

  const surface = new THREE.Mesh(new THREE.PlaneGeometry(TILE_SIZE + 0.02, TILE_SIZE + 0.02), topMat);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.115;
  surface.receiveShadow = true;
  g.add(surface);

  const railGeo = new THREE.BoxGeometry(TILE_SIZE + 0.02, 0.18, 0.09);
  if (railPos) {
    const rPos = new THREE.Mesh(railGeo, mats.concreteLight);
    rPos.position.set(0, 0.2, TILE_SIZE / 2 - 0.05);
    g.add(rPos);
  }
  if (railNeg) {
    const rNeg = new THREE.Mesh(railGeo, mats.concreteLight);
    rNeg.position.set(0, 0.2, -TILE_SIZE / 2 + 0.05);
    g.add(rNeg);
  }

  if (orient === 'ns') {
    g.rotation.y = Math.PI / 2;
  }
  return g;
}
