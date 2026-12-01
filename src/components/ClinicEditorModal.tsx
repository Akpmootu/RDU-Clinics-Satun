import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clinic, DistrictName } from '../types';
import { SATUN_DISTRICTS } from '../data/initialData';
import { useDialogFocus, usePresence } from './useDialog';

interface ClinicEditorModalProps {
  fiscalYear?: number;
  isOpen: boolean;
  mode: 'create' | 'edit';
  clinic: Clinic | null;
  onClose: () => void;
  onSave: (clinic: Partial<Clinic>) => Promise<void>;
  onDelete?: (clinic: Clinic) => Promise<void>;
}

type RegistryForm = Pick<Clinic, 'name' | 'district' | 'type' | 'licensee' | 'phone' | 'address' | 'latitude' | 'longitude' | 'businessStatus' | 'businessStatusNote'>;

const EMPTY_FORM: RegistryForm = {
  district: 'เมือง',
  name: '',
  type: 'คลินิกเวชกรรม',
  licensee: '',
  address: '',
  phone: '',
  latitude: null,
  longitude: null,
  businessStatus: 'เปิดดำเนินการ',
  businessStatusNote: '',
};

const CLINIC_TYPES = ['คลินิกเวชกรรม', 'คลินิกเวชกรรมเฉพาะทาง', 'คลินิกทันตกรรม', 'คลินิกการพยาบาลและการผดุงครรภ์', 'คลินิกการแพทย์แผนไทย', 'คลินิกเทคนิคการแพทย์', 'คลินิกกายภาพบำบัด'];

const fieldClass = 'mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10';
const labelClass = 'text-xs font-bold text-slate-600';

function toRegistryForm(clinic: Clinic): RegistryForm {
  return {
    name: clinic.name, district: clinic.district, type: clinic.type, licensee: clinic.licensee,
    phone: clinic.phone || '', address: clinic.address || '', latitude: clinic.latitude ?? null, longitude: clinic.longitude ?? null,
    businessStatus: clinic.businessStatus || 'เปิดดำเนินการ', businessStatusNote: clinic.businessStatusNote || '',
  };
}

export const ClinicEditorModal: React.FC<ClinicEditorModalProps> = ({
  fiscalYear = 2569,
  isOpen,
  mode,
  clinic,
  onClose,
  onSave,
  onDelete,
}) => {
  const id = useId();
  const [form, setForm] = useState<RegistryForm>(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLElement>(null);
  const { mounted, stateClass } = usePresence(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setForm(mode === 'edit' && clinic ? toRegistryForm(clinic) : { ...EMPTY_FORM });
    setConfirmDelete(false);
    setError('');
  }, [clinic, isOpen, mode]);

  useEffect(() => {
    if (confirmDelete) document.getElementById(`${id}-delete-cancel`)?.focus();
  }, [confirmDelete, id]);

  useDialogFocus(dialogRef, isOpen, () => {
    if (confirmDelete) setConfirmDelete(false);
    else if (!isSubmitting) onClose();
  });

  if (!mounted) return null;

  const setValue = <K extends keyof RegistryForm>(key: K, value: RegistryForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name?.trim() || !form.licensee?.trim() || !form.district) return;
    setIsSubmitting(true);
    setError('');
    const registry: RegistryForm = {
      ...form,
      name: form.name.trim(),
      licensee: form.licensee.trim(),
      type: String(form.type || '').trim(),
      address: form.address?.trim(),
      phone: form.phone?.trim(),
    };
    try {
      await onSave(mode === 'create' ? { ...registry, fiscalYear, assessmentStatus: 'ยังไม่ประเมิน' } : registry);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setIsSubmitting(false);
    }
  };

  const remove = async () => {
    if (!clinic || !onDelete) return;
    setIsSubmitting(true);
    setError('');
    try {
      await onDelete(clinic);
      onClose();
    } catch (err) {
      setConfirmDelete(false);
      setError(err instanceof Error ? err.message : 'ลบไม่สำเร็จ');
    } finally {
      setIsSubmitting(false);
    }
  };

  const title = mode === 'create' ? 'เพิ่มคลินิกใหม่' : 'แก้ไขข้อมูลคลินิก';

  return createPortal(
    <div className={`t-backdrop fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-5 ${stateClass}`} role="presentation">
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className={`t-modal relative flex max-h-[96dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] bg-white shadow-2xl sm:max-h-[92vh] sm:max-w-2xl sm:rounded-[1.75rem] ${stateClass}`}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 id={`${id}-title`} className="font-display text-lg font-bold text-slate-950">{title}</h2>
          <button type="button" onClick={onClose} disabled={isSubmitting} className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="ปิด">
            <i className="fa-solid fa-xmark text-lg" aria-hidden="true"></i>
          </button>
        </header>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
            <div>
              <label htmlFor={`${id}-name`} className={labelClass}>ชื่อสถานพยาบาล *</label>
              <input id={`${id}-name`} aria-label="ชื่อสถานพยาบาล" className={fieldClass} value={form.name || ''} onChange={(e) => setValue('name', e.target.value)} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${id}-district`} className={labelClass}>อำเภอ *</label>
                <select id={`${id}-district`} aria-label="อำเภอ" className={fieldClass} value={form.district} onChange={(e) => setValue('district', e.target.value as DistrictName)}>
                  {SATUN_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-type`} className={labelClass}>ประเภทคลินิก *</label>
                <input id={`${id}-type`} aria-label="ประเภทคลินิก" list={`${id}-types`} className={fieldClass} value={form.type || ''} onChange={(e) => setValue('type', e.target.value)} required />
                <datalist id={`${id}-types`}>{CLINIC_TYPES.map((type) => <option key={type} value={type} />)}</datalist>
              </div>
              <div>
                <label htmlFor={`${id}-licensee`} className={labelClass}>ผู้รับอนุญาต *</label>
                <input id={`${id}-licensee`} aria-label="ผู้รับอนุญาต" className={fieldClass} value={form.licensee || ''} onChange={(e) => setValue('licensee', e.target.value)} required />
              </div>
              <div>
                <label htmlFor={`${id}-phone`} className={labelClass}>โทรศัพท์</label>
                <input id={`${id}-phone`} aria-label="โทรศัพท์" className={fieldClass} value={form.phone || ''} onChange={(e) => setValue('phone', e.target.value)} inputMode="tel" />
              </div>
              <div>
                <label htmlFor={`${id}-business`} className={labelClass}>สถานะกิจการ</label>
                <select id={`${id}-business`} aria-label="สถานะกิจการ" className={fieldClass} value={form.businessStatus || 'เปิดดำเนินการ'} onChange={(e) => setValue('businessStatus', e.target.value)}>
                  <option value="เปิดดำเนินการ">เปิดดำเนินการ</option>
                  <option value="พักใช้">พักใช้</option>
                  <option value="ปิดกิจการ">ปิดกิจการ</option>
                </select>
              </div>
              {form.businessStatus !== 'เปิดดำเนินการ' && (
                <div>
                  <label htmlFor={`${id}-business-note`} className={labelClass}>เหตุผล</label>
                  <input id={`${id}-business-note`} aria-label="หมายเหตุสถานะกิจการ" className={fieldClass} value={form.businessStatusNote || ''} onChange={(e) => setValue('businessStatusNote', e.target.value)} />
                </div>
              )}
            </div>

            <details className="group rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-1 open:pb-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-slate-700">
                ที่อยู่และพิกัด
                <i className="fa-solid fa-chevron-down text-xs text-slate-400 transition-transform group-open:-scale-y-100" aria-hidden="true"></i>
              </summary>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor={`${id}-address`} className={labelClass}>ที่อยู่</label>
                  <input id={`${id}-address`} aria-label="ที่อยู่" className={fieldClass} value={form.address || ''} onChange={(e) => setValue('address', e.target.value)} />
                </div>
                <div>
                  <label htmlFor={`${id}-lat`} className={labelClass}>ละติจูด</label>
                  <input id={`${id}-lat`} aria-label="ละติจูด" className={fieldClass} type="number" step="any" value={form.latitude ?? ''} onChange={(e) => setValue('latitude', e.target.value === '' ? null : Number(e.target.value))} />
                </div>
                <div>
                  <label htmlFor={`${id}-lng`} className={labelClass}>ลองจิจูด</label>
                  <input id={`${id}-lng`} aria-label="ลองจิจูด" className={fieldClass} type="number" step="any" value={form.longitude ?? ''} onChange={(e) => setValue('longitude', e.target.value === '' ? null : Number(e.target.value))} />
                </div>
              </div>
            </details>

            {mode === 'create' && (
              <p className="text-xs text-slate-500">{`คลินิกใหม่จะเริ่มที่สถานะ “ยังไม่ประเมิน” ของปีงบ ${fiscalYear} บันทึกผลได้จากปุ่ม “บันทึกผล” ในรายการ`}</p>
            )}

            {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</p>}
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center">
            {mode === 'edit' && onDelete && (
              <button type="button" onClick={() => setConfirmDelete(true)} disabled={isSubmitting} className="min-h-11 rounded-xl px-3 text-sm font-bold text-rose-700 hover:bg-rose-50 sm:mr-auto">ลบคลินิกนี้</button>
            )}
            <button type="button" onClick={onClose} disabled={isSubmitting} className="min-h-11 rounded-xl border border-slate-200 px-5 text-sm font-bold text-slate-600 hover:bg-slate-50 sm:ml-auto">ยกเลิก</button>
            <button type="submit" disabled={isSubmitting} className="min-h-11 rounded-xl bg-slate-950 px-6 text-sm font-bold text-white shadow-lg shadow-slate-950/15 hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60">
              {isSubmitting ? 'กำลังบันทึก…' : mode === 'create' ? 'เพิ่มคลินิก' : 'บันทึกการเปลี่ยนแปลง'}
            </button>
          </footer>
        </form>

        {confirmDelete && clinic && (
          <div className="t-fade-in absolute inset-0 z-10 flex items-end justify-center bg-slate-950/40 p-4 sm:items-center">
            <div role="alertdialog" aria-modal="true" aria-labelledby={`${id}-delete-title`} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
              <h3 id={`${id}-delete-title`} className="font-display text-base font-bold text-slate-950">{`ลบ ${clinic.name} ออกจากรายการ?`}</h3>
              <p className="mt-2 text-sm text-slate-600">คลินิกจะไม่แสดงในระบบอีก แต่ประวัติการประเมินและประวัติการแก้ไขยังเก็บไว้</p>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button id={`${id}-delete-cancel`} type="button" onClick={() => setConfirmDelete(false)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50">ไม่ลบ</button>
                <button type="button" onClick={() => void remove()} disabled={isSubmitting} className="min-h-11 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700">ยืนยันลบ</button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
};
