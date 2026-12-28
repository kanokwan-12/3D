import { GRID_SIZE, StageConfig, TileCell, TileType } from './types';

function makeCell(
  x: number,
  z: number,
  type: TileType,
  elevation: number,
  roadDir: TileCell['roadDir'] = 'none',
  buildingVariant = 0,
): TileCell {
  return {
    x,
    z,
    type,
    elevation,
    waterDepth: type === 'canal' || type === 'outfall' ? 0.42 : 0,
    hasPipe: type === 'outfall',
    pipeWater: 0,
    structure: 'none',
    clogged: false,
    activeFlow: 0,
    buildingVariant,
    roadDir,
    basinWater: 0,
  };
}

function createEmptyParkGrid(size: number): TileCell[][] {
  const grid: TileCell[][] = [];
  for (let z = 0; z < size; z++) {
    const row: TileCell[] = [];
    for (let x = 0; x < size; x++) {
      row.push(makeCell(x, z, 'park', 0.34, 'none', (x * 7 + z * 13) % 4));
    }
    grid.push(row);
  }
  return grid;
}

function applyBuildingsAndSidewalks(
  grid: TileCell[][],
  blocks: Array<[number, number, number]>,
) {
  const size = grid.length;
  // Turn cells adjacent to roads into sidewalks where they are still park
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      if (grid[z][x].type !== 'park') continue;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const nearRoad = dirs.some(([dx, dz]) => {
        const nx = x + dx;
        const nz = z + dz;
        return nx >= 0 && nz >= 0 && nx < size && nz < size && grid[nz][nx].type === 'road';
      });
      if (nearRoad) {
        grid[z][x].type = 'sidewalk';
        grid[z][x].elevation = 0.36;
      }
    }
  }
  for (const [x, z, variant] of blocks) {
    if (grid[z]?.[x]) {
      grid[z][x].type = 'building';
      grid[z][x].elevation = 0.42;
      grid[z][x].buildingVariant = variant;
    }
  }
}

export const STAGES: StageConfig[] = [
  {
    id: 1,
    name: 'ถนนสายหลัก',
    subtitle: 'แก้ปัญหาน้ำท่วมแอ่งถนนสายหลักก่อนพายุเข้า',
    difficultyLabel: 'เริ่มต้น',
    startingBudget: 950,
    startingIntegrity: 100,
    prepDuration: 15,
    size: GRID_SIZE,
    waves: [
      { name: 'ฝนเริ่มตกหนัก', duration: 20, rainRate: 0.022, intensity: 0.42 },
      { name: 'ฝนตกหนักต่อเนื่อง', duration: 24, rainRate: 0.035, intensity: 0.72 },
      { name: 'พายุฝนกระหน่ำ', duration: 22, rainRate: 0.048, intensity: 1.0 },
    ],
    lanes: [
      { id: 'ew-top', axis: 'x', direction: 1, coord: 4, laneOffset: 0.42 },
      { id: 'ew-bot', axis: 'x', direction: -1, coord: 5, laneOffset: -0.42 },
    ],
    buildGrid: () => {
      const g = createEmptyParkGrid(GRID_SIZE);
      // East canal + outfall
      for (let z = 0; z < GRID_SIZE; z++) {
        g[z][9] = makeCell(9, z, 'canal', -0.42);
      }
      g[4][8] = makeCell(8, 4, 'road', 0.22, 'ew');
      g[5][8] = makeCell(8, 5, 'road', 0.22, 'ew');
      // Main east-west boulevard (rows 4 & 5)
      for (let x = 0; x < 9; x++) {
        const dip = x >= 3 && x <= 5 ? 0.04 : 0.14;
        g[4][x] = makeCell(x, 4, 'road', x === 4 ? 0.01 : dip, 'ew');
        g[5][x] = makeCell(x, 5, 'road', x === 4 ? 0.02 : dip, 'ew');
      }
      // Outfall culverts into canal
      g[3][8] = makeCell(8, 3, 'outfall', -0.05, 'none');
      g[3][8].outfallDir = 'e';
      g[6][8] = makeCell(8, 6, 'outfall', -0.05, 'none');
      g[6][8].outfallDir = 'e';

      // Pre-installed starter pipes to teach visually
      g[4][8].hasPipe = true;
      g[3][7].hasPipe = true;

      // Sidewalks & buildings
      applyBuildingsAndSidewalks(g, [
        [1, 1, 0],
        [2, 1, 2],
        [5, 1, 1],
        [6, 1, 3],
        [1, 8, 1],
        [2, 8, 0],
        [6, 8, 2],
      ]);

      // Keep central park plots open for retention basins (แก้มลิง)
      g[2][3].type = 'park';
      g[2][3].elevation = 0.24;
      g[2][4].type = 'park';
      g[2][4].elevation = 0.22;
      g[7][3].type = 'park';
      g[7][3].elevation = 0.24;
      g[7][4].type = 'park';
      g[7][4].elevation = 0.22;

      return g;
    },
  },
  {
    id: 2,
    name: 'สี่แยกใจกลางเมือง',
    subtitle: 'จัดการแยกจราจรหนาแน่นที่มีแอ่งน้ำท่วม 3 จุด',
    difficultyLabel: 'ปานกลาง',
    startingBudget: 1050,
    startingIntegrity: 100,
    prepDuration: 15,
    size: GRID_SIZE,
    waves: [
      { name: 'ฝนปานกลาง', duration: 22, rainRate: 0.026, intensity: 0.5 },
      { name: 'มรสุมพัดผ่าน', duration: 26, rainRate: 0.042, intensity: 0.8 },
      { name: 'ซูเปอร์มรสุม', duration: 24, rainRate: 0.058, intensity: 1.0 },
    ],
    lanes: [
      { id: 'ew-east', axis: 'x', direction: 1, coord: 4, laneOffset: 0.42 },
      { id: 'ew-west', axis: 'x', direction: -1, coord: 5, laneOffset: -0.42 },
      { id: 'ns-south', axis: 'z', direction: 1, coord: 4, laneOffset: -0.42 },
      { id: 'ns-north', axis: 'z', direction: -1, coord: 5, laneOffset: 0.42 },
    ],
    buildGrid: () => {
      const g = createEmptyParkGrid(GRID_SIZE);
      // East canal
      for (let z = 0; z < GRID_SIZE; z++) {
        g[z][9] = makeCell(9, z, 'canal', -0.44);
      }
      // 4-way crossroad
      for (let i = 0; i < 9; i++) {
        g[4][i] = makeCell(i, 4, 'road', i === 4 || i === 5 ? 0.0 : 0.15, 'ew');
        g[5][i] = makeCell(i, 5, 'road', i === 4 || i === 5 ? 0.01 : 0.15, 'ew');
      }
      for (let z = 0; z < GRID_SIZE; z++) {
        const isCross = z === 4 || z === 5;
        const elev = isCross ? 0.0 : z === 2 || z === 7 ? 0.05 : 0.16;
        g[z][4] = makeCell(4, z, 'road', elev, isCross ? 'cross' : 'ns');
        g[z][5] = makeCell(5, z, 'road', elev, isCross ? 'cross' : 'ns');
      }

      // Outfalls into canal
      g[2][8] = makeCell(8, 2, 'outfall', -0.05);
      g[2][8].outfallDir = 'e';
      g[7][8] = makeCell(8, 7, 'outfall', -0.05);
      g[7][8].outfallDir = 'e';

      applyBuildingsAndSidewalks(g, [
        [0, 0, 2],
        [1, 0, 0],
        [1, 1, 3],
        [7, 0, 1],
        [8, 0, 2],
        [0, 8, 3],
        [1, 8, 1],
        [7, 8, 0],
        [8, 9, 2],
      ]);

      // Open green pockets for retention basins
      g[2][2].type = 'park';
      g[2][2].elevation = 0.2;
      g[7][2].type = 'park';
      g[7][2].elevation = 0.22;
      g[2][7].type = 'park';
      g[2][7].elevation = 0.2;
      g[7][7].type = 'park';
      g[7][7].elevation = 0.22;
      return g;
    },
  },
  {
    id: 3,
    name: 'ชุมชนลุ่มต่ำริมคลอง',
    subtitle: 'พื้นที่แอ่งกระทะต่ำกว่าระดับคลอง ต้องใช้สถานีสูบน้ำช่วยระบาย',
    difficultyLabel: 'ท้าทาย',
    startingBudget: 1200,
    startingIntegrity: 100,
    prepDuration: 18,
    size: GRID_SIZE,
    waves: [
      { name: 'ฝนหนักระลอกแรก', duration: 22, rainRate: 0.032, intensity: 0.62 },
      { name: 'น้ำทะเลหนุน + ฝนหนัก', duration: 26, rainRate: 0.048, intensity: 0.88 },
      { name: 'พายุโซนร้อน', duration: 26, rainRate: 0.066, intensity: 1.0 },
    ],
    lanes: [
      { id: 'ew-east', axis: 'x', direction: 1, coord: 3, laneOffset: 0.4 },
      { id: 'ew-west', axis: 'x', direction: -1, coord: 6, laneOffset: -0.4 },
      { id: 'ns-south', axis: 'z', direction: 1, coord: 3, laneOffset: -0.4 },
      { id: 'ns-north', axis: 'z', direction: -1, coord: 6, laneOffset: 0.4 },
    ],
    buildGrid: () => {
      const g = createEmptyParkGrid(GRID_SIZE);
      // East and South canal borders
      for (let z = 0; z < GRID_SIZE; z++) {
        g[z][9] = makeCell(9, z, 'canal', -0.4);
      }
      for (let x = 0; x < GRID_SIZE; x++) {
        g[9][x] = makeCell(x, 9, 'canal', -0.4);
      }
      // Ring road around a depressed central plaza
      for (let i = 1; i <= 7; i++) {
        g[3][i] = makeCell(i, 3, 'road', i >= 3 && i <= 5 ? -0.02 : 0.12, 'ew');
        g[6][i] = makeCell(i, 6, 'road', i >= 3 && i <= 5 ? -0.02 : 0.12, 'ew');
      }
      for (let i = 0; i <= 8; i++) {
        const cross = i === 3 || i === 6;
        g[i][3] = makeCell(3, i, 'road', i >= 3 && i <= 6 ? -0.03 : 0.12, cross ? 'cross' : 'ns');
        g[i][6] = makeCell(6, i, 'road', i >= 3 && i <= 6 ? -0.03 : 0.12, cross ? 'cross' : 'ns');
      }
      // Extend EW entrances to edges
      g[3][0] = makeCell(0, 3, 'road', 0.18, 'ew');
      g[6][0] = makeCell(0, 6, 'road', 0.18, 'ew');
      g[3][8] = makeCell(8, 3, 'road', 0.16, 'ew');
      g[6][8] = makeCell(8, 6, 'road', 0.16, 'ew');

      // Outfall culverts
      g[4][8] = makeCell(8, 4, 'outfall', 0.04);
      g[4][8].outfallDir = 'e';
      g[8][4] = makeCell(4, 8, 'outfall', 0.04);
      g[8][4].outfallDir = 's';
      g[8][5] = makeCell(5, 8, 'outfall', 0.04);
      g[8][5].outfallDir = 's';

      applyBuildingsAndSidewalks(g, [
        [0, 0, 1],
        [1, 0, 3],
        [8, 0, 2],
        [0, 1, 0],
        [0, 7, 2],
        [1, 7, 1],
        [8, 1, 3],
        [8, 7, 0],
      ]);

      // Central depressed basin park ready for retention basins
      for (let z = 4; z <= 5; z++) {
        for (let x = 4; x <= 5; x++) {
          g[z][x].type = 'park';
          g[z][x].elevation = 0.08;
        }
      }
      return g;
    },
  },
];

export function getStageById(id: number): StageConfig {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}
