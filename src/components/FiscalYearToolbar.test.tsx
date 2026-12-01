// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FiscalYearToolbar } from './FiscalYearToolbar';

describe('FiscalYearToolbar', () => {
  const props = { year: 2570, years: [2569, 2570], busy: false, onSelect: vi.fn().mockResolvedValue(undefined), onCreate: vi.fn().mockResolvedValue(undefined) };
  it('allows a reader to select an existing year', async () => {
    render(<FiscalYearToolbar {...props} canAdd={false} />);
    expect(screen.queryByRole('button', { name: 'เพิ่มปีงบประมาณ' })).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('ปีงบประมาณ'), '2569');
    expect(props.onSelect).toHaveBeenCalledWith(2569);
  });
  it('checks duplicates and saves a new year from the keyboard', async () => {
    const user = userEvent.setup();
    render(<FiscalYearToolbar {...props} canAdd />);
    await user.click(screen.getByRole('button', { name: 'เพิ่มปีงบประมาณ' }));
    const input = screen.getByLabelText('ปีงบประมาณใหม่');
    expect(input).toHaveFocus();
    await user.clear(input);
    await user.type(input, '2570{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('มีปีงบประมาณนี้แล้ว');
    await user.clear(input);
    await user.type(input, '2571{Enter}');
    expect(props.onCreate).toHaveBeenCalledWith(2571);
  });
});
