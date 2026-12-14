'use client';

import { Trophy, CircleDollarSign, ListPlus, Sun, Moon } from 'lucide-react';
import { useTheme } from './ThemeProvider';
import { useClubAccess } from './ClubAccess';

interface HeaderProps {
  activeTab: 'matches' | 'stats' | 'funds';
  setActiveTab: (tab: 'matches' | 'stats' | 'funds') => void;
}

export function Header({ activeTab, setActiveTab }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const { canEdit } = useClubAccess();
  const tabs = [
    { key: 'matches' as const, label: canEdit ? 'Nhập trận' : 'Trận đấu', icon: ListPlus },
    { key: 'stats' as const, label: 'Thống kê', icon: Trophy },
    { key: 'funds' as const, label: 'Quỹ nhóm', icon: CircleDollarSign },
  ];
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="club-brand"><h1>CLB Pickleball</h1><p>Trận đấu & quỹ nhóm</p></div>
        <nav aria-label="Điều hướng chính" className="main-nav">
          {tabs.map(({ key, label, icon: Icon }) => <button key={key} type="button" onClick={() => setActiveTab(key)} aria-current={activeTab === key ? 'page' : undefined}><Icon size={20} aria-hidden="true" /><span>{label}</span></button>)}
        </nav>
        <button type="button" className="theme-toggle" onClick={toggleTheme} title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'} aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}>
          {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
