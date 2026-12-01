// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LandingPage } from './LandingPage';
import { ProvincialKpiHeader } from './ProvincialKpiHeader';
import { calculateSummaries } from '../services/api';
import { Clinic } from '../types';

const clinic = (no: number, over: Partial<Clinic> = {}): Clinic => ({
  id: `STN-เมือง-${no}`, no, district: 'เมือง', name: `คลินิก ${no}`, type: 'คลินิกเวชกรรม', licensee: 'x',
  assessmentStatus: 'ยังไม่ประเมิน', assessmentLevel: null, passCriteria: 'รอการประเมิน', ...over,
});

const emptyYear = calculateSummaries([clinic(1), clinic(2), clinic(3), clinic(4)]);
const lastYear = calculateSummaries([
  clinic(1, { assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 2, passCriteria: 'ผ่าน' }),
  clinic(2, { assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 1, passCriteria: 'ไม่ผ่าน' }),
  clinic(3),
  clinic(4),
]);

describe('LandingPage', () => {
  it('shows last year results instead of a bare 0% while the new round has no results', () => {
    render(
      <LandingPage fiscalYear={2570} summary={emptyYear} previousSummary={lastYear} previousYear={2569}
        userRole="user" onNavigateToDashboard={vi.fn()} onOpenAdminLogin={vi.fn()} />,
    );
    expect(screen.getByText('ปีงบ 2570 เริ่มรอบประเมินแล้ว · ประเมินแล้ว 0/4 แห่ง')).toBeInTheDocument();
    expect(screen.getByText('ผลล่าสุด ปีงบ 2569')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'ผ่านเกณฑ์ RDU ร้อยละ 25' })).toBeInTheDocument();
  });

  it('drops repeated explore links and English labels', () => {
    render(<LandingPage fiscalYear={2570} summary={lastYear} userRole="user" onNavigateToDashboard={vi.fn()} onOpenAdminLogin={vi.fn()} />);
    expect(screen.queryAllByRole('button', { name: /สำรวจข้อมูล/ })).toHaveLength(0);
    expect(screen.queryByText(/Provincial snapshot/i)).not.toBeInTheDocument();
  });
});

describe('ProvincialKpiHeader', () => {
  const props = {
    fiscalYear: 2570,
    summary: lastYear,
    selectedDistrict: 'ทั้งหมด' as const,
    setSelectedDistrict: vi.fn(),
    tvMode: false,
    onOpenUpdateModal: vi.fn(),
    onNavigateToClinics: vi.fn(),
    onNavigateToAnalytics: vi.fn(),
  };

  it('keeps the hero to one heading and shows the record button to admins only', () => {
    const { rerender } = render(<ProvincialKpiHeader {...props} canRecord={false} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('ภาพรวมจังหวัดสตูล ปีงบ 2570');
    expect(screen.queryByText(/RDU Clinic Performance/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /บันทึกผลประเมิน/ })).not.toBeInTheDocument();

    rerender(<ProvincialKpiHeader {...props} canRecord />);
    expect(screen.getByRole('button', { name: /บันทึกผลประเมิน/ })).toBeInTheDocument();
  });
});
