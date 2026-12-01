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

/** A clinic counts as recorded for the year once any status other than "not assessed" is saved. */
export function recordedThisYear(clinic: Pick<Clinic, 'assessmentStatus'>): boolean {
  return clinic.assessmentStatus !== 'ยังไม่ประเมิน';
}
