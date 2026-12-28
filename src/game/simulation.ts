import { getStageById } from './stages';
import {
  FLOOD_CRITICAL_DEPTH,
  FLOOD_WARNING_DEPTH,
  GameState,
  PIPE_CAPACITY,
  RETENTION_CAPACITY,
  TileCell,
  TOOL_MAP,
  ToolId,
  VehicleState,
} from './types';

const NEIGHBORS: ReadonlyArray<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const VEHICLE_COLORS = [0x2563eb, 0xdc2626, 0xeab308, 0xf8fafc, 0x059669, 0x475569, 0xea580c];

export function createGameState(stageId: number): GameState {
  const stage = getStageById(stageId);
  const grid = stage.buildGrid();

  return {
    stageId: stage.id,
    stageName: stage.name,
    size: stage.size,
    phase: 'title',
    grid,
    vehicles: [],
    nextVehicleId: 1,
    spawnTimer: 1.4,
    budget: stage.startingBudget,
    score: 0,
    integrity: stage.startingIntegrity,
    maxIntegrity: stage.startingIntegrity,
    elapsedTime: 0,
    waveIndex: -1,
    waveTimer: stage.prepDuration,
    currentRainRate: 0.008, // light ambient drizzle during prep
    currentRainIntensity: 0.14,
    currentWaveName: 'เตรียมระบบระบายน้ำ',
    totalWaterDrained: 0,
    carsPassed: 0,
    carsStalled: 0,
    debrisCleared: 0,
    structuresBuilt: 0,
    peakRoadWater: 0,
    clogTimer: 9.5,
    scoreAccum: 0,
    pendingEvents: [],
  };
}

export function isInBounds(state: GameState, x: number, z: number): boolean {
  return x >= 0 && z >= 0 && x < state.size && z < state.size;
}

export function canPlaceTool(
  state: GameState,
  x: number,
  z: number,
  tool: ToolId,
): { valid: boolean; reason: string } {
  if (!isInBounds(state, x, z)) {
    return { valid: false, reason: 'อยู่นอกพื้นที่ก่อสร้าง' };
  }
  const cell = state.grid[z][x];
  const spec = TOOL_MAP[tool];

  if (tool === 'clear') {
    if (cell.clogged) return { valid: true, reason: 'เก็บเศษขยะอุดตัน (+50 คะแนน)' };
    if (cell.structure !== 'none') return { valid: true, reason: 'รื้อถอนสิ่งก่อสร้าง (คืนงบ 50%)' };
    if (cell.hasPipe && cell.type !== 'outfall') return { valid: true, reason: 'รื้อถอนท่อใต้ดิน (คืนงบ 50%)' };
    return { valid: false, reason: 'ไม่มีสิ่งให้รื้อหรือเศษขยะ' };
  }

  if (cell.type === 'building' || cell.type === 'canal' || cell.type === 'outfall') {
    return { valid: false, reason: 'ไม่สามารถก่อสร้างบนพื้นที่นี้ได้' };
  }

  if (state.budget < spec.cost) {
    return { valid: false, reason: `งบไม่พอ (ต้องการ ${spec.cost})` };
  }

  switch (tool) {
    case 'drain':
      if (cell.type !== 'road') return { valid: false, reason: 'วางได้เฉพาะบนถนน' };
      if (cell.structure === 'drain') return { valid: false, reason: 'มีตะแกรงรับน้ำอยู่แล้ว' };
      if (cell.structure !== 'none' && cell.structure !== 'permeable') {
        return { valid: false, reason: 'มีโครงสร้างอื่นอยู่แล้ว' };
      }
      return { valid: true, reason: 'ติดตั้งตะแกรงรับน้ำ (+ท่อเชื่อมต่อ)' };

    case 'pipe':
      if (cell.hasPipe) return { valid: false, reason: 'มีท่อใต้ดินอยู่แล้ว' };
      return { valid: true, reason: 'วางท่อระบายน้ำใต้ดิน' };

    case 'pump':
      if (cell.structure === 'pump') return { valid: false, reason: 'มีสถานีสูบน้ำอยู่แล้ว' };
      if (cell.structure !== 'none') return { valid: false, reason: 'ช่องนี้มีโครงสร้างอยู่แล้ว' };
      return { valid: true, reason: 'ติดตั้งสถานีสูบน้ำแรงดันสูง' };

    case 'retention':
      if (cell.type !== 'park') return { valid: false, reason: 'สร้างได้เฉพาะพื้นที่สวน/ที่ว่าง' };
      if (cell.structure !== 'none') return { valid: false, reason: 'ช่องนี้มีโครงสร้างอยู่แล้ว' };
      return { valid: true, reason: 'ขุดบ่อหน่วงน้ำ (แก้มลิง)' };

    case 'permeable':
      if (cell.type !== 'road') return { valid: false, reason: 'อัปเกรดได้เฉพาะพื้นถนน' };
      if (cell.structure === 'permeable') return { valid: false, reason: 'เป็นถนนซึมน้ำแล้ว' };
      if (cell.structure !== 'none') return { valid: false, reason: 'มีโครงสร้างอื่นอยู่แล้ว' };
      return { valid: true, reason: 'ปรับปรุงเป็นผิวทางซึมน้ำ' };

    case 'barrier':
      if (cell.structure !== 'none') return { valid: false, reason: 'ช่องนี้มีโครงสร้างอยู่แล้ว' };
      return { valid: true, reason: 'วางกระสอบทราย/คันกั้นน้ำ' };
  }
}

export function applyTool(
  state: GameState,
  x: number,
  z: number,
  tool: ToolId,
): { ok: boolean; reason: string; cost: number; refund: number; bonusScore: number } {
  const check = canPlaceTool(state, x, z, tool);
  if (!check.valid) {
    return { ok: false, reason: check.reason, cost: 0, refund: 0, bonusScore: 0 };
  }

  const cell = state.grid[z][x];

  if (tool === 'clear') {
    if (cell.clogged) {
      cell.clogged = false;
      state.score += 50;
      state.debrisCleared += 1;
      state.pendingEvents.push({ type: 'clear_debris', x, z, amount: 50 });
      return { ok: true, reason: 'เก็บเศษขยะแล้ว (+50)', cost: 0, refund: 0, bonusScore: 50 };
    }
    let refund = 0;
    if (cell.structure !== 'none') {
      refund = Math.round(TOOL_MAP[cell.structure].cost * 0.5);
      cell.structure = 'none';
      cell.basinWater = 0;
    } else if (cell.hasPipe && cell.type !== 'outfall') {
      refund = Math.round(TOOL_MAP.pipe.cost * 0.5);
      cell.hasPipe = false;
      cell.pipeWater = 0;
    }
    state.budget += refund;
    state.pendingEvents.push({ type: 'demolish', x, z, amount: refund });
    return { ok: true, reason: `รื้อถอนแล้ว คืนงบ ${refund}`, cost: 0, refund, bonusScore: 0 };
  }

  const cost = TOOL_MAP[tool].cost;
  state.budget -= cost;
  state.structuresBuilt += 1;

  if (tool === 'pipe') {
    cell.hasPipe = true;
  } else if (tool === 'drain') {
    cell.structure = 'drain';
    cell.hasPipe = true; // Drains automatically provide underground sump pipe box
    cell.clogged = false;
  } else {
    cell.structure = tool;
    cell.clogged = false;
    if (tool === 'pump') {
      cell.hasPipe = true;
    }
  }

  // Reward smart engineering placement immediately with a small score bump
  const placementBonus = tool === 'pump' ? 35 : tool === 'retention' ? 30 : 15;
  state.score += placementBonus;
  state.pendingEvents.push({ type: 'build', x, z, label: tool });

  return { ok: true, reason: check.reason, cost, refund: 0, bonusScore: placementBonus };
}

export function triggerNextWaveNow(state: GameState): boolean {
  if (state.phase !== 'playing') return false;
  const stage = getStageById(state.stageId);
  if (state.waveIndex === -1) {
    state.waveIndex = 0;
    const w = stage.waves[0];
    state.waveTimer = w.duration;
    state.currentWaveName = w.name;
    // Early-start bonus rewards decisive engineering preparation
    state.score += 100;
    state.budget += 80;
    state.pendingEvents.push({ type: 'wave_start', label: w.name });
    return true;
  }
  return false;
}

function isAdjacentToCanalOrOutfall(grid: TileCell[][], size: number, x: number, z: number): boolean {
  for (const [dx, dz] of NEIGHBORS) {
    const nx = x + dx;
    const nz = z + dz;
    if (nx >= 0 && nz >= 0 && nx < size && nz < size) {
      const t = grid[nz][nx].type;
      if (t === 'canal' || t === 'outfall') return true;
    }
  }
  return false;
}

function spawnVehicle(state: GameState, rng: () => number) {
  const stage = getStageById(state.stageId);
  if (stage.lanes.length === 0) return;

  const lane = stage.lanes[Math.floor(rng() * stage.lanes.length)];
  const startPos = lane.direction === 1 ? -0.4 : state.size - 0.6;

  // Prevent overlapping spawn on same lane
  const tooClose = state.vehicles.some(
    (v) => v.laneId === lane.id && Math.abs(v.pos - startPos) < 1.85,
  );
  if (tooClose) return;

  const r = rng();
  const kind: VehicleState['kind'] = r > 0.8 ? 'bus' : r > 0.45 ? 'pickup' : 'sedan';
  const baseSpeed = kind === 'bus' ? 1.55 : kind === 'pickup' ? 1.95 : 2.15;
  const colorHex =
    kind === 'bus'
      ? 0xf59e0b
      : VEHICLE_COLORS[Math.floor(rng() * VEHICLE_COLORS.length)];

  state.vehicles.push({
    id: state.nextVehicleId++,
    kind,
    colorHex,
    laneId: lane.id,
    axis: lane.axis,
    direction: lane.direction,
    pos: startPos,
    coord: lane.coord,
    laneOffset: lane.laneOffset,
    speed: baseSpeed,
    baseSpeed,
    stuckTime: 0,
    flooded: false,
    scored: false,
  });
}

export function stepSimulation(
  state: GameState,
  rawDt: number,
  rng: () => number = Math.random,
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return;

  const stage = getStageById(state.stageId);
  const { grid, size } = state;

  // Even on the title screen, keep ambient vehicles and gentle water shimmer moving!
  if (state.phase === 'title') {
    stepVehicles(state, dt, true, rng);
    return;
  }

  if (state.phase !== 'playing') return;

  state.elapsedTime += dt;

  // 1. Storm wave timeline
  state.waveTimer -= dt;
  if (state.waveTimer <= 0) {
    const nextIdx = state.waveIndex + 1;
    if (nextIdx >= stage.waves.length) {
      // Survived all storm waves!
      state.score += Math.round(state.integrity * 8 + state.budget * 0.6);
      state.phase = 'victory';
      state.pendingEvents.push({ type: 'victory' });
      return;
    }
    state.waveIndex = nextIdx;
    const wave = stage.waves[nextIdx];
    state.waveTimer = wave.duration;
    state.currentWaveName = wave.name;
    state.pendingEvents.push({ type: 'wave_start', label: wave.name });
  }

  // Smoothly interpolate rain rate toward active wave target
  const targetRain =
    state.waveIndex >= 0 ? stage.waves[state.waveIndex].rainRate : 0.006;
  const targetIntensity =
    state.waveIndex >= 0 ? stage.waves[state.waveIndex].intensity : 0.14;
  const rainLerp = 1 - Math.exp(-1.4 * dt);
  state.currentRainRate += (targetRain - state.currentRainRate) * rainLerp;
  state.currentRainIntensity += (targetIntensity - state.currentRainIntensity) * rainLerp;

  // Reset per-tick flow display values
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      grid[z][x].activeFlow = 0;
    }
  }

  // 2. Rainfall addition & natural evaporation / green infiltration
  let stepDrained = 0;
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const c = grid[z][x];
      if (c.type === 'canal') {
        c.waterDepth = 0.42;
        continue;
      }
      if (c.type === 'outfall') {
        // Outfall continuously discharges both surface water and pipe water to the canal
        const discharge = Math.min(c.pipeWater, 0.95 * dt);
        c.pipeWater -= discharge;
        stepDrained += discharge;
        c.activeFlow = discharge / dt;
        c.waterDepth = 0.06;
        continue;
      }
      if (c.type === 'building') {
        // Building roofs shed rain onto surrounding sidewalk/road!
        const shed = state.currentRainRate * 0.52 * dt;
        let placed = false;
        for (const [dx, dz] of NEIGHBORS) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx >= 0 && nz >= 0 && nx < size && nz < size) {
            const nc = grid[nz][nx];
            if (nc.type !== 'building' && nc.type !== 'canal') {
              nc.waterDepth += shed * 0.25;
              placed = true;
            }
          }
        }
        if (!placed) c.waterDepth = 0;
        continue;
      }

      // Direct rainfall
      const rainGain = state.currentRainRate * dt;
      c.waterDepth += rainGain;

      // Ground absorption on parks (soil) and permeable roads
      if (c.type === 'park' && c.structure !== 'retention') {
        const absorb = Math.min(c.waterDepth, 0.032 * dt);
        c.waterDepth -= absorb;
        stepDrained += absorb;
      } else if (c.structure === 'permeable' && !c.clogged) {
        const absorb = Math.min(c.waterDepth, 0.115 * dt);
        c.waterDepth -= absorb;
        stepDrained += absorb;
        c.activeFlow = Math.max(c.activeFlow, absorb / dt);
      } else if (c.type === 'road') {
        // Small curb gutter evaporation/infiltration
        c.waterDepth = Math.max(0, c.waterDepth - 0.005 * dt);
      }
    }
  }

  // 3. Surface shallow-water gravity flow (head = elevation + waterDepth)
  const flux: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const c = grid[z][x];
      if (c.type === 'building' || c.type === 'canal' || c.waterDepth < 0.002) continue;
      if (c.structure === 'barrier') continue; // Sandbag barrier resists lateral overflow

      const myHead = c.elevation + c.waterDepth;
      for (const [dx, dz] of NEIGHBORS) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        const nb = grid[nz][nx];
        if (nb.type === 'building' || nb.structure === 'barrier') continue;

        const nbHead = nb.type === 'canal' ? -0.24 : nb.elevation + nb.waterDepth;
        const diff = myHead - nbHead;
        if (diff > 0.006) {
          const speedFactor = nb.type === 'canal' ? 2.8 : 1.75;
          const move = Math.min(c.waterDepth * 0.24, diff * speedFactor * dt);
          flux[z][x] -= move;
          if (nb.type === 'canal' || nb.type === 'outfall') {
            stepDrained += move;
            c.activeFlow = Math.max(c.activeFlow, move / dt);
          } else {
            flux[nz][nx] += move;
          }
        }
      }
    }
  }

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const c = grid[z][x];
      c.waterDepth = Math.max(0, Math.min(1.25, c.waterDepth + flux[z][x]));
    }
  }

  // 4. Engineering drainage intake: Drains, Retention Basins, and Pump Stations
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const c = grid[z][x];

      // Drain grate captures surface water into underground pipe
      if (c.structure === 'drain' && !c.clogged) {
        const space = Math.max(0, PIPE_CAPACITY - c.pipeWater);
        const intake = Math.min(c.waterDepth, space, 0.34 * dt);
        c.waterDepth -= intake;
        c.pipeWater += intake;
        c.activeFlow = Math.max(c.activeFlow, intake / dt);
        // Baseline deep seepage / municipal line bleed so drains remain effective
        const bleed = Math.min(c.pipeWater, 0.095 * dt);
        c.pipeWater -= bleed;
        stepDrained += bleed;
        // Bonus direct relief when placed directly adjacent to canal/outfall
        if (isAdjacentToCanalOrOutfall(grid, size, x, z)) {
          const direct = Math.min(c.pipeWater, 0.44 * dt);
          c.pipeWater -= direct;
          stepDrained += direct;
        }
      }

      // Retention basin (แก้มลิง) pulls excess water from itself and nearby tiles
      if (c.structure === 'retention') {
        const space = Math.max(0, RETENTION_CAPACITY - c.basinWater);
        if (space > 0.001) {
          const localIn = Math.min(c.waterDepth, space, 0.45 * dt);
          c.waterDepth -= localIn;
          c.basinWater += localIn;
          c.activeFlow = Math.max(c.activeFlow, localIn / dt);

          for (const [dx, dz] of NEIGHBORS) {
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
            const nb = grid[nz][nx];
            if (nb.type === 'building' || nb.type === 'canal' || nb.structure === 'barrier') continue;
            if (nb.waterDepth > 0.04) {
              const pull = Math.min(
                nb.waterDepth - 0.04,
                RETENTION_CAPACITY - c.basinWater,
                0.28 * dt,
              );
              nb.waterDepth -= pull;
              c.basinWater += pull;
              c.activeFlow = Math.max(c.activeFlow, pull / dt);
            }
          }
        }
        // Slow seepage + release into connected underground pipe if available
        if (c.hasPipe && c.pipeWater < PIPE_CAPACITY && c.basinWater > 0) {
          const release = Math.min(c.basinWater, PIPE_CAPACITY - c.pipeWater, 0.22 * dt);
          c.basinWater -= release;
          c.pipeWater += release;
        } else if (c.basinWater > 0) {
          const seep = Math.min(c.basinWater, 0.065 * dt);
          c.basinWater -= seep;
          stepDrained += seep;
        }
      }

      // Water pump actively draws from surface + nearby flooded tiles + pipe and discharges!
      if (c.structure === 'pump') {
        let pumped = 0;
        const cap = 0.72 * dt;

        // Pull from local standing water first
        const localTake = Math.min(c.waterDepth, cap - pumped);
        c.waterDepth -= localTake;
        pumped += localTake;

        // Pull from local pipe water
        const pipeTake = Math.min(c.pipeWater, cap - pumped);
        c.pipeWater -= pipeTake;
        pumped += pipeTake;

        // Suction from radius-1 neighbors (including diagonals for wide station coverage)
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx === 0 && dz === 0) || pumped >= cap) continue;
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
            const nb = grid[nz][nx];
            if (nb.type === 'building' || nb.type === 'canal') continue;
            if (nb.waterDepth > 0.025) {
              const take = Math.min(nb.waterDepth, (cap - pumped) * 0.65);
              nb.waterDepth -= take;
              pumped += take;
            }
            if (nb.hasPipe && nb.pipeWater > 0.02 && pumped < cap) {
              const ptake = Math.min(nb.pipeWater, (cap - pumped) * 0.75);
              nb.pipeWater -= ptake;
              pumped += ptake;
            }
          }
        }
        stepDrained += pumped;
        c.activeFlow = Math.max(c.activeFlow, pumped / dt);
      }
    }
  }

  // 5. Underground pipe network equalization & discharge to outfalls/canals
  const pipeFlux: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const c = grid[z][x];
      if (!c.hasPipe || c.pipeWater < 0.002) continue;

      for (const [dx, dz] of NEIGHBORS) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        const nb = grid[nz][nx];

        if (nb.type === 'canal') {
          const out = Math.min(c.pipeWater * 0.55, 0.72 * dt);
          pipeFlux[z][x] -= out;
          stepDrained += out;
          c.activeFlow = Math.max(c.activeFlow, out / dt);
        } else if (nb.type === 'outfall') {
          const out = Math.min(c.pipeWater * 0.65, 0.9 * dt);
          pipeFlux[z][x] -= out;
          pipeFlux[nz][nx] += out;
          c.activeFlow = Math.max(c.activeFlow, out / dt);
        } else if (nb.hasPipe && c.pipeWater > nb.pipeWater + 0.01) {
          const diff = c.pipeWater - nb.pipeWater;
          const move = Math.min(c.pipeWater * 0.25, diff * 1.65 * dt);
          pipeFlux[z][x] -= move;
          pipeFlux[nz][nx] += move;
          c.activeFlow = Math.max(c.activeFlow, move / dt);
        }
      }
    }
  }

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const c = grid[z][x];
      if (!c.hasPipe && c.type !== 'outfall') continue;
      c.pipeWater = Math.max(0, Math.min(PIPE_CAPACITY, c.pipeWater + pipeFlux[z][x]));
    }
  }

  state.totalWaterDrained += stepDrained * 18; // scale to cubic meters for realistic Thai engineering display
  state.scoreAccum += stepDrained * 120;

  // 6. Occasional leaf/trash clog on drains during heavier rain
  if (state.currentRainIntensity >= 0.45) {
    state.clogTimer -= dt;
    if (state.clogTimer <= 0) {
      state.clogTimer = 9 + rng() * 6;
      const candidates: TileCell[] = [];
      for (let z = 0; z < size; z++) {
        for (let x = 0; x < size; x++) {
          const c = grid[z][x];
          if ((c.structure === 'drain' || c.structure === 'permeable') && !c.clogged) {
            candidates.push(c);
          }
        }
      }
      if (candidates.length > 0) {
        const chosen = candidates[Math.floor(rng() * candidates.length)];
        chosen.clogged = true;
        state.pendingEvents.push({ type: 'clog', x: chosen.x, z: chosen.z });
      }
    }
  }

  // 7. Traffic simulation & flood impact
  stepVehicles(state, dt, false, rng);

  // 8. Road flood metrics & district integrity damage
  const metrics = getDistrictMetrics(state);
  if (metrics.maxRoadWater > state.peakRoadWater) {
    state.peakRoadWater = metrics.maxRoadWater;
  }

  // Integrity drops smoothly when roads flood above critical threshold
  const floodRatio = metrics.totalRoadCount > 0 ? metrics.floodedRoadCount / metrics.totalRoadCount : 0;
  if (floodRatio > 0.25) {
    const damageRate = (floodRatio - 0.22) * 14.5;
    state.integrity = Math.max(0, state.integrity - damageRate * dt);
  } else if (floodRatio === 0 && state.waveIndex >= 0) {
    // Award bonus points for keeping all roads completely dry during storm!
    state.scoreAccum += 18 * dt;
  }

  // Flush integer score updates cleanly
  if (state.scoreAccum >= 1) {
    const add = Math.floor(state.scoreAccum);
    state.score += add;
    state.scoreAccum -= add;
  }

  if (state.integrity <= 0) {
    state.integrity = 0;
    state.phase = 'gameover';
    state.pendingEvents.push({ type: 'gameover' });
  }
}

function stepVehicles(
  state: GameState,
  dt: number,
  ambientOnly: boolean,
  rng: () => number,
) {
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = ambientOnly ? 2.6 : 2.1 + rng() * 1.4;
    if (state.vehicles.length < 7) {
      spawnVehicle(state, rng);
    }
  }

  const remaining: VehicleState[] = [];
  for (const v of state.vehicles) {
    const gx = Math.round(v.axis === 'x' ? v.pos : v.coord);
    const gz = Math.round(v.axis === 'z' ? v.pos : v.coord);
    const cell =
      gx >= 0 && gz >= 0 && gx < state.size && gz < state.size
        ? state.grid[gz][gx]
        : null;

    const onRoad = cell?.type === 'road';
    const water = onRoad && cell ? cell.waterDepth : 0;
    const isBlockedByBarrier = onRoad && cell?.structure === 'barrier';

    if (!ambientOnly && onRoad && (water >= FLOOD_CRITICAL_DEPTH || isBlockedByBarrier)) {
      v.flooded = true;
      v.speed = v.baseSpeed * 0.22;
      v.stuckTime += dt;
      if (v.stuckTime >= 2.2) {
        v.stuckTime = 0;
        state.carsStalled += 1;
        state.integrity = Math.max(0, state.integrity - 4.5);
        state.pendingEvents.push({
          type: 'car_stuck',
          x: Math.max(0, Math.min(state.size - 1, gx)),
          z: Math.max(0, Math.min(state.size - 1, gz)),
        });
      }
    } else if (!ambientOnly && water >= FLOOD_WARNING_DEPTH) {
      v.flooded = false;
      v.speed = v.baseSpeed * 0.58;
      v.stuckTime = Math.max(0, v.stuckTime - dt * 0.5);
    } else {
      v.flooded = false;
      v.speed = v.baseSpeed;
      v.stuckTime = Math.max(0, v.stuckTime - dt);
    }

    // Simple following distance check
    const aheadBlocked = state.vehicles.some((other) => {
      if (other.id === v.id || other.laneId !== v.laneId) return false;
      const dist = (other.pos - v.pos) * v.direction;
      return dist > 0 && dist < 1.35;
    });
    if (!aheadBlocked) {
      v.pos += v.direction * v.speed * dt;
    }

    const exited =
      (v.direction === 1 && v.pos > state.size + 0.6) ||
      (v.direction === -1 && v.pos < -1.6);

    if (exited) {
      if (!ambientOnly && !v.scored) {
        v.scored = true;
        state.carsPassed += 1;
        state.score += 35;
        state.budget += 20;
        state.pendingEvents.push({ type: 'car_safe', amount: 35 });
      }
    } else {
      remaining.push(v);
    }
  }
  state.vehicles = remaining;
}

export function getDistrictMetrics(state: GameState): {
  avgRoadWater: number;
  maxRoadWater: number;
  floodedRoadCount: number;
  totalRoadCount: number;
  cloggedCount: number;
} {
  let totalRoadCount = 0;
  let sumWater = 0;
  let maxRoadWater = 0;
  let floodedRoadCount = 0;
  let cloggedCount = 0;

  for (let z = 0; z < state.size; z++) {
    for (let x = 0; x < state.size; x++) {
      const c = state.grid[z][x];
      if (c.clogged) cloggedCount++;
      if (c.type === 'road') {
        totalRoadCount++;
        sumWater += c.waterDepth;
        if (c.waterDepth > maxRoadWater) maxRoadWater = c.waterDepth;
        if (c.waterDepth >= FLOOD_CRITICAL_DEPTH) floodedRoadCount++;
      }
    }
  }

  return {
    avgRoadWater: totalRoadCount > 0 ? sumWater / totalRoadCount : 0,
    maxRoadWater,
    floodedRoadCount,
    totalRoadCount,
    cloggedCount,
  };
}

export function getEngineeringRating(state: GameState): 'S' | 'A' | 'B' | 'C' {
  if (state.phase === 'gameover') return 'C';
  if (state.integrity >= 88 && state.carsStalled <= 1) return 'S';
  if (state.integrity >= 65) return 'A';
  if (state.integrity >= 35) return 'B';
  return 'C';
}
