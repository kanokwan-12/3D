import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTool,
  canPlaceTool,
  createGameState,
  getDistrictMetrics,
  getEngineeringRating,
  stepSimulation,
  triggerNextWaveNow,
} from './simulation';

test('creates valid stage state with open roads and canal', () => {
  const state = createGameState(1);
  assert.equal(state.size, 10);
  assert.equal(state.phase, 'title');
  assert.ok(state.budget > 0);
  assert.equal(state.grid[4][9].type, 'canal');
  assert.equal(state.grid[4][4].type, 'road');
});

test('tool validation prevents building on buildings and canals', () => {
  const state = createGameState(1);
  state.phase = 'playing';

  assert.equal(canPlaceTool(state, 9, 4, 'drain').valid, false);
  assert.equal(canPlaceTool(state, 1, 1, 'pump').valid, false);
  assert.equal(canPlaceTool(state, 4, 4, 'retention').valid, false);
  assert.equal(canPlaceTool(state, 4, 4, 'drain').valid, true);
  assert.equal(canPlaceTool(state, 3, 2, 'retention').valid, true);
});

test('placing drain grate deducts budget and enables pipe intake', () => {
  const state = createGameState(1);
  state.phase = 'playing';
  const before = state.budget;

  const res = applyTool(state, 4, 4, 'drain');
  assert.equal(res.ok, true);
  assert.equal(state.budget, before - 100);
  assert.equal(state.grid[4][4].structure, 'drain');
  assert.equal(state.grid[4][4].hasPipe, true);

  // Add standing water and verify drain lowers surface water into pipe
  state.grid[4][4].waterDepth = 0.4;
  state.currentRainRate = 0;
  for (let i = 0; i < 20; i++) {
    stepSimulation(state, 0.05, () => 0.5);
  }
  assert.ok(state.grid[4][4].pipeWater > 0 || state.totalWaterDrained > 0);
});

test('connected underground pipe conveys water to outfall and increases totalWaterDrained', () => {
  const state = createGameState(1);
  state.phase = 'playing';

  // Build connected drain + pipe path from (5,4) to starter pipe at (8,4) -> canal
  assert.equal(applyTool(state, 5, 4, 'drain').ok, true);
  assert.equal(applyTool(state, 6, 4, 'pipe').ok, true);
  assert.equal(applyTool(state, 7, 4, 'pipe').ok, true);
  assert.equal(state.grid[4][8].hasPipe, true);

  // Flood road tile heavily
  state.grid[4][5].waterDepth = 0.8;
  for (let i = 0; i < 80; i++) {
    stepSimulation(state, 0.05, () => 0.99);
  }
  assert.ok(state.totalWaterDrained > 0.5);
});

test('water pump station actively drains neighboring standing water', () => {
  const state = createGameState(1);
  state.phase = 'playing';
  assert.equal(applyTool(state, 4, 3, 'pump').ok, true);

  state.grid[4][4].waterDepth = 0.6;
  for (let i = 0; i < 30; i++) {
    stepSimulation(state, 0.05, () => 0.99);
  }
  assert.ok(state.totalWaterDrained > 0.5);
  assert.ok(state.grid[4][4].waterDepth < 0.6);
});

test('clearing clogged drain restores function and awards +50 score', () => {
  const state = createGameState(1);
  state.phase = 'playing';
  assert.equal(applyTool(state, 4, 4, 'drain').ok, true);
  const scoreBefore = state.score;
  state.grid[4][4].clogged = true;

  const cleared = applyTool(state, 4, 4, 'clear');
  assert.equal(cleared.ok, true);
  assert.equal(state.grid[4][4].clogged, false);
  assert.equal(state.score, scoreBefore + 50);
  assert.equal(state.debrisCleared, 1);
});

test('demolishing structure refunds 50% of its cost', () => {
  const state = createGameState(1);
  state.phase = 'playing';
  assert.equal(applyTool(state, 3, 2, 'retention').ok, true);
  const afterBuild = state.budget;

  const res = applyTool(state, 3, 2, 'clear');
  assert.equal(res.ok, true);
  assert.equal(state.budget, afterBuild + 90); // 50% of 180
  assert.equal(state.grid[2][3].structure, 'none');
});

test('starting storm early grants bonus and eventually finishes in victory when dry', () => {
  const state = createGameState(1);
  state.phase = 'playing';
  assert.equal(triggerNextWaveNow(state), true);
  assert.equal(state.waveIndex, 0);
  assert.ok(state.score >= 100);

  // Install generous pump & drain defenses across main road
  applyTool(state, 4, 3, 'pump');
  applyTool(state, 5, 6, 'pump');
  applyTool(state, 3, 4, 'drain');
  applyTool(state, 4, 4, 'drain');
  applyTool(state, 5, 4, 'drain');
  applyTool(state, 3, 2, 'retention');

  // Step through all waves (~75s simulated)
  for (let i = 0; i < 1600; i++) {
    stepSimulation(state, 0.05, () => 0.99);
    const phase: string = state.phase;
    if (phase === 'victory' || phase === 'gameover') break;
  }
  assert.equal(state.phase, 'victory');
  assert.ok(['S', 'A', 'B'].includes(getEngineeringRating(state)));
});

test('undefended severe flooding reduces integrity to game over', () => {
  const state = createGameState(3);
  state.phase = 'playing';
  state.waveIndex = 2; // jump straight to tropical storm
  state.waveTimer = 100;
  state.currentRainRate = 0.25;
  state.currentRainIntensity = 1;

  for (let z = 0; z < state.size; z++) {
    for (let x = 0; x < state.size; x++) {
      if (state.grid[z][x].type === 'road') {
        state.grid[z][x].waterDepth = 0.55;
      }
    }
  }

  for (let i = 0; i < 600; i++) {
    stepSimulation(state, 0.05, () => 0.99);
    const phase: string = state.phase;
    if (phase === 'gameover') break;
  }
  assert.equal(state.phase, 'gameover');
  assert.equal(state.integrity, 0);
  assert.equal(getDistrictMetrics(state).floodedRoadCount > 0, true);
});
