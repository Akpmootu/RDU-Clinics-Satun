import React, { useId, useMemo, useState } from 'react';
import { Clinic } from '../types';

interface ClinicComboboxProps {
  clinics: Clinic[];
  onSelect: (clinic: Clinic) => void;
  autoFocus?: boolean;
}

const MAX_RESULTS = 40;

function matches(clinic: Clinic, query: string) {
  const text = `${clinic.name} ${clinic.licensee} ${clinic.district} ${clinic.id}`.toLowerCase();
  return query.split(/\s+/).filter(Boolean).every((part) => text.includes(part));
}

/** Searchable clinic picker following the ARIA combobox + listbox pattern. */
export function ClinicCombobox({ clinics, onSelect, autoFocus }: ClinicComboboxProps) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? clinics.filter((clinic) => matches(clinic, q)) : clinics).slice(0, MAX_RESULTS);
  }, [clinics, query]);

  const choose = (clinic: Clinic) => {
    onSelect(clinic);
    setQuery('');
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((current) => Math.min(results.length - 1, current + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => Math.max(0, current - 1));
    } else if (event.key === 'Enter') {
      if (open && results[active]) {
        event.preventDefault();
        choose(results[active]);
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="text-xs font-bold text-slate-600">คลินิก</label>
      <div className="relative mt-1">
        <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400" aria-hidden="true"></i>
        <input
          id={`${id}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
          data-autofocus={autoFocus ? '' : undefined}
          autoComplete="off"
          value={query}
          placeholder="พิมพ์ชื่อคลินิก ผู้รับอนุญาต หรืออำเภอ"
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
          className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
        />
      </div>
      {open && (
        <ul id={listId} role="listbox" aria-label="ผลการค้นหาคลินิก" className="t-fade-in absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl shadow-slate-900/10">
          {results.length === 0 && <li className="px-4 py-3 text-sm text-slate-500" role="presentation">ไม่พบคลินิกที่ตรงกับ “{query}”</li>}
          {results.map((clinic, index) => (
            <li
              key={clinic.id}
              id={`${id}-opt-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => { event.preventDefault(); choose(clinic); }}
              onMouseEnter={() => setActive(index)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm ${index === active ? 'bg-emerald-50' : ''}`}
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-slate-900">{clinic.name}</span>
                <span className="block truncate text-xs text-slate-500">อ.{clinic.district} · {clinic.licensee}</span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${clinic.assessmentStatus === 'ประเมินแล้ว' ? 'bg-emerald-100 text-emerald-800' : clinic.assessmentStatus === 'รอประเมิน' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                {clinic.assessmentStatus === 'ประเมินแล้ว' && clinic.assessmentLevel ? `ระดับ ${clinic.assessmentLevel}` : clinic.assessmentStatus}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
