import { BookOpen, Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { STAGES } from '../game/stages';
import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  open: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenInstructions: () => void;
  onTitle: () => void;
}

export function PauseModal({
  open,
  onResume,
  onRestart,
  onOpenInstructions,
  onTitle,
}: PauseModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.7)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="hud-surface rounded-2xl p-6 w-full max-w-sm text-center space-y-5">
        <div>
          <h2 id="pause-title" className="text-2xl font-bold text-white">พักเกม</h2>
          <p className="text-xs text-slate-300 mt-1">การจำลองน้ำท่วมถูกหยุดชั่วคราว</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>เล่นต่อ</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-semibold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>เริ่มด่านใหม่</span>
          </button>
          <button
            type="button"
            onClick={onOpenInstructions}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-sm cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>คำชี้แจงการเล่น</span>
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-slate-300 hover:text-white text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>กลับหน้าหลัก</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultModalProps {
  hud: HudSnapshot;
  creatorName: string;
  onPlayAgain: () => void;
  onNextStage: () => void;
  onTitle: () => void;
}

export function ResultModal({
  hud,
  creatorName,
  onPlayAgain,
  onNextStage,
  onTitle,
}: ResultModalProps) {
  if (hud.phase !== 'victory' && hud.phase !== 'gameover') return null;

  const isWin = hud.phase === 'victory';
  const hasNext = isWin && hud.stageId < STAGES.length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-title"
    >
      <div className="hud-surface-light text-slate-900 rounded-2xl p-6 w-full max-w-md space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="result-title" className="text-2xl font-bold text-slate-900">
              {isWin ? 'ผ่านด่านสำเร็จ' : 'น้ำท่วมวิกฤต'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              ด่าน {hud.stageId}: {hud.stageName}
            </p>
          </div>
          <div
            className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-num font-bold shrink-0"
            style={{
              backgroundColor: isWin ? '#0f172a' : '#7f1d1d',
              color: isWin ? '#fbbf24' : '#fecaca',
            }}
          >
            <span className="text-[10px] font-normal opacity-80">ระดับ</span>
            <span className="text-2xl leading-none">{hud.rating}</span>
          </div>
        </div>

        {/* Creator Certificate Line */}
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-2.5 flex items-center justify-between text-xs">
          <span className="text-slate-600">ชื่อ-สกุล ผู้จัดทำ</span>
          <strong className="text-slate-900 truncate max-w-[60%]">
            {creatorName.trim() || 'ไม่ได้ระบุชื่อผู้จัดทำ'}
          </strong>
        </div>

        {/* Tabular Stats */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-xs text-slate-500">คะแนนรวม</div>
            <div className="text-2xl font-bold font-num text-slate-900 mt-0.5">{hud.score}</div>
            <div className="flex items-center gap-1 text-[11px] text-amber-700 mt-0.5 font-num">
              <Trophy className="w-3 h-3" />
              สูงสุด {hud.bestScore}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-xs text-slate-500">ปริมาณน้ำที่ระบายได้</div>
            <div className="text-2xl font-bold font-num text-sky-700 mt-0.5">
              {hud.totalWaterDrained}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">ลูกบาศก์เมตร</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-xs text-slate-500">รถผ่านปลอดภัย</div>
            <div className="text-xl font-bold font-num text-emerald-700 mt-0.5">
              {hud.carsPassed} คัน
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-xs text-slate-500">ความปลอดภัยถนน</div>
            <div className="text-xl font-bold font-num text-slate-900 mt-0.5">
              {hud.integrity}%
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 pt-1">
          {hasNext ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextStage}
              className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm cursor-pointer"
            >
              ไปด่านถัดไป
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm cursor-pointer"
            >
              {isWin ? 'เล่นอีกครั้ง' : 'ลองใหม่อีกครั้ง'}
            </button>
          )}
          <button
            type="button"
            onClick={onTitle}
            className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-semibold text-sm cursor-pointer"
          >
            หน้าหลัก
          </button>
        </div>
      </div>
    </div>
  );
}
