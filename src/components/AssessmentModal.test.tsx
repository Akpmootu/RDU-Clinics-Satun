// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssessmentModal } from './AssessmentModal';
import { Clinic } from '../types';

const clinic = (over: Partial<Clinic>): Clinic => ({
  id: 'STN-เมือง-2', no: 2, district: 'เมือง', name: 'คลินิกเวชกรรมนายแพทย์ธีระ', type: 'คลินิกเวชกรรม',
  licensee: 'นพ.ธีระ', fiscalYear: 2570, assessmentStatus: 'ยังไม่ประเมิน', assessmentLevel: null,
  passCriteria: 'รอการประเมิน', version: 'v1', ...over,
});

const clinics = [
  clinic({}),
  clinic({ id: 'STN-ละงู-1', district: 'ละงู', name: 'คลินิกหมอวิภา', licensee: 'พญ.วิภา' }),
];

const baseProps = {
  isOpen: true,
  onClose: vi.fn(),
  clinics,
  fiscalYear: 2570,
  currentFiscalYear: 2570,
  recorderName: 'เจ้าหน้าที่ทดสอบ',
};

describe('AssessmentModal', () => {
  it('saves only assessment fields for the selected fiscal year', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(clinics[0]);
    render(<AssessmentModal {...baseProps} clinic={clinics[0]} lockClinic onSave={onSave} />);

    expect(screen.getByRole('dialog', { name: /บันทึกผลประเมิน/ })).toHaveTextContent('ปีงบ 2570');
    await user.click(screen.getByRole('radio', { name: /ประเมินแล้ว/ }));
    await user.click(screen.getByRole('radio', { name: /ระดับ 3/ }));
    await user.type(screen.getByLabelText('หมายเหตุ'), 'มีป้าย RDU');
    await user.click(screen.getByRole('button', { name: 'บันทึก' }));

    expect(onSave).toHaveBeenCalledOnce();
    const [savedClinic, patch] = onSave.mock.calls[0];
    expect(savedClinic.id).toBe('STN-เมือง-2');
    expect(Object.keys(patch).sort()).toEqual(['assessmentDate', 'assessmentLevel', 'assessmentStatus', 'fiscalYear', 'remarks']);
    expect(patch).toMatchObject({ fiscalYear: 2570, assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 3, remarks: 'มีป้าย RDU' });
    expect(patch.assessmentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('asks for confirmation with old and new results before changing a past year', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(clinics[0]);
    const past = clinic({ fiscalYear: 2569, assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 2, passCriteria: 'ผ่าน' });
    render(<AssessmentModal {...baseProps} clinics={[past]} clinic={past} lockClinic fiscalYear={2569} onSave={onSave} />);

    expect(screen.getByText(/ปีงบ 2569 ไม่ใช่ปีปัจจุบัน/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /^รอประเมิน/ }));
    await user.click(screen.getByRole('button', { name: 'บันทึก' }));

    const confirm = screen.getByRole('alertdialog');
    expect(confirm).toHaveTextContent('ปี 2569');
    expect(confirm).toHaveTextContent('ระดับ 2 ผ่าน → รอประเมิน');
    expect(onSave).not.toHaveBeenCalled();

    await user.click(within(confirm).getByRole('button', { name: 'กลับไปแก้' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'บันทึก' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'ยืนยันแก้ผลปี 2569' }));
    expect(onSave).toHaveBeenCalledWith(past, expect.objectContaining({ fiscalYear: 2569, assessmentStatus: 'รอประเมิน', assessmentLevel: null }));
  });

  it('requires a level when the clinic is assessed', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<AssessmentModal {...baseProps} clinic={clinics[0]} lockClinic onSave={onSave} />);

    await user.click(screen.getByRole('radio', { name: /ประเมินแล้ว/ }));
    await user.click(screen.getByRole('button', { name: 'บันทึก' }));

    expect(screen.getByText('เลือกระดับผลประเมิน')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows the signed-in recorder and has no PIN or free-text recorder field', () => {
    render(<AssessmentModal {...baseProps} clinic={clinics[0]} lockClinic onSave={vi.fn()} />);
    expect(screen.getByText(/บันทึกโดย/)).toHaveTextContent('เจ้าหน้าที่ทดสอบ');
    expect(screen.queryByText(/PIN/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/ชื่อผู้บันทึก/)).not.toBeInTheDocument();
  });

  it('finds a clinic by typing part of its name or licensee', async () => {
    const user = userEvent.setup();
    render(<AssessmentModal {...baseProps} clinic={null} onSave={vi.fn()} />);

    const search = screen.getByRole('combobox', { name: 'คลินิก' });
    await user.type(search, 'วิภา');
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(1);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByTestId('selected-clinic')).toHaveTextContent('คลินิกหมอวิภา');
  });

  it('shows the previous year result for context', () => {
    render(
      <AssessmentModal
        {...baseProps}
        clinic={clinics[0]}
        lockClinic
        previousResults={{ 'STN-เมือง-2': { fiscalYear: 2569, assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 2 } }}
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByTestId('selected-clinic')).toHaveTextContent('ผลปี 2569: ระดับ 2 ผ่าน');
  });

  it('offers save-and-next and moves to the next clinic without closing', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(clinics[0]);
    const onClose = vi.fn();
    const getNextClinic = vi.fn().mockReturnValue(clinics[1]);
    render(<AssessmentModal {...baseProps} onClose={onClose} clinic={clinics[0]} lockClinic onSave={onSave} getNextClinic={getNextClinic} />);

    await user.click(screen.getByRole('radio', { name: /^รอประเมิน/ }));
    await user.click(screen.getByRole('button', { name: 'บันทึกและไปรายถัดไป' }));

    expect(onSave).toHaveBeenCalledOnce();
    expect(getNextClinic).toHaveBeenCalledWith('STN-เมือง-2');
    expect(onClose).not.toHaveBeenCalled();
    expect(await screen.findByTestId('selected-clinic')).toHaveTextContent('คลินิกหมอวิภา');
  });
});
