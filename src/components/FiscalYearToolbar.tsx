import { useRef, useState } from 'react';

interface FiscalYearToolbarProps {
  year: number;
  years: number[];
  busy: boolean;
  canAdd: boolean;
  onSelect: (year: number) => Promise<void>;
  onCreate: (year: number) => Promise<void>;
}

export function FiscalYearToolbar({ year, years, busy, canAdd, onSelect, onCreate }: FiscalYearToolbarProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const addButton = useRef<HTMLButtonElement>(null);
  const closeForm = () => {
    setDraft(null);
    setMessage('');
    requestAnimationFrame(() => addButton.current?.focus());
  };
  const control = 'min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-60';
  return (
    <section aria-label="รอบประเมิน" className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-slate-800 sm:px-5">
      <label className="flex items-center gap-3 text-sm font-bold">
        ปีงบประมาณ
        <select className={control} value={year} disabled={busy || saving} onChange={event => {
          setMessage('');
          void onSelect(Number(event.target.value)).catch(error => setMessage(error.message));
        }}>
          {years.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      {canAdd && (draft === null ?
        <button ref={addButton} type="button" className={control} disabled={busy} onClick={() => {
          setMessage('');
          setDraft(String(Math.max(year, ...years) + 1));
        }}>เพิ่มปีงบประมาณ</button> :
        <form className="flex flex-wrap items-center gap-2" onSubmit={async event => {
          event.preventDefault();
          const value = Number(draft);
          if (years.includes(value)) { setMessage('มีปีงบประมาณนี้แล้ว'); return; }
          setSaving(true);
          setMessage('');
          try { await onCreate(value); closeForm(); }
          catch (error) { setMessage(error instanceof Error ? error.message : 'เพิ่มปีงบประมาณไม่สำเร็จ'); }
          finally { setSaving(false); }
        }}>
          <label className="flex items-center gap-2 text-sm">ปีใหม่ (พ.ศ.)
            <input autoFocus required aria-label="ปีงบประมาณใหม่" className={control + ' w-24'} type="number" min="2400" max="3000" step="1" value={draft}
              disabled={saving} onChange={event => setDraft(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') closeForm(); }} />
          </label>
          <button className={control + ' font-bold text-emerald-800'} disabled={saving || busy}>{saving ? 'กำลังเพิ่มปี…' : 'บันทึกปี'}</button>
          <button type="button" className={control} disabled={saving} onClick={closeForm}>ยกเลิก</button>
        </form>
      )}
      {message && <p role="alert" className="w-full text-sm text-red-700">{message}</p>}
    </section>
  );
}
