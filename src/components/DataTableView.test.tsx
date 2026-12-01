// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTableView } from './DataTableView';
import { Clinic } from '../types';

const make = (no: number, over: Partial<Clinic>): Clinic => ({
  id: `STN-เมือง-${no}`, no, district: 'เมือง', name: `คลินิก ${no}`, type: 'คลินิกเวชกรรม', licensee: `ผู้รับอนุญาต ${no}`,
  fiscalYear: 2570, assessmentStatus: 'ยังไม่ประเมิน', assessmentLevel: null, passCriteria: 'รอการประเมิน', ...over,
});

const clinics = [
  make(1, { assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 2, passCriteria: 'ผ่าน' }),
  make(2, {}),
  make(3, {}),
];

const baseProps = {
  clinics,
  selectedDistrict: 'ทั้งหมด' as const,
  setSelectedDistrict: vi.fn(),
  searchTerm: '',
  setSearchTerm: vi.fn(),
  onSelectClinicToEdit: vi.fn(),
  fiscalYear: 2570,
};

describe('DataTableView', () => {
  it('shows recording progress for the selected year to admins', () => {
    render(<DataTableView {...baseProps} userRole="admin" onRecordAssessment={vi.fn()} />);
    expect(screen.getByText('ปีงบ 2570 บันทึกแล้ว 1/3 แห่ง')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  it('filters to clinics not yet recorded this year and reports the order', async () => {
    const user = userEvent.setup();
    const onOrderChange = vi.fn();
    render(<DataTableView {...baseProps} userRole="admin" onRecordAssessment={vi.fn()} onOrderChange={onOrderChange} />);

    await user.click(screen.getByRole('button', { name: /ยังไม่บันทึกปีนี้/ }));
    expect(screen.queryAllByText('คลินิก 1')).toHaveLength(0);
    expect(screen.getAllByText('คลินิก 2').length).toBeGreaterThan(0);
    expect(onOrderChange).toHaveBeenLastCalledWith(['STN-เมือง-2', 'STN-เมือง-3']);
  });

  it('gives admins a primary record button and a separate edit action, but no delete in rows', async () => {
    const user = userEvent.setup();
    const onRecordAssessment = vi.fn();
    const onEditClinic = vi.fn();
    render(<DataTableView {...baseProps} userRole="admin" onRecordAssessment={onRecordAssessment} onEditClinic={onEditClinic} onDeleteClinic={vi.fn()} />);

    expect(screen.queryAllByRole('button', { name: /^ลบ/ })).toHaveLength(0);
    await user.click(screen.getAllByRole('button', { name: 'บันทึกผล คลินิก 2' })[0]);
    expect(onRecordAssessment).toHaveBeenCalledWith(clinics[1]);
    await user.click(screen.getAllByRole('button', { name: 'แก้ไขข้อมูลคลินิก คลินิก 2' })[0]);
    expect(onEditClinic).toHaveBeenCalledWith(clinics[1]);
  });

  it('shows last year result next to this year', () => {
    render(
      <DataTableView
        {...baseProps}
        userRole="admin"
        onRecordAssessment={vi.fn()}
        previousResults={{ 'STN-เมือง-2': { fiscalYear: 2569, assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 2 } }}
      />,
    );
    expect(screen.getAllByText('ปี 2569: ระดับ 2 ผ่าน').length).toBeGreaterThan(0);
  });

  it('hides recording and editing from the public', () => {
    render(<DataTableView {...baseProps} userRole="user" onRecordAssessment={vi.fn()} onEditClinic={vi.fn()} />);
    expect(screen.queryAllByRole('button', { name: /^บันทึกผล/ })).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: /^แก้ไขข้อมูลคลินิก/ })).toHaveLength(0);
    expect(screen.queryByText(/บันทึกแล้ว \d+\/\d+/)).not.toBeInTheDocument();
  });
});
