import { AssessmentStatus, Clinic } from '../types';

export interface AssessmentResult {
  status: AssessmentStatus;
  level: number | null;
}

export interface PreviousResult {
  fiscalYear: number;
  assessmentStatus: AssessmentStatus;
  assessmentLevel: number | null;
}

export interface AssessmentPatch {
  fiscalYear: number;
  assessmentStatus: AssessmentStatus;
  assessmentLevel: number | null;
  assessmentDate: string;
  remarks: string;
}

export interface FiscalPeriod {
  fiscalYear: number;
  startDate?: string;
  endDate?: string;
  targetPercentage?: number;
}

export function formatAssessmentResult(status: AssessmentStatus, level: number | null): string {
  if (status !== 'ประเมินแล้ว') return status;
  if (level === null) return 'ประเมินแล้ว';
  return `ระดับ ${level} ${level >= 2 ? 'ผ่าน' : 'ไม่ผ่าน'}`;
}

/** Saving into a closed year, or replacing an existing assessed result, must be confirmed first. */
export function assessmentChangeNeedsConfirmation(input: {
  fiscalYear: number;
  currentFiscalYear: number;
  before: AssessmentResult;
  after: AssessmentResult;
}): boolean {
  if (input.fiscalYear !== input.currentFiscalYear) return true;
  if (input.before.status !== 'ประเมินแล้ว') return false;
  return input.after.status !== 'ประเมินแล้ว' || input.after.level !== input.before.level;
}

export function todayInSatun(now = new Date()): string {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
}

/** Thai fiscal year (B.E.) whose period covers `now` in Satun time. */
export function currentFiscalYearFromPeriods(periods: FiscalPeriod[], now = new Date()): number {
  const today = todayInSatun(now);
  const active = periods.filter((period) => period.startDate && period.endDate && period.startDate <= today && today <= period.endDate);
  if (active.length) return Math.max(...active.map((period) => period.fiscalYear));
  const [year, month] = today.split('-').map(Number);
  return year + 543 + (month >= 10 ? 1 : 0);
}

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

/** '2026-10-01' → '1 ต.ค. 2569' */
export function formatThaiShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  return `${day} ${THAI_MONTHS[month - 1]} ${year + 543}`;
}

/** Thai fiscal year B.E. runs 1 Oct of the previous year to 30 Sep. */
export function fiscalYearRange(fiscalYear: number): { startDate: string; endDate: string } {
  return { startDate: `${fiscalYear - 544}-10-01`, endDate: `${fiscalYear - 543}-09-30` };
}

/** A clinic counts as recorded for the year once any status other than "not assessed" is saved. */
export function recordedThisYear(clinic: Pick<Clinic, 'assessmentStatus'>): boolean {
  return clinic.assessmentStatus !== 'ยังไม่ประเมิน';
}
