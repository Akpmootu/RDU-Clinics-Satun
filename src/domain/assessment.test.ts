// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { assessmentChangeNeedsConfirmation, currentFiscalYearFromPeriods, formatAssessmentResult, recordedThisYear } from './assessment';

describe('formatAssessmentResult', () => {
  it('describes assessed levels with pass/fail and other statuses verbatim', () => {
    expect(formatAssessmentResult('ประเมินแล้ว', 2)).toBe('ระดับ 2 ผ่าน');
    expect(formatAssessmentResult('ประเมินแล้ว', 1)).toBe('ระดับ 1 ไม่ผ่าน');
    expect(formatAssessmentResult('รอประเมิน', null)).toBe('รอประเมิน');
    expect(formatAssessmentResult('ยังไม่ประเมิน', null)).toBe('ยังไม่ประเมิน');
  });
});

describe('assessmentChangeNeedsConfirmation', () => {
  const assessed = { status: 'ประเมินแล้ว' as const, level: 2 };
  const pending = { status: 'รอประเมิน' as const, level: null };

  it('asks before saving into a year that is not the current fiscal year', () => {
    expect(assessmentChangeNeedsConfirmation({ fiscalYear: 2569, currentFiscalYear: 2570, before: pending, after: pending })).toBe(true);
  });

  it('asks before replacing an assessed result in the current year', () => {
    expect(assessmentChangeNeedsConfirmation({ fiscalYear: 2570, currentFiscalYear: 2570, before: assessed, after: pending })).toBe(true);
    expect(assessmentChangeNeedsConfirmation({ fiscalYear: 2570, currentFiscalYear: 2570, before: assessed, after: { status: 'ประเมินแล้ว', level: 3 } })).toBe(true);
  });

  it('saves directly when recording a new result in the current year', () => {
    expect(assessmentChangeNeedsConfirmation({ fiscalYear: 2570, currentFiscalYear: 2570, before: pending, after: assessed })).toBe(false);
    expect(assessmentChangeNeedsConfirmation({ fiscalYear: 2570, currentFiscalYear: 2570, before: assessed, after: assessed })).toBe(false);
  });
});

describe('currentFiscalYearFromPeriods', () => {
  const periods = [
    { fiscalYear: 2569, startDate: '2025-10-01', endDate: '2026-09-30' },
    { fiscalYear: 2570, startDate: '2026-10-01', endDate: '2027-09-30' },
  ];

  it('uses the period that covers today in Satun time', () => {
    expect(currentFiscalYearFromPeriods(periods, new Date('2026-09-30T17:30:00Z'))).toBe(2570);
    expect(currentFiscalYearFromPeriods(periods, new Date('2026-09-30T16:30:00Z'))).toBe(2569);
  });

  it('falls back to the Thai fiscal year of the date when no period covers it', () => {
    expect(currentFiscalYearFromPeriods([], new Date('2026-12-01T03:00:00Z'))).toBe(2570);
    expect(currentFiscalYearFromPeriods([], new Date('2026-05-01T03:00:00Z'))).toBe(2569);
  });
});

describe('recordedThisYear', () => {
  it('counts a clinic as recorded once it has any status other than not assessed', () => {
    expect(recordedThisYear({ assessmentStatus: 'ประเมินแล้ว' })).toBe(true);
    expect(recordedThisYear({ assessmentStatus: 'รอประเมิน' })).toBe(true);
    expect(recordedThisYear({ assessmentStatus: 'ยังไม่ประเมิน' })).toBe(false);
  });
});
