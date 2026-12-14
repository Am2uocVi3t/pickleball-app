'use client';

import React, { useState, useMemo } from 'react';
import {
  PlusCircle,
  Sparkles,
  AlertCircle,
  Calendar,
  DollarSign,
  Trash2,
  Pencil,
  Check,
  X,
  Split,
  ChevronDown,
  ChevronUp,
  ListOrdered,
} from 'lucide-react';
import { Match } from '@/lib/types';
import {
  parseMultipleMatches,
  splitCombinedText,
} from '@/lib/calculations';

interface MatchInputFormProps {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  matches: Match[];
  onAddMatch: (newMatch: Omit<Match, 'id' | 'created_at'>) => Promise<void>;
  onAddMatches?: (newMatches: Omit<Match, 'id' | 'created_at'>[]) => Promise<void>;
  onDeleteMatch: (id: string) => Promise<void>;
  onEditMatch: (id: string, updated: Partial<Match>) => Promise<void>;
  playerList: string[];
}

export const MatchInputForm: React.FC<MatchInputFormProps> = ({
  selectedDate,
  setSelectedDate,
  matches,
  onAddMatch,
  onAddMatches,
  onDeleteMatch,
  onEditMatch,
  playerList,
}) => {
  const [winnerTeam, setWinnerTeam] = useState('');
  const [loserTeam, setLoserTeam] = useState('');
  const [isShutout, setIsShutout] = useState(false);
  const [customPrice, setCustomPrice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editWinner, setEditWinner] = useState('');
  const [editLoser, setEditLoser] = useState('');
  const [showPreviewList, setShowPreviewList] = useState(true);

  // Phân tích thời gian thực từ input để nhận diện nhiều trận đấu
  const parsedPreview = useMemo(() => {
    if (!winnerTeam.trim() && !loserTeam.trim()) return null;
    const priceNum = customPrice.trim() ? parseInt(customPrice.replace(/\D/g, ''), 10) : -1;
    return parseMultipleMatches(winnerTeam, loserTeam, {
      selectedDate,
      defaultCustomPrice: isNaN(priceNum) ? -1 : priceNum,
      defaultIsShutout: isShutout,
      playerList,
    });
  }, [winnerTeam, loserTeam, selectedDate, customPrice, isShutout, playerList]);

  const handleSmartPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (!text) return;
    const split = splitCombinedText(text);
    if (split) {
      e.preventDefault();
      setWinnerTeam(split.winnerStr);
      setLoserTeam(split.loserStr);
      setSuccessMsg('Đã tự động nhận diện danh sách Thắng & Thua từ nội dung bạn vừa dán!');
      setTimeout(() => setSuccessMsg(null), 4000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!winnerTeam.trim() || !loserTeam.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ tên Đội thắng và Đội thua!');
      return;
    }

    const priceNum = customPrice.trim() ? parseInt(customPrice.replace(/\D/g, ''), 10) : -1;
    const parsed = parseMultipleMatches(winnerTeam, loserTeam, {
      selectedDate,
      defaultCustomPrice: isNaN(priceNum) ? -1 : priceNum,
      defaultIsShutout: isShutout,
      playerList,
    });

    if (parsed.error) {
      setErrorMsg(parsed.error);
      return;
    }

    if (parsed.matches.length === 0) {
      setErrorMsg('Không tìm thấy trận đấu hợp lệ để lưu.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      if (onAddMatches) {
        await onAddMatches(parsed.matches);
      } else {
        for (const m of parsed.matches) {
          await onAddMatch(m);
        }
      }
      setWinnerTeam('');
      setLoserTeam('');
      setIsShutout(false);
      setCustomPrice('');
      setSuccessMsg(`Đã lưu thành công ${parsed.matches.length} trận đấu!`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch {
      setErrorMsg('Có lỗi xảy ra khi lưu trận đấu.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const addPlayerTag = (target: 'winner' | 'loser', name: string) => {
    if (target === 'winner') {
      setWinnerTeam((prev) => (prev.trim() ? `${prev.trim()} ${name}` : name));
    } else {
      setLoserTeam((prev) => (prev.trim() ? `${prev.trim()} ${name}` : name));
    }
  };

  const startEdit = (m: Match) => {
    setEditingId(m.id);
    setEditWinner(m.winner_team);
    setEditLoser(m.loser_team);
  };

  const saveEdit = async (id: string) => {
    if (!editWinner.trim() || !editLoser.trim()) return;
    await onEditMatch(id, { winner_team: editWinner.trim(), loser_team: editLoser.trim() });
    setEditingId(null);
  };

  // Tách một trận đã lưu trước đó nếu nó chứa dấu phẩy (bị gộp thành 1 trận do lỗi cũ)
  const handleSplitExistingMatch = async (m: Match) => {
    const parsed = parseMultipleMatches(m.winner_team, m.loser_team, {
      selectedDate: m.match_date,
      defaultCustomPrice: m.custom_price,
      defaultIsShutout: m.is_shutout,
      playerList,
    });

    if (parsed.matches.length > 1) {
      if (window.confirm(`Bạn có muốn tách trận gộp này thành ${parsed.matches.length} trận riêng biệt không?`)) {
        try {
          await onDeleteMatch(m.id);
          if (onAddMatches) {
            await onAddMatches(parsed.matches);
          } else {
            for (const item of parsed.matches) {
              await onAddMatch(item);
            }
          }
          setSuccessMsg(`Đã tách thành công ${parsed.matches.length} trận đấu riêng biệt!`);
          setTimeout(() => setSuccessMsg(null), 4000);
        } catch {
          setErrorMsg('Lỗi khi tách trận đấu đã lưu.');
        }
      }
    } else {
      setErrorMsg('Không thể tách trận này vì không tìm thấy danh sách nhiều trận.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Form Card */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 mb-4" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg" style={{ color: 'var(--text-secondary)' }}>
              <PlusCircle className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Ghi nhận trận đấu</h2>
              <p className="text-base" style={{ color: 'var(--text-muted)' }}>
                Hỗ trợ 1 trận hoặc nhiều trận (tách bằng dấu phẩy)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
            <input
              aria-label="Ngày thi đấu" type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-base outline-none cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        {/* Thông báo thành công / lỗi */}
        {successMsg && (
          <div className="flex items-center gap-2 p-3 mb-4 text-base rounded-md animate-fade-in" style={{ background: 'var(--accent-green-bg)', color: 'var(--accent-green)', border: '1px solid color-mix(in srgb, var(--accent-green) 30%, transparent)' }}>
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 mb-4 text-base rounded-md animate-fade-in" style={{ background: 'var(--accent-red-bg)', color: 'var(--accent-red)', border: '1px solid color-mix(in srgb, var(--accent-red) 30%, transparent)' }}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {/* Đội Thắng */}
            <div className="space-y-2 p-3 sm:p-3.5 rounded-md" style={{ background: 'var(--bg-input)' }}>
              <label className="team-field-label" style={{ color: 'var(--accent-green)' }}>
                <span>Đội thắng</span>
                <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>
                  Nhiều trận cách nhau bởi dấu phẩy (,)
                </span>
              </label>
              <input
                type="text"
                id="winner-team" aria-label="Đội thắng" placeholder="VD: Mạnh Thành, Mạnh Ty"
                value={winnerTeam}
                onChange={(e) => setWinnerTeam(e.target.value)}
                onPaste={handleSmartPaste}
                className="input-field"
                style={{ borderColor: 'color-mix(in srgb, var(--accent-green) 40%, transparent)' }}
              />
              {playerList.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-sm flex items-center gap-0.5" style={{ color: 'var(--text-muted)' }}>
                    Thêm nhanh:
                  </span>
                  {playerList.map((p) => (
                    <button
                      type="button"
                      key={`w-${p}`}
                      onClick={() => addPlayerTag('winner', p)}
                      className="player-pick"
                    >
                      +{p}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setWinnerTeam((prev) => (prev.trim() ? `${prev.trim()}, ` : ''))}
                    className="player-pick player-pick-new"
                    style={{ color: 'var(--accent-green)' }}
                    title="Thêm dấu phẩy ngăn cách trận tiếp theo"
                  >
                    + Trận mới (,)
                  </button>
                </div>
              )}
            </div>

            {/* Đội Thua */}
            <div className="space-y-2 p-3 sm:p-3.5 rounded-md" style={{ background: 'var(--bg-input)' }}>
              <label className="team-field-label" style={{ color: 'var(--accent-red)' }}>
                <span>Đội thua</span>
                <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>
                  Nhiều trận cách nhau bởi dấu phẩy (,)
                </span>
              </label>
              <input
                type="text"
                id="loser-team" aria-label="Đội thua" placeholder="VD: Hạnh Ty, HùngE Hạnh"
                value={loserTeam}
                onChange={(e) => setLoserTeam(e.target.value)}
                onPaste={handleSmartPaste}
                className="input-field"
                style={{ borderColor: 'color-mix(in srgb, var(--accent-red) 40%, transparent)' }}
              />
              {playerList.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-sm flex items-center gap-0.5" style={{ color: 'var(--text-muted)' }}>
                    Thêm nhanh:
                  </span>
                  {playerList.map((p) => (
                    <button
                      type="button"
                      key={`l-${p}`}
                      onClick={() => addPlayerTag('loser', p)}
                      className="player-pick"
                    >
                      +{p}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setLoserTeam((prev) => (prev.trim() ? `${prev.trim()}, ` : ''))}
                    className="player-pick player-pick-new"
                    style={{ color: 'var(--accent-red)' }}
                    title="Thêm dấu phẩy ngăn cách trận tiếp theo"
                  >
                    + Trận mới (,)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Ăn trắng & Giá riêng */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-md" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
            <label className="flex items-center gap-2.5 cursor-pointer select-none text-base">
              <input type="checkbox" checked={isShutout} onChange={(e) => setIsShutout(e.target.checked)} className="w-4 h-4 rounded cursor-pointer accent-emerald-500" />
              <span className="font-semibold" style={{ color: 'var(--accent-amber)' }}>Ăn trắng (thu gấp đôi)</span>
            </label>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-base whitespace-nowrap flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                <DollarSign className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
                Giá riêng:
              </span>
              <input type="number" aria-label="Giá riêng mỗi người" placeholder="Trống = 5k/người" step="1000" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} className="input-field !w-32 sm:!w-36" />
            </div>
          </div>

          {/* Live Preview khi nhập nhiều trận (có dấu phẩy) */}
          {parsedPreview && parsedPreview.isMultiple && parsedPreview.matches.length > 0 && (
            <div className="p-3 rounded-md border animate-fade-in" style={{ background: 'var(--bg-input)', borderColor: 'var(--accent-green)' }}>
              <div className="flex items-center justify-between cursor-pointer" onClick={() => setShowPreviewList(!showPreviewList)}>
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded-md" style={{ color: 'var(--text-secondary)' }}>
                    <ListOrdered className="w-4 h-4" />
                  </span>
                  <span className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                    Tự động nhận diện <strong style={{ color: 'var(--accent-green)' }}>{parsedPreview.count} trận đấu</strong> theo dấu phẩy
                  </span>
                </div>
                <button type="button" className="text-base flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                  {showPreviewList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {showPreviewList && (
                <div className="mt-2.5 pt-2 border-t space-y-1.5 text-base" style={{ borderColor: 'var(--border-color)' }}>
                  {parsedPreview.matches.map((m, idx) => (
                    <div key={idx} className="flex items-center justify-between p-1.5 rounded-lg text-sm" style={{ background: 'var(--bg-card)' }}>
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-medium text-sm w-5 text-center shrink-0" style={{ color: 'var(--text-muted)' }}>#{idx + 1}</span>
                        <span className="font-semibold" style={{ color: 'var(--accent-green)' }}>{m.winner_team}</span>
                        <span style={{ color: 'var(--text-muted)' }}>thắng</span>
                        <span className="font-semibold" style={{ color: 'var(--accent-red)' }}>{m.loser_team}</span>
                      </div>
                      <span className="text-sm shrink-0 font-medium" style={{ color: 'var(--text-muted)' }}>
                        {m.custom_price > 0 ? `${m.custom_price.toLocaleString('vi-VN')}đ` : '5k'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Cảnh báo nếu số trận không khớp */}
          {parsedPreview && parsedPreview.error && winnerTeam.trim() && loserTeam.trim() && (
            <div className="p-3 rounded-md border text-base flex items-center gap-2" style={{ background: 'var(--accent-amber-bg)', borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}>
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{parsedPreview.error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || Boolean(parsedPreview?.error && winnerTeam.trim() && loserTeam.trim())}
            className="btn-primary w-full !py-3 !text-base"
          >
            {isSubmitting
              ? 'Đang lưu...'
              : parsedPreview && parsedPreview.isMultiple && parsedPreview.matches.length > 0
              ? `Lưu ${parsedPreview.count} Trận Đấu Này`
              : 'Lưu kết quả trận đấu'}
          </button>
        </form>
      </div>

      {/* Danh sách trận trong ngày — có nút Sửa, Xóa và Tách Trận Gộp */}
      {matches.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold" style={{ color: 'var(--text-muted)' }}>
              Trận đã lưu ngày này ({matches.length})
            </h3>
          </div>
          <div className="space-y-2">
            {matches.map((m, idx) => {
              const hasMultipleCommas = m.winner_team.includes(',') && m.loser_team.includes(',');
              const isEditing = editingId === m.id;

              return (
                <div
                  key={m.id || idx}
                  className="p-2.5 sm:p-3 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-base animate-fade-in"
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}
                >
                  {isEditing ? (
                    /* Edit mode */
                    <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                      <span className="font-medium shrink-0" style={{ color: 'var(--text-muted)' }}>#{idx + 1}</span>
                      <input value={editWinner} onChange={(e) => setEditWinner(e.target.value)} className="input-field !text-base flex-1" style={{ borderColor: 'color-mix(in srgb, var(--accent-green) 50%, transparent)' }} />
                      <span style={{ color: 'var(--text-muted)' }}>vs</span>
                      <input value={editLoser} onChange={(e) => setEditLoser(e.target.value)} className="input-field !text-base flex-1" style={{ borderColor: 'color-mix(in srgb, var(--accent-red) 50%, transparent)' }} />
                      <div className="flex gap-1 shrink-0">
                        <button onClick={() => saveEdit(m.id)} className="p-1.5 rounded-lg" style={{ color: 'var(--text-secondary)' }} title="Lưu">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setEditingId(null)} className="p-1.5 rounded-lg" style={{ background: 'var(--accent-red-bg)', color: 'var(--accent-red)' }} title="Hủy">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Display mode */
                    <>
                      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
                        <span className="font-medium shrink-0" style={{ color: 'var(--text-muted)' }}>#{idx + 1}</span>
                        <span className="font-semibold break-all" style={{ color: 'var(--accent-green)' }}>{m.winner_team}</span>
                        <span style={{ color: 'var(--text-muted)' }}>thắng</span>
                        <span className="font-semibold break-all" style={{ color: 'var(--accent-red)' }}>{m.loser_team}</span>
                        {m.is_shutout && <span className="badge-shutout">Ăn trắng</span>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                          {m.custom_price > 0 ? `${m.custom_price.toLocaleString('vi-VN')}đ` : '5k'}
                        </span>

                        {/* Nút tách trận nếu trận này trước đó bị lưu gộp với dấu phẩy */}
                        {hasMultipleCommas && (
                          <button
                            type="button"
                            onClick={() => handleSplitExistingMatch(m)}
                            className="px-2 py-1 rounded-lg text-sm font-bold flex items-center gap-1 transition cursor-pointer hover:scale-105"
                            style={{ background: 'var(--accent-amber-bg)', color: 'var(--accent-amber)', border: '1px solid currentColor' }}
                            title="Tách trận gộp này thành các trận riêng biệt"
                          >
                            <Split className="w-3 h-3" />
                            Tách trận gộp
                          </button>
                        )}

                        <button onClick={() => startEdit(m)} className="p-1.5 rounded-lg transition" style={{ color: 'var(--text-muted)' }} title="Sửa trận">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => onDeleteMatch(m.id)} className="p-1.5 rounded-lg transition" style={{ color: 'var(--accent-red)' }} title="Xóa trận">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
