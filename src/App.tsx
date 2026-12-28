import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { InstructionsModal } from './components/InstructionsModal';
import { PauseModal, ResultModal } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { EngineToast, FloodGameEngine } from './game/FloodGameEngine';
import { loadBestScores, loadCreatorName, saveCreatorName } from './game/storage';
import { HudSnapshot, ToolId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  stageId: 1,
  stageName: 'ถนนสายหลัก',
  phase: 'title',
  budget: 950,
  score: 0,
  bestScore: 0,
  integrity: 100,
  maxIntegrity: 100,
  waveIndex: -1,
  waveCount: 3,
  waveName: 'เตรียมระบบระบายน้ำ',
  waveTimer: 15,
  rainIntensity: 0.14,
  avgRoadWater: 0,
  maxRoadWater: 0,
  floodedRoadCount: 0,
  totalRoadCount: 18,
  cloggedCount: 0,
  totalWaterDrained: 0,
  carsPassed: 0,
  carsStalled: 0,
  structuresBuilt: 0,
  debrisCleared: 0,
  rating: 'S',
  elapsedTime: 0,
  isPrep: true,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FloodGameEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedStageId, setSelectedStageId] = useState(1);
  const [activeTool, setActiveTool] = useState<ToolId>('drain');
  const [xray, setXray] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [creatorName, setCreatorName] = useState<string>(() => loadCreatorName());
  const [bestScores, setBestScores] = useState<Record<number, number>>(() => loadBestScores());
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [toast, setToast] = useState<EngineToast | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new FloodGameEngine(
      container,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
          if (snapshot.phase === 'victory' || snapshot.phase === 'gameover') {
            setBestScores(loadBestScores());
          }
        },
        onToast: (msg) => {
          setToast(msg);
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
        },
        onToolChange: (tool) => setActiveTool(tool),
        onXRayChange: (next) => setXray(next),
      },
      1,
    );
    engineRef.current = engine;

    if (autostart) {
      engine.startGame(1);
    }

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleCreatorNameChange = (name: string) => {
    setCreatorName(name);
    saveCreatorName(name);
  };

  const handleSelectStage = (stageId: number) => {
    setSelectedStageId(stageId);
    engineRef.current?.selectStagePreview(stageId);
  };

  const handleStart = () => {
    setActiveTool('drain');
    setXray(false);
    setSpeed(1);
    engineRef.current?.startGame(selectedStageId);
  };

  const handleNextStage = () => {
    const next = Math.min(3, hud.stageId + 1);
    setSelectedStageId(next);
    setActiveTool('drain');
    setXray(false);
    setSpeed(1);
    engineRef.current?.startGame(next);
  };

  const handleSelectTool = (tool: ToolId) => {
    setActiveTool(tool);
    if (tool === 'pipe') setXray(true);
    engineRef.current?.setTool(tool);
  };

  const handleToggleXRay = () => {
    const next = !xray;
    setXray(next);
    engineRef.current?.setXRay(next);
  };

  const handleToggleMute = () => {
    const next = engineRef.current?.toggleMute() ?? !muted;
    setMuted(next);
  };

  const handleToggleSpeed = () => {
    const next: 1 | 2 = speed === 1 ? 2 : 1;
    setSpeed(next);
    engineRef.current?.setSpeed(next);
  };

  const handlePause = () => {
    engineRef.current?.setPaused(true);
  };

  const handleResume = () => {
    engineRef.current?.setPaused(false);
  };

  const handleRestart = () => {
    setXray(false);
    setSpeed(1);
    engineRef.current?.restartStage();
  };

  const handleTitle = () => {
    setXray(false);
    setSpeed(1);
    setBestScores(loadBestScores());
    engineRef.current?.returnToTitle();
  };

  const handleStartStormNow = () => {
    engineRef.current?.startStormNow();
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-slate-900">
      {/* Isolated WebGL canvas mount point (never torn down by React HUD updates) */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          selectedStageId={selectedStageId}
          bestScores={bestScores}
          creatorName={creatorName}
          onCreatorNameChange={handleCreatorNameChange}
          onSelectStage={handleSelectStage}
          onStart={handleStart}
          onOpenInstructions={() => setInstructionsOpen(true)}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          activeTool={activeTool}
          xray={xray}
          muted={muted}
          speed={speed}
          creatorName={creatorName}
          toast={toast}
          onSelectTool={handleSelectTool}
          onToggleXRay={handleToggleXRay}
          onToggleMute={handleToggleMute}
          onToggleSpeed={handleToggleSpeed}
          onPause={handlePause}
          onRestart={handleRestart}
          onStartStormNow={handleStartStormNow}
          onOpenInstructions={() => setInstructionsOpen(true)}
        />
      )}

      <PauseModal
        open={hud.phase === 'paused'}
        onResume={handleResume}
        onRestart={handleRestart}
        onOpenInstructions={() => setInstructionsOpen(true)}
        onTitle={handleTitle}
      />

      <ResultModal
        hud={hud}
        creatorName={creatorName}
        onPlayAgain={handleRestart}
        onNextStage={handleNextStage}
        onTitle={handleTitle}
      />

      <InstructionsModal
        open={instructionsOpen}
        creatorName={creatorName}
        onCreatorNameChange={handleCreatorNameChange}
        onClose={() => setInstructionsOpen(false)}
      />
    </main>
  );
}
