// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { FiscalYearManagerModal } from './FiscalYearManagerModal';
import { YearContextBanner } from './YearContextBanner';
import { DEFAULT_SETTINGS } from '../services/api';
import { AppUser } from '../types';

const admin: AppUser = { id: 'u1', emailOrId: 'admin@example.test', name: 'เจ้าหน้าที่ทดสอบ', provider: 'google', role: 'admin', status: 'active', createdAt: '' };

const headerProps = {
  fiscalYear: 2570,
  fiscalYears: [2569, 2570, 2571],
  onSelectYear: vi.fn().mockResolvedValue(undefined),
  sidebarOpen: false,
  setSidebarOpen: vi.fn(),
  searchTerm: '',
  setSearchTerm: vi.fn(),
  settings: DEFAULT_SETTINGS,
  userRole: 'admin' as const,
  currentUser: admin,
  pendingUsersCount: 0,
  onOpenAdminLogin: vi.fn(),
  onLogoutAdmin: vi.fn(),
  onOpenUserManagement: vi.fn(),
  activeTab: 'dashboard',
  setActiveTab: vi.fn(),
  lastSyncedAt: new Date('2026-12-01T02:41:00Z'),
};

describe('Header year selector', () => {
  it('switches the fiscal year from the header chip', async () => {
    const user = userEvent.setup();
    const onSelectYear = vi.fn().mockResolvedValue(undefined);
    render(<Header {...headerProps} onSelectYear={onSelectYear} />);

    const select = screen.getAllByRole('combobox', { name: 'ปีงบประมาณ' })[0];
    expect(select).toHaveValue('2570');
    await user.selectOptions(select, '2569');
    expect(onSelectYear).toHaveBeenCalledWith(2569);
  });

  it('shows when data was last updated instead of technical source names', () => {
    render(<Header {...headerProps} />);
    expect(screen.getAllByText('ข้อมูลล่าสุด 09:41').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Sheets Live/)).not.toBeInTheDocument();
  });
});

describe('YearContextBanner', () => {
  it('tells people they are viewing a past year and offers a way back', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<YearContextBanner fiscalYear={2569} currentFiscalYear={2570} onBackToCurrent={onBack} />);
    expect(screen.getByText('กำลังดูข้อมูลปีงบ 2569')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'กลับไปปีปัจจุบัน (2570)' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('stays hidden on the current year', () => {
    const { container } = render(<YearContextBanner fiscalYear={2570} currentFiscalYear={2570} onBackToCurrent={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('FiscalYearManagerModal', () => {
  const periods = [
    { fiscalYear: 2570, startDate: '2026-10-01', endDate: '2027-09-30', targetPercentage: 25 },
    { fiscalYear: 2569, startDate: '2025-10-01', endDate: '2026-09-30', targetPercentage: 25 },
  ];

  it('lists years with their periods and adds the next year', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<FiscalYearManagerModal isOpen onClose={vi.fn()} periods={periods} currentFiscalYear={2570} onCreate={onCreate} />);

    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(table).toHaveTextContent('1 ต.ค. 2569 – 30 ก.ย. 2570');
    expect(screen.getByLabelText('ปีงบประมาณใหม่')).toHaveValue(2571);
    expect(screen.getByText(/1 ต.ค. 2570 – 30 ก.ย. 2571/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'เพิ่มปี 2571' }));
    expect(onCreate).toHaveBeenCalledWith(2571);
  });

  it('blocks adding a year that already exists', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    render(<FiscalYearManagerModal isOpen onClose={vi.fn()} periods={periods} currentFiscalYear={2570} onCreate={onCreate} />);

    const input = screen.getByLabelText('ปีงบประมาณใหม่');
    await user.clear(input);
    await user.type(input, '2569');
    await user.click(screen.getByRole('button', { name: 'เพิ่มปี 2569' }));
    expect(screen.getByRole('alert')).toHaveTextContent('มีปีงบ 2569 อยู่แล้ว');
    expect(onCreate).not.toHaveBeenCalled();
  });
});

describe('Sidebar admin tools', () => {
  const sidebarProps = {
    isOpen: true,
    setIsOpen: vi.fn(),
    activeTab: 'dashboard',
    setActiveTab: vi.fn(),
    selectedDistrict: 'ทั้งหมด' as const,
    setSelectedDistrict: vi.fn(),
    totalClinicsCount: 97,
    passedCount: 10,
    currentUser: admin,
    pendingUsersCount: 0,
    tvMode: false,
    setTvMode: vi.fn(),
    onOpenAdminLogin: vi.fn(),
    onLogoutAdmin: vi.fn(),
    onOpenUserManagement: vi.fn(),
    onOpenAssessment: vi.fn(),
    onOpenFiscalYears: vi.fn(),
    lastSyncedAt: null,
  };

  it('groups admin work and drops obsolete tools', async () => {
    const user = userEvent.setup();
    const onOpenFiscalYears = vi.fn();
    render(<Sidebar {...sidebarProps} userRole="admin" onOpenFiscalYears={onOpenFiscalYears} />);

    expect(screen.getByRole('button', { name: /บันทึกผลประเมิน/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /จัดการปีงบประมาณ/ }));
    expect(onOpenFiscalYears).toHaveBeenCalled();
    expect(screen.queryByText('Google Apps Script')).not.toBeInTheDocument();
    expect(screen.queryByText('ตั้งค่าระบบ')).not.toBeInTheDocument();
  });

  it('hides admin tools from the public', () => {
    render(<Sidebar {...sidebarProps} userRole="user" currentUser={null} />);
    expect(screen.queryByRole('button', { name: /จัดการปีงบประมาณ/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /บันทึกผลประเมิน/ })).not.toBeInTheDocument();
  });
});
