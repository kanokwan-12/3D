import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  CloudRain,
  FastForward,
  Layers,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { EngineToast } from '../game/FloodGameEngine';
import { HudSnapshot, TOOL_MAP, TOOL_SPECS, ToolId } from '../game/types';
import { ToolIcon } from './ToolIcons';

interface GameHudProps {
  hud: HudSnapshot;
  activeTool: ToolId;
  xray: boolean;
  muted: boolean;
  speed: 1 | 2;
  creatorName: string;
  toast: EngineToast | null;
  onSelectTool: (tool: ToolId) => void;
  onToggleXRay: () => void;
  onToggleMute: () => void;
  onToggleSpeed: () => void;
  onPause: () => void;
  onRestart: () => void;
  onStartStormNow: () => void;
  onOpenInstructions: () => void;
}

export function GameHud({
  hud,
  activeTool,
  xray,
  muted,
  speed,
  creatorName,
  toast,
  onSelectTool,
  onToggleXRay,
  onToggleMute,
  onToggleSpeed,
  onPause,
  onRestart,
  onStartStormNow,
  onOpenInstructions,
}: GameHudProps) {
  const [dockOpen, setDockOpen] = useState(true);
  const currentTool = TOOL_MAP[activeTool];
  const integrityPct = Math.max(0, Math.min(100, (hud.integrity / hud.maxIntegrity) * 100));
  const roadWaterCm = Math.round(hud.avgRoadWater * 100);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Compact Numeric Cluster */}
        <div className="pointer-events-auto hud-surface rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 max-w-[72vw]">
          <div>
            <div className="text-[11px] text-slate-400">คะแนน</div>
            <div className="text-2xl font-bold font-num text-white leading-none">{hud.score}</div>
          </div>

          <div className="h-7 w-px bg-slate-700/80 hidden sm:block" aria-hidden="true" />

          <div>
            <div className="text-[11px] text-slate-400">งบประมาณ</div>
            <div className="text-xl font-bold font-num text-amber-300 leading-none">{hud.budget}</div>
          </div>

          <div className="h-7 w-px bg-slate-700/80 hidden sm:block" aria-hidden="true" />

          <div className="min-w-[126px]">
            <div className="flex items-center justify-between gap-3 text-[11px] text-slate-300 mb-1">
              <span className="whitespace-nowrap">ความปลอดภัยถนน</span>
              <span className="font-num font-bold text-white">{hud.integrity}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-700 overflow-hidden">
              <div
                className="h-full transition-transform duration-200 origin-left"
                style={{
                  transform: `scaleX(${integrityPct / 100})`,
                  backgroundColor:
                    integrityPct > 60 ? '#10b981' : integrityPct > 30 ? '#f59e0b' : '#ef4444',
                }}
              />
            </div>
          </div>

          <div className="h-7 w-px bg-slate-700/80 hidden md:block" aria-hidden="true" />

          <div className="hidden md:block">
            <div className="text-[11px] text-slate-400">
              {hud.isPrep ? 'ช่วงเตรียมระบบ' : `ระลอก ${hud.waveIndex + 1}/${hud.waveCount}`} · {hud.waveName}
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-200 mt-0.5 font-num">
              <span>{hud.waveTimer} วินาที</span>
              <span className="text-slate-500">·</span>
              <span>น้ำเฉลี่ย {roadWaterCm} ซม.</span>
              {hud.cloggedCount > 0 && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-red-400 font-semibold">อุดตัน {hud.cloggedCount} จุด</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="hud-surface rounded-xl p-1.5 flex items-center gap-1">
            {hud.isPrep && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartStormNow();
                }}
                tabIndex={-1}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs whitespace-nowrap transition-colors cursor-pointer mr-1"
              >
                <CloudRain className="w-3.5 h-3.5" />
                <span>ปล่อยพายุ (+100)</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleXRay();
              }}
              tabIndex={-1}
              aria-label="สลับมุมมองท่อใต้ดิน"
              title="มุมมองท่อใต้ดิน (V)"
              className={`flex items-center gap-1 px-2.5 h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                xray
                  ? 'bg-indigo-500 text-white'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span className="hidden sm:inline">ท่อใต้ดิน</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSpeed();
              }}
              tabIndex={-1}
              aria-label="สลับความเร็วเกม"
              title="ความเร็ว 1x / 2x"
              className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-num font-bold transition-colors cursor-pointer ${
                speed === 2
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {speed === 2 ? '2x' : <FastForward className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              tabIndex={-1}
              aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
              title="เสียง (M)"
              className="w-9 h-9 rounded-lg bg-slate-800/80 text-slate-200 hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenInstructions();
              }}
              tabIndex={-1}
              aria-label="เปิดคำชี้แจงการเล่น"
              title="คำชี้แจงการเล่น"
              className="w-9 h-9 rounded-lg bg-slate-800/80 text-slate-200 hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              tabIndex={-1}
              aria-label="พักเกม"
              title="พักเกม (P)"
              className="w-9 h-9 rounded-lg bg-slate-800/80 text-slate-200 hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              tabIndex={-1}
              aria-label="เริ่มด่านใหม่"
              title="เริ่มใหม่ (R)"
              className="w-9 h-9 rounded-lg bg-slate-800/80 text-slate-200 hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {creatorName.trim() && (
            <div className="text-[11px] text-slate-100/90 px-2" style={{ textShadow: '0 1px 4px rgba(2,6,23,0.9)' }}>
              ผู้จัดทำ: {creatorName.trim()}
            </div>
          )}
        </div>
      </div>

      {/* Transient non-blocking feedback toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 pointer-events-none z-20">
          <div
            className="px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border"
            style={{
              backgroundColor:
                toast.tone === 'error'
                  ? 'rgba(127, 29, 29, 0.92)'
                  : toast.tone === 'warn'
                    ? 'rgba(120, 53, 15, 0.92)'
                    : 'rgba(6, 78, 59, 0.92)',
              borderColor:
                toast.tone === 'error'
                  ? 'rgba(248, 113, 113, 0.5)'
                  : toast.tone === 'warn'
                    ? 'rgba(251, 191, 36, 0.5)'
                    : 'rgba(52, 211, 153, 0.5)',
              color: '#f8fafc',
            }}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Bottom Collapsible Engineering Dock */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            setDockOpen((o) => !o);
          }}
          className="pointer-events-auto hud-surface rounded-lg px-3 py-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'ซ่อนเครื่องมือ' : 'แสดงเครื่องมือ'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto hud-surface rounded-2xl p-2 max-w-[96vw] flex flex-col gap-1.5">
            {/* Active Tool Concise Role Bar */}
            <div className="flex items-center justify-between gap-4 px-2 text-xs text-slate-200">
              <div className="truncate">
                <strong className="text-white">{currentTool.name}</strong>
                <span className="text-slate-400 mx-1.5">·</span>
                <span>{currentTool.role}</span>
              </div>
              <span className="text-[11px] text-slate-400 hidden sm:inline whitespace-nowrap">
                พื้นที่วาง: {currentTool.allowedTiles}
              </span>
            </div>

            {/* Tool Buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {TOOL_SPECS.map((tool) => {
                const selected = tool.id === activeTool;
                const affordable = tool.cost === 0 || hud.budget >= tool.cost;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectTool(tool.id);
                    }}
                    className={`flex flex-col items-center justify-center min-w-[78px] px-2.5 py-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                      selected
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-slate-800/70 border-slate-700/80 text-slate-200 hover:bg-slate-800'
                    } ${!affordable && !selected ? 'opacity-55' : ''}`}
                  >
                    <div className="relative flex items-center justify-center w-6 h-6">
                      <ToolIcon id={tool.id} className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold mt-1 whitespace-nowrap">
                      {tool.shortName}
                    </span>
                    <div className="flex items-center gap-1 text-[10px] font-num mt-0.5">
                      <span className={tool.cost === 0 ? 'text-emerald-300' : affordable ? 'text-amber-300' : 'text-red-400'}>
                        {tool.cost > 0 ? tool.cost : 'ล้าง'}
                      </span>
                      <span className="text-slate-500">[{tool.key}]</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
