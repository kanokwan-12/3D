export type TileType = 'road' | 'sidewalk' | 'building' | 'park' | 'canal' | 'outfall';

export type SurfaceStructure =
  | 'none'
  | 'drain'
  | 'pump'
  | 'retention'
  | 'permeable'
  | 'barrier';

export type ToolId =
  | 'drain'
  | 'pipe'
  | 'pump'
  | 'retention'
  | 'permeable'
  | 'barrier'
  | 'clear';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export interface ToolSpec {
  id: ToolId;
  key: string;
  name: string;
  shortName: string;
  cost: number;
  role: string;
  allowedTiles: string;
  accent: string;
}

export const TOOL_SPECS: ToolSpec[] = [
  {
    id: 'drain',
    key: '1',
    name: 'ตะแกรงรับน้ำ',
    shortName: 'ตะแกรงน้ำ',
    cost: 100,
    role: 'รับน้ำผิวถนนลงท่อใต้ดิน',
    allowedTiles: 'ถนน',
    accent: '#0ea5e9',
  },
  {
    id: 'pipe',
    key: '2',
    name: 'ท่อระบายน้ำใต้ดิน',
    shortName: 'ท่อใต้ดิน',
    cost: 60,
    role: 'เชื่อมตะแกรงสู่อุโมงค์/คลอง',
    allowedTiles: 'ถนน · ทางเท้า · สวน',
    accent: '#6366f1',
  },
  {
    id: 'pump',
    key: '3',
    name: 'สถานีสูบน้ำ',
    shortName: 'เครื่องสูบ',
    cost: 240,
    role: 'สูบน้ำแรงดันสูงลงคลองอัตโนมัติ',
    allowedTiles: 'ทางเท้า · สวน · ขอบถนน',
    accent: '#f59e0b',
  },
  {
    id: 'retention',
    key: '4',
    name: 'บ่อหน่วงน้ำ (แก้มลิง)',
    shortName: 'แก้มลิง',
    cost: 180,
    role: 'กักเก็บน้ำหลากชั่วคราว',
    allowedTiles: 'สวนสาธารณะ · พื้นที่ว่าง',
    accent: '#10b981',
  },
  {
    id: 'permeable',
    key: '5',
    name: 'ผิวทางซึมน้ำ',
    shortName: 'ถนนซึมน้ำ',
    cost: 120,
    role: 'อัปเกรดถนนให้ซึมน้ำลงดิน',
    allowedTiles: 'ถนน',
    accent: '#14b8a6',
  },
  {
    id: 'barrier',
    key: '6',
    name: 'กระสอบทราย / คันกั้น',
    shortName: 'คันกั้นน้ำ',
    cost: 50,
    role: 'กั้นและเบี่ยงทางน้ำท่วม',
    allowedTiles: 'ถนน · ทางเท้า · สวน',
    accent: '#f97316',
  },
  {
    id: 'clear',
    key: 'X',
    name: 'เก็บขยะ / รื้อถอน',
    shortName: 'ล้าง/รื้อ',
    cost: 0,
    role: 'เก็บเศษขยะอุดตัน (+50 คะแนน) หรือรื้อคืนงบ 50%',
    allowedTiles: 'ทุกช่องที่มีสิ่งก่อสร้าง/ขยะ',
    accent: '#ef4444',
  },
];

export const TOOL_MAP: Record<ToolId, ToolSpec> = TOOL_SPECS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ToolId, ToolSpec>,
);

export interface TileCell {
  x: number;
  z: number;
  type: TileType;
  /** Surface elevation in meters. Lower tiles collect runoff. */
  elevation: number;
  /** Standing water depth above the surface in meters. */
  waterDepth: number;
  /** Whether an underground storm pipe is installed under this cell. */
  hasPipe: boolean;
  /** Current water stored inside the underground pipe (0..PIPE_CAPACITY). */
  pipeWater: number;
  /** Surface engineering structure installed on this cell. */
  structure: SurfaceStructure;
  /** Whether debris/leaves are currently clogging a drain/permeable road. */
  clogged: boolean;
  /** Current active outflow indicator for 3D animations (m/s). */
  activeFlow: number;
  /** Optional building variant index for procedural 3D variety. */
  buildingVariant: number;
  /** Road orientation hint for lane markings. */
  roadDir: 'none' | 'ew' | 'ns' | 'cross';
  /** Outfall / canal adjacency visual direction. */
  outfallDir?: 'e' | 's' | 'w' | 'n';
  /** Retained water inside retention basin (0..RETENTION_CAPACITY). */
  basinWater: number;
}

export interface RainWave {
  name: string;
  duration: number;
  /** Rainfall rate in meters/second added to every non-canal cell. */
  rainRate: number;
  /** Normalized visual intensity 0..1. */
  intensity: number;
}

export interface RoadLane {
  id: string;
  axis: 'x' | 'z';
  direction: 1 | -1;
  /** Fixed coordinate along perpendicular axis (grid index 0..GRID_SIZE-1). */
  coord: number;
  /** Lateral lane offset in world meters inside the tile. */
  laneOffset: number;
}

export interface VehicleState {
  id: number;
  kind: 'sedan' | 'bus' | 'pickup';
  colorHex: number;
  laneId: string;
  axis: 'x' | 'z';
  direction: 1 | -1;
  /** Continuous grid coordinate along movement axis (-0.6 .. GRID_SIZE - 0.4). */
  pos: number;
  /** Fixed perpendicular grid coordinate. */
  coord: number;
  laneOffset: number;
  speed: number;
  baseSpeed: number;
  stuckTime: number;
  flooded: boolean;
  scored: boolean;
}

export interface StageConfig {
  id: number;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  startingBudget: number;
  startingIntegrity: number;
  prepDuration: number;
  waves: RainWave[];
  lanes: RoadLane[];
  /** Grid size (square). */
  size: number;
  /** Pre-built layout factory helpers. */
  buildGrid: () => TileCell[][];
}

export interface SimulationEvent {
  type: 'build' | 'demolish' | 'clear_debris' | 'car_safe' | 'car_stuck' | 'wave_start' | 'clog' | 'victory' | 'gameover';
  x?: number;
  z?: number;
  amount?: number;
  label?: string;
}

export interface GameState {
  stageId: number;
  stageName: string;
  size: number;
  phase: GamePhase;
  grid: TileCell[][];
  vehicles: VehicleState[];
  nextVehicleId: number;
  spawnTimer: number;
  budget: number;
  score: number;
  integrity: number;
  maxIntegrity: number;
  /** Elapsed time inside current stage (seconds). */
  elapsedTime: number;
  /** Current wave index (-1 during prep phase). */
  waveIndex: number;
  /** Time remaining in current prep or wave phase (seconds). */
  waveTimer: number;
  currentRainRate: number;
  currentRainIntensity: number;
  currentWaveName: string;
  totalWaterDrained: number;
  carsPassed: number;
  carsStalled: number;
  debrisCleared: number;
  structuresBuilt: number;
  peakRoadWater: number;
  clogTimer: number;
  scoreAccum: number;
  pendingEvents: SimulationEvent[];
}

export interface HudSnapshot {
  stageId: number;
  stageName: string;
  phase: GamePhase;
  budget: number;
  score: number;
  bestScore: number;
  integrity: number;
  maxIntegrity: number;
  waveIndex: number;
  waveCount: number;
  waveName: string;
  waveTimer: number;
  rainIntensity: number;
  avgRoadWater: number;
  maxRoadWater: number;
  floodedRoadCount: number;
  totalRoadCount: number;
  cloggedCount: number;
  totalWaterDrained: number;
  carsPassed: number;
  carsStalled: number;
  structuresBuilt: number;
  debrisCleared: number;
  rating: 'S' | 'A' | 'B' | 'C';
  elapsedTime: number;
  isPrep: boolean;
}

export const GRID_SIZE = 10;
export const TILE_SIZE = 2.0;
export const PIPE_CAPACITY = 1.6;
export const RETENTION_CAPACITY = 2.2;
export const FLOOD_WARNING_DEPTH = 0.14;
export const FLOOD_CRITICAL_DEPTH = 0.26;
