import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AssessmentStatus, Clinic } from '../types';
import {
  AssessmentPatch,
  PreviousResult,
  assessmentChangeNeedsConfirmation,
  formatAssessmentResult,
  todayInSatun,
} from '../domain/assessment';
import { ClinicCombobox } from './ClinicCombobox';
import { useDialogFocus, usePresence } from './useDialog';

interface AssessmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  clinics: Clinic[];
  clinic: Clinic | null;
  /** Opened from a clinic row: the clinic cannot be changed. */
  lockClinic?: boolean;
  fiscalYear: number;
  currentFiscalYear: number;
  recorderName: string;
  previousResults?: Record<string, PreviousResult>;
  onSave: (clinic: Clinic, patch: AssessmentPatch) => Promise<Clinic>;
  /** Next clinic to record after `clinicId`, following the list's current filter. */
  getNextClinic?: (clinicId: string) => Clinic | null;
}

const STATUS_OPTIONS: Array<{ value: AssessmentStatus; hint: string; tone: string }> = [
  { value: 'ยังไม่ประเมิน', hint: 'ยังไม่มีกำหนด', tone: 'peer-checked:border-slate-700 peer-checked:bg-slate-800 peer-checked:text-white' },
  { value: 'รอประเมิน', hint: 'นัดหรืออยู่ระหว่างประเมิน', tone: 'peer-checked:border-amber-500 peer-checked:bg-amber-500 peer-checked:text-white' },
  { value: 'ประเมินแล้ว', hint: 'มีผลระดับ', tone: 'peer-checked:border-emerald-600 peer-checked:bg-emerald-600 peer-checked:text-white' },
];

const LEVEL_OPTIONS = [
  { value: 1, label: 'ต้องปรับปรุง', note: 'ไม่ผ่านเกณฑ์' },
  { value: 2, label: 'ผ่านเกณฑ์', note: 'ผ่าน' },
  { value: 3, label: 'ดีเยี่ยม', note: 'ผ่าน' },
];

export function AssessmentModal({
  isOpen,
  onClose,
  clinics,
  clinic,
  lockClinic = false,
  fiscalYear,
  currentFiscalYear,
  recorderName,
  previousResults = {},
  onSave,
  getNextClinic,
}: AssessmentModalProps) {
  const id = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const { mounted, stateClass } = usePresence(isOpen);
  const [selectedId, setSelectedId] = useState(clinic?.id ?? '');
  const [status, setStatus] = useState<AssessmentStatus>('ยังไม่ประเมิน');
  const [level, setLevel] = useState<number | null>(null);
  const [date, setDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [levelError, setLevelError] = useState(false);
  const [confirming, setConfirming] = useState<null | 'close' | 'next'>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Pick the clinic in the same render that opens the form, so its fields are enabled for initial focus.
  const [openedWith, setOpenedWith] = useState<string | null>(isOpen ? clinic?.id ?? '' : null);
  const openKey = isOpen ? clinic?.id ?? '' : null;
  if (openKey !== openedWith) {
    setOpenedWith(openKey);
    if (openKey !== null) { setSelectedId(openKey); setNotice(''); }
  }

  const selected = useMemo(
    () => clinics.find((item) => item.id === selectedId) ?? (clinic?.id === selectedId ? clinic : null),
    [clinics, clinic, selectedId],
  );

  // Load the saved result whenever a different clinic is chosen.
  useEffect(() => {
    if (!selected) return;
    setStatus(selected.assessmentStatus);
    setLevel(selected.assessmentStatus === 'ประเมินแล้ว' ? selected.assessmentLevel : null);
    setDate((selected.assessmentDate || '').slice(0, 10));
    setRemarks(selected.remarks || '');
    setLevelError(false);
    setConfirming(null);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, isOpen]);

  // Safe choice gets focus when the confirmation opens.
  useEffect(() => {
    if (confirming) document.getElementById(`${id}-confirm-cancel`)?.focus();
  }, [confirming, id]);

  useDialogFocus(dialogRef, isOpen, () => {
    if (confirming) setConfirming(null);
    else if (!saving) onClose();
  });

  if (!mounted) return null;

  const isPastYear = fiscalYear !== currentFiscalYear;
  const previous = selected ? previousResults[selected.id] : undefined;

  const chooseStatus = (value: AssessmentStatus) => {
    setStatus(value);
    setLevelError(false);
    if (value === 'ประเมินแล้ว') {
      if (!date) setDate(todayInSatun());
    } else {
      setLevel(null);
    }
  };

  const patch = (): AssessmentPatch => ({
    fiscalYear,
    assessmentStatus: status,
    assessmentLevel: status === 'ประเมินแล้ว' ? level : null,
    assessmentDate: date,
    remarks: remarks.trim(),
  });

  const save = async (mode: 'close' | 'next') => {
    if (!selected) return;
    setConfirming(null);
    setSaving(true);
    setError('');
    try {
      await onSave(selected, patch());
      if (mode === 'next') {
        const next = getNextClinic?.(selected.id) ?? null;
        if (next) {
          setNotice(`บันทึก ${selected.name} แล้ว · ต่อด้วย ${next.name}`);
          setSelectedId(next.id);
          return;
        }
        setNotice('บันทึกครบทุกคลินิกในรายการแล้ว');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setSaving(false);
    }
  };

  const submit = (mode: 'close' | 'next') => {
    if (!selected || saving) return;
    if (status === 'ประเมินแล้ว' && level === null) {
      setLevelError(true);
      document.getElementById(`${id}-level-1`)?.focus();
      return;
    }
    const needsConfirm = assessmentChangeNeedsConfirmation({
      fiscalYear,
      currentFiscalYear,
      before: { status: selected.assessmentStatus, level: selected.assessmentLevel },
      after: { status, level: status === 'ประเมินแล้ว' ? level : null },
    });
    if (needsConfirm) setConfirming(mode);
    else void save(mode);
  };

  const beforeText = selected ? formatAssessmentResult(selected.assessmentStatus, selected.assessmentLevel) : '';
  const afterText = formatAssessmentResult(status, status === 'ประเมินแล้ว' ? level : null);

  return createPortal(
    <div className={`t-backdrop fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-5 ${stateClass}`} role="presentation">
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className={`t-modal relative flex max-h-[96dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] bg-white shadow-2xl sm:max-h-[92vh] sm:max-w-[560px] sm:rounded-[1.75rem] ${stateClass}`}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 id={`${id}-title`} className="font-display text-lg font-bold text-slate-950">บันทึกผลประเมิน</h2>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${isPastYear ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
              <span className={`h-2 w-2 rounded-full ${isPastYear ? 'bg-amber-500' : 'bg-emerald-500'}`} aria-hidden="true"></span>
              ปีงบ {fiscalYear}
            </span>
            <button type="button" onClick={onClose} disabled={saving} aria-label="ปิด" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <i className="fa-solid fa-xmark text-lg" aria-hidden="true"></i>
            </button>
          </div>
        </header>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => { event.preventDefault(); submit('close'); }}
          noValidate
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {isPastYear && (
              <p className="t-fade-in rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {`ปีงบ ${fiscalYear} ไม่ใช่ปีปัจจุบัน (ปีปัจจุบันคือ ${currentFiscalYear}) การบันทึกจะเปลี่ยนผลของปี ${fiscalYear}`}
              </p>
            )}

            {!lockClinic && <ClinicCombobox clinics={clinics} onSelect={(item) => setSelectedId(item.id)} autoFocus={!selected} />}

            {selected ? (
              <div data-testid="selected-clinic" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="font-display text-base font-bold text-slate-950">{selected.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">อ.{selected.district} · {selected.licensee}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className="text-slate-600">{`ตอนนี้ (ปี ${fiscalYear}): ${beforeText}`}</span>
                  {previous && <span className="text-slate-500">{`ผลปี ${previous.fiscalYear}: ${formatAssessmentResult(previous.assessmentStatus, previous.assessmentLevel)}`}</span>}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">เลือกคลินิกก่อนบันทึกผล</p>
            )}

            <fieldset disabled={!selected || saving} className={`space-y-2 ${selected ? '' : 'opacity-50'}`}>
              <legend className="text-xs font-bold text-slate-600">สถานะ</legend>
              <div className="grid grid-cols-3 gap-2">
                {STATUS_OPTIONS.map((option) => (
                  <label key={option.value} className="relative">
                    <input type="radio" name={`${id}-status`} value={option.value} checked={status === option.value} onChange={() => chooseStatus(option.value)} className="peer sr-only"
                      data-autofocus={lockClinic && option.value === STATUS_OPTIONS[0].value ? '' : undefined} />
                    <span className={`t-choice flex min-h-14 cursor-pointer flex-col justify-center rounded-xl border border-slate-200 bg-white px-2 py-2 text-center peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-500/30 ${option.tone}`}>
                      <span className="text-sm font-bold">{option.value}</span>
                      <span className="text-[11px] opacity-75">{option.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {status === 'ประเมินแล้ว' && (
              <fieldset disabled={!selected || saving} className="t-fade-in space-y-2" aria-describedby={levelError ? `${id}-level-error` : undefined}>
                <legend className="text-xs font-bold text-slate-600">ระดับผลประเมิน</legend>
                <div className="grid grid-cols-3 gap-2">
                  {LEVEL_OPTIONS.map((option) => (
                    <label key={option.value} className="relative">
                      <input id={`${id}-level-${option.value}`} type="radio" name={`${id}-level`} value={option.value} checked={level === option.value} onChange={() => { setLevel(option.value); setLevelError(false); }} className="peer sr-only" />
                      <span className={`t-choice flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-xl border bg-white px-2 py-2 text-center peer-checked:border-slate-900 peer-checked:bg-slate-900 peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-500/30 ${levelError ? 'border-rose-400' : 'border-slate-200'}`}>
                        <span className="font-display text-lg font-bold">ระดับ {option.value}</span>
                        <span className="text-xs font-semibold">{option.label}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {levelError && <p id={`${id}-level-error`} role="alert" className="text-sm font-semibold text-rose-700">เลือกระดับผลประเมิน</p>}
              </fieldset>
            )}

            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              <div>
                <label htmlFor={`${id}-date`} className="text-xs font-bold text-slate-600">วันที่ประเมิน</label>
                <input id={`${id}-date`} type="date" value={date} onChange={(event) => setDate(event.target.value)} disabled={!selected || saving}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
              </div>
              <div>
                <label htmlFor={`${id}-remarks`} className="text-xs font-bold text-slate-600">หมายเหตุ</label>
                <input id={`${id}-remarks`} value={remarks} onChange={(event) => setRemarks(event.target.value)} disabled={!selected || saving} placeholder="ถ้ามี"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
              </div>
            </div>

            <p className="text-xs text-slate-500">บันทึกโดย <span className="font-semibold text-slate-700">{recorderName}</span></p>

            {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</p>}
            <p role="status" className="text-sm font-semibold text-emerald-800 empty:hidden">{notice}</p>
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-xl border border-slate-200 px-5 text-sm font-bold text-slate-600 hover:bg-slate-50">ยกเลิก</button>
            {getNextClinic && (
              <button type="button" onClick={() => submit('next')} disabled={!selected || saving} className="min-h-11 rounded-xl border border-emerald-200 bg-emerald-50 px-5 text-sm font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50">บันทึกและไปรายถัดไป</button>
            )}
            <button type="submit" disabled={!selected || saving} className="min-h-11 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50">
              {saving ? 'กำลังบันทึก…' : 'บันทึก'}
            </button>
          </footer>
        </form>

        {confirming && selected && (
          <div className="t-fade-in absolute inset-0 z-10 flex items-end justify-center bg-slate-950/40 p-4 sm:items-center">
            <div role="alertdialog" aria-modal="true" aria-labelledby={`${id}-confirm-title`} aria-describedby={`${id}-confirm-body`} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
              <h3 id={`${id}-confirm-title`} className="font-display text-base font-bold text-slate-950">
                {isPastYear ? `แก้ผลของปี ${fiscalYear} ซึ่งไม่ใช่ปีปัจจุบัน` : 'เปลี่ยนผลที่ประเมินแล้ว'}
              </h3>
              <div id={`${id}-confirm-body`} className="mt-3 space-y-1 text-sm text-slate-700">
                <p className="font-semibold">{selected.name}</p>
                <p className="rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-900">{`ปี ${fiscalYear}: ${beforeText} → ${afterText}`}</p>
              </div>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button id={`${id}-confirm-cancel`} type="button" onClick={() => setConfirming(null)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50">กลับไปแก้</button>
                <button type="button" onClick={() => void save(confirming)} className="min-h-11 rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 hover:bg-amber-400">{`ยืนยันแก้ผลปี ${fiscalYear}`}</button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}
