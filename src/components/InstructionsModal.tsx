import { X } from 'lucide-react';
import { TOOL_SPECS } from '../game/types';
import { ToolIcon } from './ToolIcons';

interface InstructionsModalProps {
  open: boolean;
  creatorName: string;
  onCreatorNameChange: (name: string) => void;
  onClose: () => void;
}

export function InstructionsModal({
  open,
  creatorName,
  onCreatorNameChange,
  onClose,
}: InstructionsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="instructions-title"
    >
      <div className="hud-surface-light text-slate-900 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="instructions-title" className="text-xl font-bold text-slate-900">
              คำชี้แจงการเล่นเกมส์
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              HydroRoad 3D · วิศวกรรมป้องกันและแก้ไขปัญหาน้ำท่วมขังถนน
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดคำชี้แจง"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="clean-scroll overflow-y-auto px-6 py-5 space-y-5 text-sm leading-relaxed">
          {/* Creator Info */}
          <section className="rounded-xl bg-slate-100 p-4 border border-slate-200">
            <label htmlFor="modal-creator-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อ-สกุล ผู้จัดทำ
            </label>
            <input
              id="modal-creator-name"
              type="text"
              value={creatorName}
              onChange={(e) => onCreatorNameChange(e.target.value)}
              placeholder="กรอกชื่อ-สกุล ผู้จัดทำ เช่น นายสมชาย ใจดี"
              maxLength={80}
              className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <p className="text-xs text-slate-500 mt-1.5">
              ข้อมูลจะถูกบันทึกอัตโนมัติในเบราว์เซอร์ และแสดงบนหน้าผลลัพธ์เมื่อจบด่าน
            </p>
          </section>

          {/* Objective */}
          <section>
            <h3 className="text-base font-bold text-slate-900 mb-1.5">1. เป้าหมายของเกม</h3>
            <p className="text-slate-700">
              ออกแบบและก่อสร้างระบบระบายน้ำเชิงวิศวกรรมในเมืองจำลอง 3 มิติ เพื่อระบายน้ำฝนไม่ให้ท่วมขังผิวถนน
              ตลอดคลื่นพายุฝน 3 ระลอก พร้อมรักษาความปลอดภัยของถนนให้รถสามารถสัญจรผ่านได้มากที่สุด
            </p>
          </section>

          {/* Engineering Tools */}
          <section>
            <h3 className="text-base font-bold text-slate-900 mb-2">2. เครื่องมือวิศวกรรมทั้ง 7 อย่าง</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TOOL_SPECS.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200 p-2.5"
                >
                  <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center shrink-0 mt-0.5">
                    <ToolIcon id={t.id} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <span>{t.name}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-num text-sky-700">
                        {t.cost > 0 ? `${t.cost}` : 'ฟรี'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{t.role}</p>
                    <p className="text-[11px] text-slate-500">พื้นที่: {t.allowedTiles} · ปุ่ม [{t.key}]</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Controls */}
          <section>
            <h3 className="text-base font-bold text-slate-900 mb-1.5">3. วิธีควบคุม</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-slate-700 text-xs">
              <div>• <strong>คลิกซ้ายบนช่อง</strong> : วางโครงสร้าง / เก็บขยะอุดตัน</div>
              <div>• <strong>ลากเมาส์</strong> : หมุนและซูมมุมกล้อง 3 มิติ</div>
              <div>• <strong>W A S D / ลูกศร</strong> : เลื่อนมุมกล้อง</div>
              <div>• <strong>ปุ่ม 1–6 / X</strong> : สลับเครื่องมือวิศวกรรม</div>
              <div>• <strong>ปุ่ม V</strong> : เปิด/ปิดมุมมองท่อใต้ดิน (X-Ray)</div>
              <div>• <strong>ปุ่ม P / Esc</strong> : พักเกมชั่วคราว · <strong>M</strong> : เปิด/ปิดเสียง</div>
            </div>
          </section>

          {/* Scoring */}
          <section>
            <h3 className="text-base font-bold text-slate-900 mb-1.5">4. การคิดคะแนนและเงื่อนไขแพ้-ชนะ</h3>
            <ul className="space-y-1 text-slate-700 text-xs list-disc pl-5">
              <li>ได้รับคะแนนจากการระบายน้ำออกจากถนน การรักษาถนนให้แห้งในช่วงฝนตก และการติดตั้งระบบอย่างมีประสิทธิภาพ</li>
              <li>รถยนต์ที่ขับผ่านถนนแห้งได้อย่างปลอดภัยมอบ <strong>+35 คะแนน และงบ +20</strong></li>
              <li>เมื่อมีเศษขยะอุดตันตะแกรง (มีวงแหวนแดง) คลิกเก็บทันทีเพื่อรับ <strong>+50 คะแนน</strong></li>
              <li>หากน้ำท่วมถนนหลายช่องหรือรถติดน้ำท่วมนาน ความปลอดภัยถนนจะลดลงจนถึง 0% และแพ้ในด่านนั้น</li>
              <li>ผ่านครบ 3 ระลอกพายุจะได้รับระดับวิศวกร <strong>S / A / B / C</strong> พร้อมบันทึกคะแนนสูงสุดอัตโนมัติ</li>
            </ul>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="text-xs text-slate-600">
            ผู้จัดทำ: <strong className="text-slate-900">{creatorName.trim() || 'ยังไม่ได้ระบุชื่อ-สกุล'}</strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </div>
  );
}
