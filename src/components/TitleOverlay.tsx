import { BookOpen, Play, Trophy, User } from 'lucide-react';
import { STAGES } from '../game/stages';
import { BrandEmblem } from './ToolIcons';

interface TitleOverlayProps {
  selectedStageId: number;
  bestScores: Record<number, number>;
  creatorName: string;
  onCreatorNameChange: (name: string) => void;
  onSelectStage: (stageId: number) => void;
  onStart: () => void;
  onOpenInstructions: () => void;
}

export function TitleOverlay({
  selectedStageId,
  bestScores,
  creatorName,
  onCreatorNameChange,
  onSelectStage,
  onStart,
  onOpenInstructions,
}: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
      {/* Main Left-Anchored Title Panel leaving the 3D urban scene wide open */}
      <div className="flex-1 flex items-center">
        <div className="pointer-events-auto hud-surface rounded-2xl p-6 w-full max-w-[390px] space-y-5">
          {/* Emblem & Title Lockup */}
          <div className="flex items-center gap-3.5">
            <BrandEmblem className="w-14 h-14 shrink-0" />
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white leading-tight">
                HydroRoad 3D
              </h1>
              <p className="text-sm text-sky-200 mt-0.5">
                วิศวกรรมแก้ไขปัญหาน้ำท่วมขังถนน
              </p>
            </div>
          </div>

          {/* Creator Name Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="title-creator-name"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
            >
              <User className="w-3.5 h-3.5 text-sky-300" />
              <span>ชื่อ-สกุล ผู้จัดทำ</span>
            </label>
            <input
              id="title-creator-name"
              type="text"
              value={creatorName}
              onChange={(e) => onCreatorNameChange(e.target.value)}
              placeholder="กรอกชื่อ-สกุล ผู้จัดทำ"
              maxLength={80}
              className="w-full px-3.5 py-2 rounded-lg bg-slate-950/75 border border-slate-600/70 text-slate-50 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          {/* Stage Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>เลือกพื้นที่ปฏิบัติการ</span>
              {(bestScores[selectedStageId] ?? 0) > 0 && (
                <span className="flex items-center gap-1 text-amber-300 font-num">
                  <Trophy className="w-3.5 h-3.5" />
                  สูงสุด {bestScores[selectedStageId]}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {STAGES.map((stage) => {
                const active = stage.id === selectedStageId;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => onSelectStage(stage.id)}
                    className={`rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer border ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold whitespace-nowrap">ด่าน {stage.id}</div>
                    <div className="text-[11px] text-slate-300 truncate">{stage.difficultyLabel}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-300">
              {STAGES.find((s) => s.id === selectedStageId)?.name} —{' '}
              {STAGES.find((s) => s.id === selectedStageId)?.subtitle}
            </p>
          </div>

          {/* Primary Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>เริ่มเกมส์</span>
            </button>
            <button
              type="button"
              onClick={onOpenInstructions}
              className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>คำชี้แจง</span>
            </button>
          </div>
        </div>
      </div>

      {/* Flat single-line bottom control hint */}
      <div className="flex items-center justify-between gap-4 text-xs text-slate-100" style={{ textShadow: '0 1px 4px rgba(2,6,23,0.9)' }}>
        <span className="truncate">
          คลิกวางโครงสร้าง · ลากหมุนกล้อง · 1–6 เลือกเครื่องมือ · V ดูท่อใต้ดิน · P พักเกม
        </span>
        {creatorName.trim() && (
          <span className="hidden sm:inline whitespace-nowrap shrink-0 text-slate-200">
            จัดทำโดย {creatorName.trim()}
          </span>
        )}
      </div>
    </div>
  );
}
