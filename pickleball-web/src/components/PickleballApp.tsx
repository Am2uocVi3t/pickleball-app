'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Header } from '@/components/common/Header';
import { useClubAccess } from '@/components/common/ClubAccess';
import { MatchInputForm } from '@/components/matches/MatchInputForm';
import { DailyRecapCard } from '@/components/matches/DailyRecapCard';
import { StatsView } from '@/components/stats/StatsView';
import { FundView } from '@/components/funds/FundView';
import { Match, FundTransaction } from '@/lib/types';
import { supabase, isSupabaseConfigured, fetchAllRows } from '@/lib/supabase';
import { REAL_PLAYERS } from '@/lib/players';
import { parseExcelFile } from '@/lib/excel-importer';
import { DEFAULT_PLAYER_FEES } from '@/lib/calculations';
import { UserPlus, X, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { getLocalTodayStr } from '@/lib/date-utils';

function AppContent() {
  const { canEdit } = useClubAccess();
  const requireEdit = () => { if (!canEdit) throw new Error('Chỉ tài khoản được mời mới được chỉnh sửa.'); };
  const [activeTab, setActiveTab] = useState<'matches' | 'stats' | 'funds'>('matches');

  // Mặc định là ngày hôm nay theo giờ địa phương (tránh lệch timezone UTC)
  const [selectedDate, setSelectedDate] = useState(() => getLocalTodayStr());
  const [matches, setMatches] = useState<Match[]>([]);
  const [funds, setFunds] = useState<FundTransaction[]>([]);

  // === Quản lý danh sách VĐV & Mức phạt (Player List & Fees) ===
  const [playerList, setPlayerList] = useState<string[]>(REAL_PLAYERS);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [showPlayerManager, setShowPlayerManager] = useState(false);
  const [playerFees, setPlayerFees] = useState<{ [name: string]: number }>(DEFAULT_PLAYER_FEES);

  // Trạng thái Import / Sync
  const [isImporting, setIsImporting] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load player list & fees từ localStorage (hoặc fallback mặc định)
  useEffect(() => {
    try {
      const stored = localStorage.getItem('pb-players');
      if (stored && JSON.parse(stored).length > 0) {
        setPlayerList(JSON.parse(stored));
      } else {
        setPlayerList(REAL_PLAYERS);
      }
    } catch {
      setPlayerList(REAL_PLAYERS);
    }

    try {
      const storedFees = localStorage.getItem('pb-player-fees');
      if (storedFees) {
        setPlayerFees(JSON.parse(storedFees));
      } else {
        setPlayerFees(DEFAULT_PLAYER_FEES);
      }
    } catch {
      setPlayerFees(DEFAULT_PLAYER_FEES);
    }
  }, []);

  // Persist player list & fees
  useEffect(() => {
    localStorage.setItem('pb-players', JSON.stringify(playerList));
  }, [playerList]);

  const updatePlayerFee = (name: string, fee: number) => {
    setPlayerFees((prev) => {
      const updated = { ...prev, [name]: fee };
      localStorage.setItem('pb-player-fees', JSON.stringify(updated));
      return updated;
    });
    setStatusMessage(`Đã cập nhật mức phạt của ${name}: ${fee.toLocaleString('vi-VN')}đ`);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const setAllFeesTo5k = () => {
    const updated: { [name: string]: number } = {};
    playerList.forEach((p) => { updated[p] = 5000; });
    setPlayerFees(updated);
    localStorage.setItem('pb-player-fees', JSON.stringify(updated));
    setStatusMessage('Đã cập nhật mức phạt của TẤT CẢ vận động viên về 5.000đ!');
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const setHoangTo10k = () => {
    setPlayerFees((prev) => {
      const updated = { ...prev, 'Hoàng': 10000 };
      localStorage.setItem('pb-player-fees', JSON.stringify(updated));
      return updated;
    });
    setStatusMessage('Đã đặt mức phạt của Hoàng là 10.000đ (luật cũ)!');
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const addPlayer = () => {
    const name = newPlayerName.trim();
    if (name && !playerList.includes(name)) {
      setPlayerList((prev) => [...prev, name]);
      setPlayerFees((prev) => ({ ...prev, [name]: 5000 }));
      setNewPlayerName('');
    }
  };

  const removePlayer = (name: string) => {
    setPlayerList((prev) => prev.filter((p) => p !== name));
  };

  // Load data from Supabase if configured and available (tự động phân trang lấy sạch toàn bộ > 1000 records)
  const loadData = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setIsLoadingData(true);
    setDataError(null);
    try {
      const [md, fd] = await Promise.all([
        fetchAllRows<Match>('matches', 'match_date', false),
        fetchAllRows<FundTransaction>('funds', 'entry_date', false),
      ]);
      setMatches(md);
      setFunds(fd);
    } catch (err) {
      console.error('Lỗi tải dữ liệu Supabase:', err);
      setDataError('Không tải được dữ liệu mới nhất. Hãy kiểm tra kết nối và bấm Tải lại từ Supabase.');
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const todayMatches = useMemo(() => {
    const list = matches.filter((m) => m.match_date === selectedDate);
    // Sắp xếp các trận trong ngày theo thứ tự tạo tăng dần (#1, #2, #3...)
    return list.slice().sort((a, b) => {
      if (a.created_at && b.created_at) {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      return 0;
    });
  }, [matches, selectedDate]);

  // === CRUD: Matches ===
  const handleAddMatches = async (newMatches: Omit<Match, 'id' | 'created_at'>[]) => {
    requireEdit();
    if (!newMatches.length) return;
    const nowIso = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const payload = newMatches.map((m) => ({
        match_date: m.match_date,
        winner_team: m.winner_team,
        loser_team: m.loser_team,
        is_shutout: m.is_shutout,
        custom_price: m.custom_price,
        created_at: nowIso,
      }));
      const { data, error } = await supabase.from('matches').insert(payload).select();
      if (error) throw error;
      if (data && data.length > 0) {
        setMatches((prev) => [...prev, ...data]);
        return;
      }
    }
    const withIds: Match[] = newMatches.map((m, idx) => ({
      ...m,
      id: `local-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: nowIso,
    }));
    setMatches((prev) => [...prev, ...withIds]);
  };

  const handleAddMatch = async (newMatch: Omit<Match, 'id' | 'created_at'>) => {
    return handleAddMatches([newMatch]);
  };

  const handleDeleteMatch = async (id: string) => {
    requireEdit();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('matches').delete().eq('id', id);
      if (error) throw error;
    }
    setMatches((prev) => prev.filter((m) => m.id !== id));
  };

  const handleEditMatch = async (id: string, updated: Partial<Match>) => {
    requireEdit();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('matches').update(updated).eq('id', id);
      if (error) throw error;
    }
    setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, ...updated } : m)));
  };

  // === CRUD: Funds ===
  const handleAddTransaction = async (tx: Omit<FundTransaction, 'id' | 'created_at'>) => {
    requireEdit();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('funds').insert([tx]).select();
      if (error) throw error;
      if (data?.[0]) { setFunds((prev) => [data[0], ...prev]); return; }
    }
    setFunds((prev) => [{ ...tx, id: `fund-${Date.now()}` }, ...prev]);
  };

  const handleDeleteTransaction = async (id: string) => {
    requireEdit();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('funds').delete().eq('id', id);
      if (error) throw error;
    }
    setFunds((prev) => prev.filter((f) => f.id !== id));
  };

  // === Xử lý Upload file Excel trực tiếp ===
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    requireEdit();
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setStatusMessage('Đang đọc file Excel...');

    try {
      const parsed = await parseExcelFile(file);
      if (parsed.players.length > 0) setPlayerList(parsed.players);
      if (parsed.matches.length > 0) {
        setMatches(parsed.matches);
        setSelectedDate(parsed.matches[parsed.matches.length - 1].match_date);
      }
      if (parsed.funds.length > 0) setFunds(parsed.funds);

      setStatusMessage(`Đã nạp thành công ${parsed.totalMatches} trận, ${parsed.totalFunds} quỹ, ${parsed.players.length} VĐV từ Excel!`);
      setTimeout(() => setStatusMessage(null), 5000);
    } catch (err: any) {
      setStatusMessage(`Lỗi đọc file Excel: ${err?.message || err}`);
      setTimeout(() => setStatusMessage(null), 5000);
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };


  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="app-main flex-1">
        <section className="data-status-bar" aria-label="Dữ liệu câu lạc bộ">
          <div>
            <strong>{isLoadingData ? 'Đang tải dữ liệu…' : `${matches.length.toLocaleString('vi-VN')} trận · ${funds.length} khoản quỹ · ${playerList.length} VĐV`}</strong>
            <p>{dataError ? 'Chưa tải được dữ liệu mới nhất' : isSupabaseConfigured ? 'Dữ liệu câu lạc bộ · Supabase' : 'Dữ liệu trên thiết bị'}</p>
          </div>
          <details className="data-tools">
            <summary>Công cụ dữ liệu</summary>
            <div>
              {canEdit && <><input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx,.xls" className="hidden" />
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isImporting || isLoadingData}><FileSpreadsheet size={18} aria-hidden="true" /> Nhập từ Excel</button></>}
              {isSupabaseConfigured && <>
                <button type="button" onClick={loadData} disabled={isLoadingData || isImporting}><RefreshCw size={18} className={isLoadingData ? 'animate-spin' : ''} aria-hidden="true" /> Tải lại từ Supabase</button>
              </>}
            </div>
          </details>
        </section>

        {dataError && <p role="alert" className="mb-4 p-3 rounded-md" style={{ color: 'var(--accent-red)' }}>{dataError}</p>}

        {/* Thông báo tiến trình nếu có */}
        {statusMessage && (
          <div className="mb-4 p-3 rounded-md text-base font-semibold animate-fade-in flex items-center gap-2"
            style={{
              background: statusMessage.startsWith('Đã') ? 'var(--accent-green-bg)' : statusMessage.startsWith('Lỗi') ? 'var(--accent-red-bg)' : 'var(--accent-blue-bg)',
              color: statusMessage.startsWith('Đã') ? 'var(--accent-green)' : statusMessage.startsWith('Lỗi') ? 'var(--accent-red)' : 'var(--accent-blue)',
              border: '1px solid currentColor'
            }}>
            {statusMessage}
          </div>
        )}

        {/* ======================== TAB 1: NHẬP TRẬN ======================== */}
        {activeTab === 'matches' && (
          <div className="space-y-4 sm:space-y-6">
            {/* Quản lý danh sách VĐV */}
            {canEdit && <div className="card p-3 sm:p-4">
              <button onClick={() => setShowPlayerManager(!showPlayerManager)} className="player-manager-toggle" style={{ color: 'var(--text-secondary)' }}>
                <span className="flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
                  Danh sách vận động viên ({playerList.length} người)
                </span>
                <span style={{ color: 'var(--text-muted)' }}>{showPlayerManager ? 'Thu gọn' : 'Mở rộng'}</span>
              </button>

              {showPlayerManager && (
                <div className="mt-3 pt-3 space-y-3 animate-fade-in" style={{ borderTop: '1px solid var(--border-color)' }}>
                  {/* Preset cài đặt nhanh */}
                  <div className="flex items-center gap-2 flex-wrap text-base">
                    <span className="text-sm font-bold" style={{ color: 'var(--text-muted)' }}>Cài đặt nhanh mức phạt:</span>
                    <button
                      type="button"
                      onClick={setAllFeesTo5k}
                      className="px-2.5 py-1 rounded-lg font-bold text-sm transition hover:opacity-85"
                      style={{ background: 'var(--accent-green-bg)', color: 'var(--accent-green)', border: '1px solid currentColor' }}
                      title="Đặt mức phạt của tất cả thành viên là 5.000đ/trận"
                    >
                      Đặt tất cả 5.000đ
                    </button>
                    <button
                      type="button"
                      onClick={setHoangTo10k}
                      className="px-2.5 py-1 rounded-lg font-bold text-sm transition hover:opacity-85"
                      style={{ background: 'var(--accent-amber-bg)', color: 'var(--accent-amber)', border: '1px solid currentColor' }}
                      title="Đặt riêng Hoàng 10.000đ/trận (luật cũ)"
                    >
                      ⭐ Hoàng 10.000đ
                    </button>
                    <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
                      (Bấm vào nút giá trên từng người để đổi 5k ⇄ 10k)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Nhập tên VĐV mới..."
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                      className="input-field flex-1"
                    />
                    <button onClick={addPlayer} className="btn-primary !py-2 !px-4 !text-base whitespace-nowrap">+ Thêm</button>
                  </div>
                  {playerList.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {playerList.map((p) => {
                        const fee = playerFees[p] || 5000;
                        const is10k = fee === 10000;
                        return (
                          <span
                            key={p}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-base font-semibold"
                            style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                          >
                            <span>{p}</span>
                            <button
                              type="button"
                              onClick={() => updatePlayerFee(p, is10k ? 5000 : 10000)}
                              className="px-2 py-0.5 rounded-md text-sm font-extrabold transition cursor-pointer hover:scale-105"
                              style={{
                                background: is10k ? 'var(--accent-amber-bg)' : 'var(--accent-green-bg)',
                                color: is10k ? 'var(--accent-amber)' : 'var(--accent-green)',
                                border: '1px solid currentColor'
                              }}
                              title={`Nhấn để chuyển mức phạt của ${p} sang ${is10k ? '5.000đ' : '10.000đ'}`}
                            >
                              {fee.toLocaleString('vi-VN')}đ ⇄
                            </button>
                            <button
                              onClick={() => removePlayer(p)}
                              className="ml-0.5 p-0.5 rounded hover:bg-red-500/10 transition"
                              style={{ color: 'var(--accent-red)' }}
                              title={`Xóa ${p}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {playerList.length === 0 && <p className="text-base" style={{ color: 'var(--text-muted)' }}>Chưa có VĐV nào. Thêm tên để gợi ý nhanh khi nhập trận.</p>}
                </div>
              )}
            </div>}

            {/* Grid: Form + Recap Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
              {canEdit && <div className="lg:col-span-7">
                <MatchInputForm
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  matches={todayMatches}
                  onAddMatch={handleAddMatch}
                  onAddMatches={handleAddMatches}
                  onDeleteMatch={handleDeleteMatch}
                  onEditMatch={handleEditMatch}
                  playerList={playerList}
                />
              </div>}
              <div className={canEdit ? 'lg:col-span-5' : 'lg:col-span-12'}>
                {!canEdit && <label className="date-field mb-4">Ngày xem trận<input aria-label="Ngày xem trận" type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} /></label>}
                <DailyRecapCard
                  selectedDate={selectedDate}
                  matches={todayMatches}
                  onEditMatch={handleEditMatch}
                  onDeleteMatch={handleDeleteMatch}
                  onAddMatches={handleAddMatches}
                  playerList={playerList}
                />
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 2: THỐNG KÊ ======================== */}
        {activeTab === 'stats' && <StatsView matches={matches} funds={funds} playerFees={playerFees} />}

        {/* ======================== TAB 3: QUỸ NHÓM ======================== */}
        {activeTab === 'funds' && (
          <FundView funds={funds} matches={matches} onAddTransaction={handleAddTransaction} onDeleteTransaction={handleDeleteTransaction} />
        )}
      </main>

      <footer className="py-4 sm:py-6 text-center text-base" style={{ borderTop: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
        <p>© 2026 Pickleball Management Web Pro • CLB Pickleball</p>
      </footer>
    </div>
  );
}

export default function PickleballApp() {
  return <AppContent />;
}
