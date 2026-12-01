import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fiscalYearRange, formatThaiShortDate } from '../domain/assessment';
import { useDialogFocus, usePresence } from './useDialog';

export interface FiscalPeriodRow {
  fiscalYear: number;
  startDate?: string;
  endDate?: string;
  targetPercentage?: number;
}

interface FiscalYearManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  periods: FiscalPeriodRow[];
  currentFiscalYear: number;
  onCreate: (fiscalYear: number) => Promise<void>;
}

const range = (start?: string, end?: string) => (start && end ? `${formatThaiShortDate(start)} – ${formatThaiShortDate(end)}` : '—');

/** Admin-only list of fiscal years with a form to open the next one. */
export function FiscalYearManagerModal({ isOpen, onClose, periods, currentFiscalYear, onCreate }: FiscalYearManagerModalProps) {
  const id = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const { mounted, stateClass } = usePresence(isOpen);
  const sorted = [...periods].sort((a, b) => b.fiscalYear - a.fiscalYear);
  const nextYear = Math.max(currentFiscalYear, ...periods.map((p) => p.fiscalYear)) + 1;
  const [draft, setDraft] = useState(String(nextYear));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) { setDraft(String(nextYear)); setError(''); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, nextYear]);

  useDialogFocus(dialogRef, isOpen, () => { if (!saving) onClose(); });

  if (!mounted) return null;

  const year = Number(draft);
  const valid = Number.isInteger(year) && year >= 2560 && year <= 2700;
  const preview = valid ? fiscalYearRange(year) : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) { setError('กรุณาระบุปี พ.ศ. ระหว่าง 2560–2700'); return; }
    if (periods.some((p) => p.fiscalYear === year)) { setError(`มีปีงบ ${year} อยู่แล้ว`); return; }
    setSaving(true);
    setError('');
    try {
      await onCreate(year);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เพิ่มปีงบประมาณไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className={`t-backdrop fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-5 ${stateClass}`} role="presentation">
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}
        className={`t-modal flex max-h-[96dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] bg-white shadow-2xl sm:max-w-lg sm:rounded-[1.75rem] ${stateClass}`}>
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 id={`${id}-title`} className="font-display text-lg font-bold text-slate-950">จัดการปีงบประมาณ</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="ปิด" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-lg" aria-hidden="true"></i>
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2 pr-3 font-semibold">ปีงบ</th>
                <th className="py-2 pr-3 font-semibold">ช่วงวันที่</th>
                <th className="py-2 text-right font-semibold">เป้าหมาย</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((period) => (
                <tr key={period.fiscalYear}>
                  <td className="py-2.5 pr-3 font-bold text-slate-900">
                    {period.fiscalYear}
                    {period.fiscalYear === currentFiscalYear && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">ปีปัจจุบัน</span>}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{range(period.startDate, period.endDate)}</td>
                  <td className="py-2.5 text-right text-slate-600">{period.targetPercentage ?? 25}%</td>
                </tr>
              ))}
            </tbody>
          </table>

          <form onSubmit={submit} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4" noValidate>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor={`${id}-year`} className="block text-xs font-bold text-slate-600">ปีงบประมาณใหม่</label>
                <input id={`${id}-year`} data-autofocus="" type="number" inputMode="numeric" min={2560} max={2700} value={draft} disabled={saving}
                  onChange={(event) => { setDraft(event.target.value); setError(''); }}
                  className="mt-1 h-11 w-28 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
              </div>
              <button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
                {saving ? 'กำลังเพิ่ม…' : `เพิ่มปี ${valid ? year : ''}`.trim()}
              </button>
            </div>
            {preview && <p className="text-xs text-slate-500">{`ช่วงวันที่ ${range(preview.startDate, preview.endDate)} · เป้าหมายเริ่มต้น 25%`}</p>}
            {error && <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p>}
          </form>
        </div>
      </section>
    </div>,
    document.body,
  );
}
