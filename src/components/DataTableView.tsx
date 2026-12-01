import React, { useEffect, useMemo, useState } from 'react';
import { AssessmentStatus, Clinic, DistrictName } from '../types';
import { SATUN_DISTRICTS } from '../data/initialData';
import { PreviousResult, formatAssessmentResult, recordedThisYear } from '../domain/assessment';

interface DataTableViewProps {
  clinics: Clinic[];
  selectedDistrict: DistrictName | 'ทั้งหมด';
  setSelectedDistrict: (district: DistrictName | 'ทั้งหมด') => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onSelectClinicToEdit: (clinic: Clinic) => void;
  onOpenAddNewClinic?: () => void;
  onEditClinic?: (clinic: Clinic) => void;
  /** Kept for compatibility; deleting now happens inside the clinic form. */
  onDeleteClinic?: (clinic: Clinic) => void;
  onRecordAssessment?: (clinic: Clinic) => void;
  /** Reports the filtered, sorted order so "save and next" can follow it. */
  onOrderChange?: (clinicIds: string[]) => void;
  userRole?: 'admin' | 'user';
  filterPreset?: 'all' | 'assessed' | 'passed' | 'pending';
  fiscalYear?: number;
  previousResults?: Record<string, PreviousResult>;
}

type QuickFilter = 'all' | 'unrecorded' | 'assessed';
const NOT_ASSESSED = 'ยังไม่มีผล';

const STATUS_BADGE: Record<AssessmentStatus, { className: string; icon: string }> = {
  'ประเมินแล้ว': { className: 'bg-emerald-100 text-emerald-800', icon: 'fa-circle-check text-emerald-600' },
  'รอประเมิน': { className: 'border border-amber-200 bg-amber-50 text-amber-800', icon: 'fa-hourglass-half text-amber-500' },
  'ยังไม่ประเมิน': { className: 'bg-slate-100 text-slate-600', icon: 'fa-circle text-slate-300' },
};

function StatusBadge({ clinic }: { clinic: Clinic }) {
  const badge = STATUS_BADGE[clinic.assessmentStatus] ?? STATUS_BADGE['ยังไม่ประเมิน'];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${badge.className}`}>
      <i className={`fa-solid ${badge.icon} text-[10px]`} aria-hidden="true"></i>
      {formatAssessmentResult(clinic.assessmentStatus, clinic.assessmentLevel)}
    </span>
  );
}

export const DataTableView: React.FC<DataTableViewProps> = ({
  clinics,
  selectedDistrict,
  setSelectedDistrict,
  searchTerm,
  setSearchTerm,
  onSelectClinicToEdit,
  onOpenAddNewClinic,
  onEditClinic,
  onRecordAssessment,
  onOrderChange,
  userRole = 'user',
  filterPreset = 'all',
  fiscalYear,
  previousResults = {},
}) => {
  const isAdmin = userRole === 'admin';
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [statusFilter, setStatusFilter] = useState<string>('ทั้งหมด');
  const [levelFilter, setLevelFilter] = useState<string>('ทั้งหมด');
  const [typeFilter, setTypeFilter] = useState<string>('ทั้งหมด');
  const [sortField, setSortField] = useState<keyof Clinic>('no');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  useEffect(() => {
    setQuickFilter(filterPreset === 'assessed' ? 'assessed' : 'all');
    setStatusFilter(filterPreset === 'pending' ? NOT_ASSESSED : 'ทั้งหมด');
    setLevelFilter(filterPreset === 'passed' ? '2+' : 'ทั้งหมด');
    setCurrentPage(1);
  }, [filterPreset]);

  const uniqueTypes = useMemo(() => Array.from(new Set(clinics.map((c) => c.type))), [clinics]);
  const recordedCount = useMemo(() => clinics.filter(recordedThisYear).length, [clinics]);

  const filteredClinics = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return clinics.filter((clinic) => {
      if (selectedDistrict !== 'ทั้งหมด' && clinic.district !== selectedDistrict) return false;
      if (quickFilter === 'unrecorded' && recordedThisYear(clinic)) return false;
      if (quickFilter === 'assessed' && clinic.assessmentStatus !== 'ประเมินแล้ว') return false;
      if (statusFilter === NOT_ASSESSED && clinic.assessmentStatus === 'ประเมินแล้ว') return false;
      if (statusFilter !== 'ทั้งหมด' && statusFilter !== NOT_ASSESSED && clinic.assessmentStatus !== statusFilter) return false;
      if (levelFilter !== 'ทั้งหมด') {
        if (levelFilter === 'null' && clinic.assessmentLevel !== null) return false;
        if (levelFilter === '2+' && (clinic.assessmentLevel === null || clinic.assessmentLevel < 2)) return false;
        if (['1', '2', '3'].includes(levelFilter) && clinic.assessmentLevel !== parseInt(levelFilter)) return false;
      }
      if (typeFilter !== 'ทั้งหมด' && clinic.type !== typeFilter) return false;
      if (term) {
        const haystack = `${clinic.name} ${clinic.licensee} ${clinic.district} ${clinic.type}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    }).sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (aVal === null || aVal === undefined) return sortDirection === 'asc' ? 1 : -1;
      if (bVal === null || bVal === undefined) return sortDirection === 'asc' ? -1 : 1;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal, 'th') : bVal.localeCompare(aVal, 'th');
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
      return 0;
    });
  }, [clinics, selectedDistrict, quickFilter, statusFilter, levelFilter, typeFilter, searchTerm, sortField, sortDirection]);

  const orderKey = filteredClinics.map((clinic) => clinic.id).join('|');
  useEffect(() => {
    onOrderChange?.(orderKey ? orderKey.split('|') : []);
  }, [orderKey, onOrderChange]);

  const totalItems = filteredClinics.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedClinics = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredClinics.slice(start, start + pageSize);
  }, [filteredClinics, currentPage, pageSize]);

  const handleSort = (field: keyof Clinic) => {
    if (sortField === field) setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    else { setSortField(field); setSortDirection('asc'); }
  };

  const resetFilters = () => {
    setSelectedDistrict('ทั้งหมด');
    setQuickFilter('all');
    setStatusFilter('ทั้งหมด');
    setLevelFilter('ทั้งหมด');
    setTypeFilter('ทั้งหมด');
    setSearchTerm('');
    setCurrentPage(1);
  };

  const exportCSV = () => {
    const headers = ['ลำดับ', 'อำเภอ', 'ชื่อสถานพยาบาล', 'ประเภท', 'ผู้รับอนุญาต', 'ปีงบประมาณ', 'สถานะ', 'ระดับผลประเมิน', 'เกณฑ์ผ่าน'];
    const rows = filteredClinics.map((c) => [
      c.no, c.district, `"${c.name}"`, `"${c.type}"`, `"${c.licensee}"`, c.fiscalYear ?? fiscalYear ?? '',
      c.assessmentStatus, c.assessmentLevel !== null ? `ระดับ ${c.assessmentLevel}` : '-', c.passCriteria,
    ]);
    const csvContent = '﻿' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `RDU_Satun_Clinics_${fiscalYear ?? ''}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const previousLine = (clinic: Clinic) => {
    const previous = previousResults[clinic.id];
    return previous ? `ปี ${previous.fiscalYear}: ${formatAssessmentResult(previous.assessmentStatus, previous.assessmentLevel)}` : '';
  };

  const renderActions = (clinic: Clinic, compact = false) => (
    isAdmin && onRecordAssessment ? (
      <div className="flex items-center gap-1.5">
        {onEditClinic && (
          <button
            type="button"
            onClick={() => onEditClinic(clinic)}
            className={`flex ${compact ? 'h-9 w-9' : 'h-11 w-11'} items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-800`}
            aria-label={`แก้ไขข้อมูลคลินิก ${clinic.name}`}
            title="แก้ไขข้อมูลคลินิก"
          >
            <i className="fa-solid fa-pen text-xs" aria-hidden="true"></i>
          </button>
        )}
        <button
          type="button"
          onClick={() => onRecordAssessment(clinic)}
          className={`flex ${compact ? 'min-h-9' : 'min-h-11'} items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700`}
          aria-label={`บันทึกผล ${clinic.name}`}
        >
          <i className="fa-solid fa-clipboard-check" aria-hidden="true"></i>
          <span>บันทึกผล</span>
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => onSelectClinicToEdit(clinic)}
        className={`flex ${compact ? 'min-h-9' : 'min-h-11'} items-center justify-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 transition hover:bg-emerald-600 hover:text-white`}
        aria-label={`ดูรายละเอียด ${clinic.name}`}
      >
        <span>ดูรายละเอียด</span>
        <i className="fa-solid fa-chevron-right text-[9px]" aria-hidden="true"></i>
      </button>
    )
  );

  const quickOptions: Array<{ value: QuickFilter; label: string; count: number }> = [
    { value: 'all', label: 'ทั้งหมด', count: clinics.length },
    { value: 'unrecorded', label: 'ยังไม่บันทึกปีนี้', count: clinics.length - recordedCount },
    { value: 'assessed', label: 'ประเมินแล้ว', count: clinics.filter((c) => c.assessmentStatus === 'ประเมินแล้ว').length },
  ];

  const selectClass = 'h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition focus:border-emerald-500 focus:bg-white focus:outline-none';
  const progressPct = clinics.length ? Math.round((recordedCount / clinics.length) * 100) : 0;

  return (
    <section className="space-y-4">
      <div className="space-y-4 rounded-[1.4rem] border border-slate-200/80 bg-white p-4 shadow-xs md:rounded-2xl">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-slate-900">รายชื่อคลินิกเอกชน จังหวัดสตูล</h3>
            <p className="text-xs text-slate-500">แสดง {totalItems} จาก {clinics.length} แห่ง</p>
          </div>
          <div className="flex gap-2 sm:items-center">
            {isAdmin && onOpenAddNewClinic && (
              <button type="button" onClick={onOpenAddNewClinic} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:flex-none">
                <i className="fa-solid fa-plus text-emerald-600" aria-hidden="true"></i>
                <span>เพิ่มคลินิก</span>
              </button>
            )}
            <button type="button" onClick={exportCSV} aria-label="ส่งออก CSV" className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
              <i className="fa-solid fa-file-csv text-sm text-emerald-600" aria-hidden="true"></i>
              <span className="hidden sm:inline">ส่งออก CSV</span>
            </button>
            <button type="button" onClick={() => window.print()} aria-label="พิมพ์รายงาน" className="no-print flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
              <i className="fa-solid fa-print text-sm text-slate-600" aria-hidden="true"></i>
              <span className="hidden sm:inline">พิมพ์รายงาน</span>
            </button>
          </div>
        </div>

        {isAdmin && fiscalYear && (
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <p className="font-bold text-slate-800">{`ปีงบ ${fiscalYear} บันทึกแล้ว ${recordedCount}/${clinics.length} แห่ง`}</p>
              <span className="text-xs font-bold text-emerald-700">{progressPct}%</span>
            </div>
            <div role="progressbar" aria-label={`ความคืบหน้าการบันทึกผลปีงบ ${fiscalYear}`} aria-valuemin={0} aria-valuemax={clinics.length} aria-valuenow={recordedCount} className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${progressPct}%` }}></div>
            </div>
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto scrollbar-none" role="group" aria-label="ตัวกรองด่วน">
          {quickOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={quickFilter === option.value}
              onClick={() => { setQuickFilter(option.value); setCurrentPage(1); }}
              className={`filter-chip min-h-11 ${quickFilter === option.value ? 'filter-chip-active' : ''}`}
            >
              {option.label}
              <span className="filter-chip-count">{option.count}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-2 gap-y-3 lg:grid-cols-4 lg:gap-3">
          <div>
            <label htmlFor="clinic-filter-district" className="mb-1 block text-xs font-semibold text-slate-600">อำเภอ</label>
            <select id="clinic-filter-district" value={selectedDistrict} onChange={(e) => { setSelectedDistrict(e.target.value as DistrictName | 'ทั้งหมด'); setCurrentPage(1); }} className={selectClass}>
              <option value="ทั้งหมด">ทุกอำเภอ</option>
              {SATUN_DISTRICTS.map((d) => <option key={d} value={d}>อำเภอ{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="clinic-filter-status" className="mb-1 block text-xs font-semibold text-slate-600">สถานะ</label>
            <select id="clinic-filter-status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }} className={selectClass}>
              <option value="ทั้งหมด">ทุกสถานะ</option>
              <option value="ประเมินแล้ว">ประเมินแล้ว</option>
              <option value={NOT_ASSESSED}>ยังไม่มีผล (รอ + ยังไม่ประเมิน)</option>
              <option value="รอประเมิน">รอประเมิน</option>
              <option value="ยังไม่ประเมิน">ยังไม่ประเมิน</option>
            </select>
          </div>
          <div>
            <label htmlFor="clinic-filter-level" className="mb-1 block text-xs font-semibold text-slate-600">ระดับ</label>
            <select id="clinic-filter-level" value={levelFilter} onChange={(e) => { setLevelFilter(e.target.value); setCurrentPage(1); }} className={selectClass}>
              <option value="ทั้งหมด">ทุกระดับ</option>
              <option value="2+">ผ่านเกณฑ์ (ระดับ 2 ขึ้นไป)</option>
              <option value="3">ระดับ 3</option>
              <option value="2">ระดับ 2</option>
              <option value="1">ระดับ 1</option>
              <option value="null">ยังไม่มีระดับ</option>
            </select>
          </div>
          <div>
            <label htmlFor="clinic-filter-type" className="mb-1 block text-xs font-semibold text-slate-600">ประเภท</label>
            <select id="clinic-filter-type" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }} className={selectClass}>
              <option value="ทั้งหมด">ทุกประเภท</option>
              {uniqueTypes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-[1.4rem] border-0 border-slate-200 bg-transparent shadow-none lg:rounded-2xl lg:border lg:bg-white lg:shadow-xs">
        {paginatedClinics.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center rounded-[1.4rem] border border-dashed border-slate-300 bg-white p-6 text-center lg:border-0">
            <p className="text-sm font-bold text-slate-700">{quickFilter === 'unrecorded' && clinics.length ? `บันทึกผลปีงบ ${fiscalYear ?? ''} ครบทุกคลินิกแล้ว` : 'ไม่พบคลินิกที่ตรงกับเงื่อนไข'}</p>
            <button type="button" onClick={resetFilters} className="mt-4 min-h-11 rounded-xl bg-emerald-50 px-4 text-xs font-bold text-emerald-700">ล้างตัวกรองทั้งหมด</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
              {paginatedClinics.map((clinic) => (
                <article key={clinic.id} className="rounded-[1.4rem] border border-slate-200 bg-white p-4 shadow-xs">
                  <button type="button" onClick={() => onSelectClinicToEdit(clinic)} className="block w-full text-left">
                    <span className="text-[11px] font-bold text-slate-500">อ.{clinic.district}</span>
                    <span className="mt-0.5 block text-sm font-extrabold leading-snug text-slate-900">{clinic.name}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">{clinic.type} · {clinic.licensee}</span>
                  </button>
                  <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="min-w-0 space-y-1">
                      <StatusBadge clinic={clinic} />
                      {previousLine(clinic) && <p className="text-[11px] text-slate-500">{previousLine(clinic)}</p>}
                    </div>
                    {renderActions(clinic)}
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="select-none border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                    {([['no', 'ลำดับ'], ['district', 'อำเภอ'], ['name', 'ชื่อสถานพยาบาล'], ['type', 'ประเภท'], ['assessmentStatus', fiscalYear ? `ผลปี ${fiscalYear}` : 'ผลประเมิน']] as Array<[keyof Clinic, string]>).map(([field, label]) => (
                      <th key={field} className="px-3.5 py-3" aria-sort={sortField === field ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}>
                        <button type="button" onClick={() => handleSort(field)} className="inline-flex min-h-9 items-center gap-1 hover:text-slate-900">
                          {label}<i className="fa-solid fa-sort text-[10px] text-slate-400" aria-hidden="true"></i>
                        </button>
                      </th>
                    ))}
                    <th className="px-3.5 py-3 text-right">{isAdmin ? 'จัดการ' : ''}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedClinics.map((clinic, index) => (
                    <tr key={clinic.id} className="transition-colors duration-150 hover:bg-slate-50/80">
                      <td className="px-3.5 py-3 text-center font-semibold text-slate-500">{(currentPage - 1) * pageSize + index + 1}</td>
                      <td className="whitespace-nowrap px-3.5 py-3"><span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{clinic.district}</span></td>
                      <td className="px-3.5 py-3">
                        <button type="button" onClick={() => onSelectClinicToEdit(clinic)} className="text-left font-bold text-slate-900 hover:text-emerald-700">{clinic.name}</button>
                        <div className="text-xs text-slate-500">{clinic.licensee}</div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{clinic.type}</td>
                      <td className="px-3.5 py-3">
                        <StatusBadge clinic={clinic} />
                        {previousLine(clinic) && <p className="mt-1 text-[11px] text-slate-500">{previousLine(clinic)}</p>}
                      </td>
                      <td className="px-3.5 py-3"><div className="flex justify-end">{renderActions(clinic, true)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="mt-3 flex flex-col items-center justify-between gap-3 rounded-[1.4rem] border border-slate-200 bg-white p-4 text-xs text-slate-600 sm:flex-row lg:mt-0 lg:rounded-none lg:border-x-0 lg:border-b-0 lg:bg-slate-50">
          <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:w-auto sm:justify-start">
            <label htmlFor="clinic-page-size">แถวต่อหน้า</label>
            <select id="clinic-page-size" value={pageSize} onChange={(e) => { setPageSize(parseInt(e.target.value)); setCurrentPage(1); }} className="h-10 rounded-lg border border-slate-200 bg-white px-2 focus:outline-none">
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="ml-2">แสดง {totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, totalItems)} จาก {totalItems}</span>
          </div>
          <div className="flex w-full items-center justify-center gap-1 sm:w-auto">
            <button type="button" onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40" aria-label="หน้าก่อนหน้า">
              <i className="fa-solid fa-chevron-left text-xs" aria-hidden="true"></i>
            </button>
            <span className="px-3 py-1 font-semibold text-slate-800">หน้า {currentPage} / {totalPages}</span>
            <button type="button" onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40" aria-label="หน้าถัดไป">
              <i className="fa-solid fa-chevron-right text-xs" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
