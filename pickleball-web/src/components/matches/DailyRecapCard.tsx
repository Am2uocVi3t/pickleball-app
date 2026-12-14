'use client';

import React, { useState } from 'react';
import { Camera, Copy, Check, Calendar, Flame, AlertCircle, Pencil, Trash2, X, Save, Split } from 'lucide-react';
import { Match } from '@/lib/types';
import { useClubAccess } from '@/components/common/ClubAccess';
import { exportElementAsImage } from '@/lib/image-exporter';
import { calculateMatchFees, DEFAULT_FEE_PER_PLAYER, parseMultipleMatches } from '@/lib/calculations';

interface DailyRecapCardProps {
  selectedDate: string;
  matches: Match[];
  clubName?: string;
  onEditMatch: (id: string, updated: Partial<Match>) => Promise<void>;
  onDeleteMatch: (id: string) => Promise<void>;
  onAddMatches?: (newMatches: Omit<Match, 'id' | 'created_at'>[]) => Promise<void>;
  playerList?: string[];
}

export const DailyRecapCard: React.FC<DailyRecapCardProps> = ({
  selectedDate,
  matches,
  clubName = 'CLB PICKLEBALL',
  onEditMatch,
  onDeleteMatch,
  onAddMatches,
  playerList,
}) => {
  const { canEdit } = useClubAccess();
  const [exporting, setExporting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editW, setEditW] = useState('');
  const [editL, setEditL] = useState('');

  // Format date as dd/mm/yyyy
  const formattedDate = React.useMemo(() => {
    const parts = selectedDate.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : selectedDate;
  }, [selectedDate]);

  const totalDailyPenalty = React.useMemo(() => {
    return matches.reduce((acc, match) => {
      const fees = calculateMatchFees(match);
      return acc + Object.values(fees).reduce((s, item) => s + (item.fee > 0 ? item.fee : 0), 0);
    }, 0);
  }, [matches]);

  const handleExport = async (copy = false) => {
    setEditingId(null); // exit edit mode before screenshot
    setExporting(true);
    await new Promise((r) => setTimeout(r, 100)); // let re-render
    const result = await exportElementAsImage('daily-recap-card', {
      filename: `Pickleball-${formattedDate.replace(/\//g, '-')}.png`,
      copyToClipboard: copy,
    });
    setToastMsg(result.message);
    setExporting(false);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const startEdit = (m: Match) => {
    setEditingId(m.id);
    setEditW(m.winner_team);
    setEditL(m.loser_team);
  };

  const saveEdit = async () => {
    if (!editingId || !editW.trim() || !editL.trim()) return;
    await onEditMatch(editingId, { winner_team: editW.trim(), loser_team: editL.trim() });
    setEditingId(null);
  };

  const handleSplitExistingMatch = async (m: Match) => {
    const parsed = parseMultipleMatches(m.winner_team, m.loser_team, {
      selectedDate: m.match_date,
      defaultCustomPrice: m.custom_price,
      defaultIsShutout: m.is_shutout,
      playerList,
    });

    if (parsed.matches.length > 1) {
      if (window.confirm(`Bạn có muốn tách trận gộp này thành ${parsed.matches.length} trận riêng biệt không?`)) {
        await onDeleteMatch(m.id);
        if (onAddMatches) {
          await onAddMatches(parsed.matches);
        }
        setToastMsg(`Đã tách thành công ${parsed.matches.length} trận riêng biệt!`);
        setTimeout(() => setToastMsg(null), 4000);
      }
    }
  };

  return (
    <div className="space-y-3">
      {toastMsg && (
        <div className="flex items-center gap-2 p-3 text-base rounded-md animate-fade-in" style={{ background: 'var(--accent-green-bg)', color: 'var(--accent-green)', border: '1px solid color-mix(in srgb, var(--accent-green) 30%, transparent)' }}>
          <Check className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Nút Export */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-base font-medium" style={{ color: 'var(--text-muted)' }}>Thẻ ảnh gửi nhóm:</span>
        <div className="flex items-center gap-2">
          <button onClick={() => handleExport(true)} disabled={exporting || matches.length === 0} className="btn-secondary !text-sm flex items-center gap-1.5">
            <Copy className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
            Copy ảnh
          </button>
          <button onClick={() => handleExport(false)} disabled={exporting || matches.length === 0} className="btn-primary !text-sm !py-1.5 flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" />
            {exporting ? 'Đang tạo...' : 'Lưu ảnh'}
          </button>
        </div>
      </div>

      {/* === THẺ RECAP CHỤP ẢNH (FULL WIDTH, KHÔNG TRUNCATE TÊN) === */}
      <div
        id="daily-recap-card"
        className="p-4 sm:p-5 rounded-lg card-lg relative overflow-hidden"
        style={{ background: 'var(--recap-export-bg)' }}
      >
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 mb-3" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-2.5">
            
            <div>
              <h2 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>{clubName}</h2>
              <p className="text-base font-semibold flex items-center gap-1" style={{ color: 'var(--accent-green)' }}>
                <Calendar className="w-3 h-3" />
                Tổng kết ngày {formattedDate}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-sm uppercase tracking-wider block" style={{ color: 'var(--text-muted)' }}>Thu trận thua</span>
            <span className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--accent-amber)' }}>
              {totalDailyPenalty.toLocaleString('vi-VN')} đ
            </span>
          </div>
        </div>

        {/* Card Body */}
        {matches.length === 0 ? (
          <div className="py-8 text-center text-base flex flex-col items-center gap-2" style={{ color: 'var(--text-muted)' }}>
            <AlertCircle className="w-6 h-6" />
            <span>Chưa có trận đấu nào cho ngày này.</span>
          </div>
        ) : (
          <div className="space-y-2">
            {matches.map((match, idx) => {
              const isShutout = match.is_shutout || match.loser_team.includes('(');
              const isEditing = canEdit && editingId === match.id;

              return (
                <div
                  key={match.id || idx}
                  className="p-2.5 sm:p-3 rounded-md text-base"
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}
                >
                  {isEditing ? (
                    /* Edit mode inside recap */
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input value={editW} onChange={(e) => setEditW(e.target.value)} className="input-field !text-base" placeholder="Đội thắng" />
                        <input value={editL} onChange={(e) => setEditL(e.target.value)} className="input-field !text-base" placeholder="Đội thua" />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button onClick={saveEdit} className="p-1.5 rounded-lg" style={{ background: 'var(--accent-green-bg)', color: 'var(--accent-green)' }}><Save className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setEditingId(null)} className="p-1.5 rounded-lg" style={{ background: 'var(--accent-red-bg)', color: 'var(--accent-red)' }}><X className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  ) : (
                    /* Display mode — flex layout giữ Thắng/Thua + tên trên cùng dòng */
                    <div className="flex items-start gap-2">
                      {/* Số thứ tự */}
                      <span className="w-5 h-5 rounded-full flex items-center justify-center text-sm font-bold mt-0.5 shrink-0" style={{ background: 'var(--border-color)', color: 'var(--text-muted)' }}>
                        {idx + 1}
                      </span>

                      {/* Đội thắng & thua — mỗi đội nằm trên 1 dòng, badge + tên cùng hàng flex */}
                      <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 p-2 rounded-lg" style={{ background: 'var(--accent-green-bg)', border: '1px solid color-mix(in srgb, var(--accent-green) 25%, transparent)' }}>
                          <span className="text-sm font-bold px-1.5 py-0.5 rounded uppercase shrink-0 leading-tight" style={{ background: 'var(--accent-green)', color: '#0f172a' }}>Thắng</span>
                          <span className="font-semibold break-words" style={{ color: 'var(--accent-green)' }}>{match.winner_team}</span>
                        </div>
                        <div className="flex items-center gap-1.5 p-2 rounded-lg" style={{ background: 'var(--accent-red-bg)', border: '1px solid color-mix(in srgb, var(--accent-red) 25%, transparent)' }}>
                          <span className="text-sm font-bold px-1.5 py-0.5 rounded uppercase shrink-0 leading-tight" style={{ background: 'var(--accent-red)', color: 'white' }}>Thua</span>
                          <span className="font-semibold break-words" style={{ color: 'var(--accent-red)' }}>{match.loser_team}</span>
                        </div>
                      </div>

                      {/* Giá + Nút Edit/Delete */}
                      <div className="flex items-center gap-1 shrink-0 self-center">
                        {isShutout && <span className="badge-shutout">x2</span>}
                        <span className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>
                          {match.custom_price > 0 ? `${match.custom_price.toLocaleString('vi-VN')}đ` : '5k'}
                        </span>
                        {canEdit && onAddMatches && match.winner_team.includes(',') && match.loser_team.includes(',') && (
                          <button onClick={() => handleSplitExistingMatch(match)} className="p-1 rounded transition hover:scale-110" style={{ color: 'var(--accent-amber)' }} title="Tách trận gộp thành nhiều trận">
                            <Split className="w-3 h-3" />
                          </button>
                        )}
                        {canEdit && <><button onClick={() => startEdit(match)} className="p-1 rounded transition" style={{ color: 'var(--text-muted)' }} title="Sửa">
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button onClick={() => onDeleteMatch(match.id)} className="p-1 rounded transition" style={{ color: 'var(--accent-red)' }} title="Xóa">
                          <Trash2 className="w-3 h-3" />
                        </button></>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Card Footer */}
        <div className="mt-4 pt-3 flex items-center justify-between text-sm" style={{ borderTop: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
            CLB Pickleball
          </span>
          <span>{matches.length} trận hôm nay</span>
        </div>
      </div>
    </div>
  );
};
