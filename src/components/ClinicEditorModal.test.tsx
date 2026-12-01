// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClinicEditorModal } from './ClinicEditorModal';
import { Clinic } from '../types';

const baseProps = {
  isOpen: true,
  mode: 'create' as const,
  clinic: null,
  fiscalYear: 2570,
  onClose: vi.fn(),
};

const existing: Clinic = {
  id: 'STN-เมือง-1', no: 1, district: 'เมือง', name: 'คลินิกเดิม', type: 'คลินิกเวชกรรม',
  licensee: 'นายทดสอบ', fiscalYear: 2570, assessmentStatus: 'ประเมินแล้ว', assessmentLevel: 2,
  passCriteria: 'ผ่าน', remarks: '', version: 'v1',
};

describe('ClinicEditorModal', () => {
  it('creates a clinic with registry fields and a blank result for the selected year', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<ClinicEditorModal {...baseProps} onSave={onSave} />);

    expect(screen.getByRole('dialog', { name: 'เพิ่มคลินิกใหม่' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('ชื่อสถานพยาบาล'), 'คลินิกทดสอบสตูล');
    await user.selectOptions(screen.getByLabelText('อำเภอ'), 'ละงู');
    await user.type(screen.getByLabelText('ผู้รับอนุญาต'), 'นายทดสอบ ระบบดี');
    await user.type(screen.getByLabelText('โทรศัพท์'), '074123456');
    await user.click(screen.getByRole('button', { name: 'เพิ่มคลินิก' }));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      name: 'คลินิกทดสอบสตูล', district: 'ละงู', licensee: 'นายทดสอบ ระบบดี', phone: '074123456',
      fiscalYear: 2570, assessmentStatus: 'ยังไม่ประเมิน',
    }));
  });

  it('edits clinic details only, without assessment fields or technical wording', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<ClinicEditorModal {...baseProps} mode="edit" clinic={existing} onSave={onSave} />);

    const dialog = screen.getByRole('dialog', { name: 'แก้ไขข้อมูลคลินิก' });
    expect(dialog).not.toHaveTextContent(/ClinicRegistry|Assessments|clinicId/);
    expect(screen.queryByLabelText('สถานะประเมิน')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('ระดับผลประเมิน')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('โทรศัพท์'));
    await user.type(screen.getByLabelText('โทรศัพท์'), '074000111');
    await user.click(screen.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' }));

    const payload = onSave.mock.calls[0][0];
    expect(payload).toMatchObject({ phone: '074000111', name: 'คลินิกเดิม' });
    expect(payload).not.toHaveProperty('assessmentStatus');
    expect(payload).not.toHaveProperty('assessmentLevel');
  });

  it('deletes only after confirming inside the form', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<ClinicEditorModal {...baseProps} mode="edit" clinic={existing} onSave={vi.fn()} onDelete={onDelete} />);

    await user.click(screen.getByRole('button', { name: 'ลบคลินิกนี้' }));
    const confirm = screen.getByRole('alertdialog');
    expect(confirm).toHaveTextContent('คลินิกเดิม');
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(within(confirm).getByRole('button', { name: 'ยืนยันลบ' }));
    expect(onDelete).toHaveBeenCalledWith(existing);
  });

  it('keeps address and coordinates in a collapsed section', () => {
    render(<ClinicEditorModal {...baseProps} mode="edit" clinic={existing} onSave={vi.fn()} />);
    const details = screen.getByText('ที่อยู่และพิกัด').closest('details');
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute('open');
    expect(within(details as HTMLElement).getByLabelText('ที่อยู่')).toBeInTheDocument();
  });

  it('restores focus to the trigger after Escape', async () => {
    const user = userEvent.setup();
    const trigger = document.createElement('button');
    trigger.textContent = 'เปิด editor';
    document.body.appendChild(trigger);
    trigger.focus();
    const onClose = vi.fn();
    const { rerender } = render(<ClinicEditorModal {...baseProps} onClose={onClose} onSave={vi.fn()} />);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
    rerender(<ClinicEditorModal {...baseProps} isOpen={false} onClose={onClose} onSave={vi.fn()} />);
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
