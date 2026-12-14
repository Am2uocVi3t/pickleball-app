'use client';

import React, { useState, useMemo } from 'react';
import {
  CircleDollarSign, PlusCircle, TrendingDown, TrendingUp, Calendar,
  Trash2, AlertCircle, Wallet, Camera, Copy, Check, Flame, ChevronDown, ChevronUp,
  FileText, Filter, BookOpen, CreditCard,
} from 'lucide-react';
import { FundTransaction, Match } from '@/lib/types';
import { aggregatePlayerStats, DEFAULT_FEE_PER_PLAYER } from '@/lib/calculations';
import { exportElementAsImage } from '@/lib/image-exporter';
import { useTheme } from '@/components/common/ThemeProvider';
import { useClubAccess } from '@/components/common/ClubAccess';
import { ReportHeader } from '@/components/common/ReportHeader';
import {
  getLocalTodayStr,
  getFirstDayOfMonthStr,
  getLastDayOfMonthStr,
  getFirstDayOfPrevMonthStr,
  getLastDayOfPrevMonthStr,
  formatVNDate,
} from '@/lib/date-utils';

interface FundViewProps {
  funds: FundTransaction[];
  matches: Match[];
  onAddTransaction: (tx: Omit<FundTransaction, 'id' | 'created_at'>) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
}

const treasuryName = process.env.NEXT_PUBLIC_TREASURER_NAME || '';
const treasuryAccount = process.env.NEXT_PUBLIC_TREASURER_ACCOUNT || '';
const treasuryBank = process.env.NEXT_PUBLIC_TREASURER_BANK || '';
const treasuryQrPath = process.env.NEXT_PUBLIC_TREASURER_QR_PATH || '';

export const FundView: React.FC<FundViewProps> = ({ funds, matches, onAddTransaction, onDeleteTransaction }) => {
  const { canEdit } = useClubAccess();
  const { theme } = useTheme();
  const todayStr = getLocalTodayStr();

  const [date, setDate] = useState(todayStr);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Bộ lọc khoảng ngày — mặc định: đầu tháng hiện tại (01/MM/YYYY) -> cuối tháng hiện tại
  const currentMonthStart = getFirstDayOfMonthStr();
  const currentMonthEnd = getLastDayOfMonthStr();
  const [filterStart, setFilterStart] = useState(currentMonthStart);
  const [filterEnd, setFilterEnd] = useState(currentMonthEnd);

  // Xuất ảnh
  const [exporting, setExporting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Mở rộng chi tiết tháng
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  const isDark = theme === 'dark';
  const greenColor = 'var(--accent-green)';
  const redColor = 'var(--accent-red)';
  const amberColor = 'var(--accent-amber)';

  // ==========================================
  // TÍNH TOÁN QUỸ THEO THUẬT TOÁN funds.py
  // ==========================================

  // Tiền phạt theo tháng từ trận đấu:
  // - Đối với các tháng có trận đấu trong bảng matches: tự động tính từ danh sách trận
  // - Đối với các tháng lịch sử chưa có nhật ký trận riêng (tháng 8/2025, 9/2025): tự động lấy từ ghi nhận quỹ tháng đó
  const matchPenaltyByMonth = useMemo(() => {
    const map: { [key: string]: number } = {};
    for (const m of matches) {
      const ym = m.match_date.substring(0, 7);
      const fees = aggregatePlayerStats([m], DEFAULT_FEE_PER_PLAYER);
      if (!map[ym]) map[ym] = 0;
      map[ym] += fees.totalPenaltyFee;
    }
    // Đối với các tháng lịch sử trước tháng 10/2025 (tháng 8/2025, 9/2025) chưa có nhật ký trận
    for (const f of funds) {
      const match = f.title.match(/^Tổng thu quỹ tháng (\d+)\/(\d+)$/);
      if (match) {
        const m = match[1].padStart(2, '0');
        const y = match[2];
        const ym = `${y}-${m}`;
        if (!map[ym] || map[ym] === 0) {
          map[ym] = f.amount;
        }
      }
    }
    return map;
  }, [matches, funds]);

  // Lọc funds: LOẠI BỎ các dòng "Tổng thu quỹ tháng X/Y" vì đây là dữ liệu tự động tính
  // từ trận đấu (được thể hiện bằng nhãn "Thu trận thua")
  const cleanFunds = useMemo(() => {
    return funds.filter((f) => !f.title.match(/^Tổng thu quỹ tháng \d+\/\d+$/));
  }, [funds]);

  // Tổng quỹ hiện tại = Tổng chi phí thực tế + Tổng tiền phạt cược trận thua
  const totalMatchPenalty = useMemo(() => {
    return Object.values(matchPenaltyByMonth).reduce((a, b) => a + b, 0);
  }, [matchPenaltyByMonth]);

  const currentTotalFund = useMemo(() => {
    const fundTotal = cleanFunds.reduce((a, f) => a + f.amount, 0);
    return fundTotal + totalMatchPenalty;
  }, [cleanFunds, totalMatchPenalty]);

  const { totalIncome, totalExpense } = useMemo(() => {
    let inc = totalMatchPenalty; // Tiền phạt trận thua
    let exp = 0;
    for (const f of cleanFunds) {
      if (f.amount > 0) inc += f.amount;
      else exp += Math.abs(f.amount);
    }
    return { totalIncome: inc, totalExpense: exp };
  }, [cleanFunds, totalMatchPenalty]);

  // Lọc funds theo bộ lọc ngày (cleanFunds)
  const filteredFunds = useMemo(() => {
    return cleanFunds.filter((f) => f.entry_date >= filterStart && f.entry_date <= filterEnd)
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  }, [cleanFunds, filterStart, filterEnd]);

  // Tổng cộng trong khoảng lọc: gồm cả tiền phạt trận đấu trong khoảng đó
  const filteredMatchPenalty = useMemo(() => {
    let total = 0;
    for (const m of matches) {
      if (m.match_date >= filterStart && m.match_date <= filterEnd) {
        const fees = aggregatePlayerStats([m], DEFAULT_FEE_PER_PLAYER);
        total += fees.totalPenaltyFee;
      }
    }
    // Đối với các tháng lịch sử không có trong matches
    for (const [ym, amt] of Object.entries(matchPenaltyByMonth)) {
      if (!matches.some((m) => m.match_date.startsWith(ym))) {
        const monthEnd = `${ym}-31`;
        if (monthEnd >= filterStart && ym <= filterEnd.substring(0, 7)) {
          total += amt;
        }
      }
    }
    return total;
  }, [matches, filterStart, filterEnd, matchPenaltyByMonth]);

  const filteredTotal = useMemo(() => filteredFunds.reduce((a, f) => a + f.amount, 0) + filteredMatchPenalty, [filteredFunds, filteredMatchPenalty]);
  const filteredIncome = useMemo(() => filteredFunds.filter((f) => f.amount > 0).reduce((a, f) => a + f.amount, 0) + filteredMatchPenalty, [filteredFunds, filteredMatchPenalty]);
  const filteredExpense = useMemo(() => filteredFunds.filter((f) => f.amount < 0).reduce((a, f) => a + Math.abs(f.amount), 0), [filteredFunds]);

  // Tổng kết theo tháng (Kế toán) — loại bỏ dòng "Tổng thu quỹ tháng" để tránh duplicate
  const monthlySummary = useMemo(() => {
    const map: { [key: string]: { income: number; expense: number; items: FundTransaction[] } } = {};

    // Gather all month keys from both matches and clean funds
    for (const f of cleanFunds) {
      const ym = f.entry_date.substring(0, 7);
      if (!map[ym]) map[ym] = { income: 0, expense: 0, items: [] };
      if (f.amount > 0) map[ym].income += f.amount;
      else map[ym].expense += Math.abs(f.amount);
      map[ym].items.push(f);
    }

    // Ensure months with matches / penalties are also included
    for (const ym of Object.keys(matchPenaltyByMonth)) {
      if (!map[ym]) map[ym] = { income: 0, expense: 0, items: [] };
    }

    return Object.entries(map)
      .map(([key, data]) => ({ monthKey: key, net: data.income + (matchPenaltyByMonth[key] || 0) - data.expense, ...data }))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [cleanFunds, matchPenaltyByMonth]);

  const formatMonth = (ym: string) => { const [y, m] = ym.split('-'); return `Tháng ${parseInt(m)}/${y}`; };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount.trim()) { setErrorMsg('Vui lòng nhập nội dung và số tiền!'); return; }
    const rawVal = parseInt(amount.replace(/\D/g, ''), 10);
    if (isNaN(rawVal) || rawVal <= 0) { setErrorMsg('Số tiền không hợp lệ!'); return; }
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onAddTransaction({ entry_date: date, title: title.trim(), amount: type === 'income' ? rawVal : -rawVal, category: 'OTHER' });
      setTitle('');
      setAmount('');
    } catch { setErrorMsg('Lỗi khi ghi thu chi quỹ.'); }
    finally { setIsSubmitting(false); }
  };

  const handleExport = async (copy = false) => {
    setExporting(true);
    await new Promise((r) => setTimeout(r, 100));
    const result = await exportElementAsImage('fund-report-card', {
      filename: `Pickleball-Quy-${filterStart}-to-${filterEnd}.png`,
      fitScrollableContent: true,
      minExportWidth: 1080,
      exportClassName: 'report-capture',
      copyToClipboard: copy,
    });
    setToastMsg(result.message);
    setExporting(false);
    setTimeout(() => setToastMsg(null), 4000);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* FORM THU/CHI */}
      {canEdit && <div className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg" style={{ color: greenColor }}><PlusCircle className="w-5 h-5" /></span>
            <div>
              <h2 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Ghi nhận thu / chi quỹ</h2>
              <p className="text-base" style={{ color: 'var(--text-muted)' }}>Thuê sân, bóng, liên hoan, hoặc thu bổ sung</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
            <input aria-label="Ngày giao dịch" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-transparent text-base outline-none cursor-pointer" style={{ color: 'var(--text-primary)' }} />
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 text-base rounded-md" style={{ background: 'var(--accent-red-bg)', color: redColor }}>
            <AlertCircle className="w-4 h-4 shrink-0" /><span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Loại giao dịch */}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setType('expense')} className="py-2.5 px-3 rounded-md text-base font-bold border transition"
              style={type === 'expense' ? { background: 'var(--accent-red-bg)', color: redColor, borderColor: `color-mix(in srgb, ${redColor} 40%, transparent)` } : { background: 'var(--bg-input)', color: 'var(--text-muted)', borderColor: 'var(--border-color)' }}>
              Khoản Chi (-)
            </button>
            <button type="button" onClick={() => setType('income')} className="py-2.5 px-3 rounded-md text-base font-bold border transition"
              style={type === 'income' ? { color: greenColor, borderColor: `color-mix(in srgb, ${greenColor} 40%, transparent)` } : { background: 'var(--bg-input)', color: 'var(--text-muted)', borderColor: 'var(--border-color)' }}>
              Khoản Thu (+)
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-base font-semibold" style={{ color: 'var(--text-secondary)' }}>Nội dung:</label>
              <input type="text" aria-label="Nội dung giao dịch" placeholder="VD: Thuê sân, Mua bóng..." value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" />
            </div>
            <div className="space-y-1">
              <label className="text-base font-semibold" style={{ color: 'var(--text-secondary)' }}>Số tiền (VNĐ):</label>
              <input type="number" step="1000" aria-label="Số tiền giao dịch" placeholder="150000" value={amount} onChange={(e) => setAmount(e.target.value)} className="input-field font-bold" />
            </div>
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-primary w-full !py-2.5 !text-base">
            {isSubmitting ? 'Đang lưu...' : 'Lưu Giao Dịch'}
          </button>
        </form>
      </div>}

      {/* BỘ LỌC NGÀY + NÚT XUẤT ẢNH BÁO CÁO */}
      <div className="report-toolbar card p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="report-filters">
          <label className="date-field">Từ ngày<input aria-label="Quỹ nhóm từ ngày" type="date" value={filterStart} onChange={e => setFilterStart(e.target.value)} /></label>
          <label className="date-field">Đến ngày<input aria-label="Quỹ nhóm đến ngày" type="date" value={filterEnd} onChange={e => setFilterEnd(e.target.value)} /></label>

          {/* Nút chọn nhanh */}
          <div className="report-presets">
            <button
              type="button"
              onClick={() => { setFilterStart(getFirstDayOfMonthStr()); setFilterEnd(getLastDayOfMonthStr()); }}
              className={`px-2.5 py-1 rounded-lg text-sm font-semibold border transition ${
                filterStart === getFirstDayOfMonthStr() && filterEnd === getLastDayOfMonthStr()
                  ? 'preset-active'
                  : 'hover:opacity-80'
              }`}
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
            >
              Hết tháng
            </button>
            <button
              type="button"
              onClick={() => { setFilterStart(getFirstDayOfMonthStr()); setFilterEnd(getLocalTodayStr()); }}
              className={`px-2.5 py-1 rounded-lg text-sm font-semibold border transition ${
                filterStart === getFirstDayOfMonthStr() && filterEnd === getLocalTodayStr()
                  ? 'preset-active'
                  : 'hover:opacity-80'
              }`}
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
            >
              Tháng này
            </button>
            <button
              type="button"
              onClick={() => { setFilterStart(getFirstDayOfPrevMonthStr()); setFilterEnd(getLastDayOfPrevMonthStr()); }}
              className="px-2.5 py-1 rounded-lg text-sm font-semibold border transition hover:opacity-80"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
            >
              Tháng trước
            </button>
            <button
              type="button"
              onClick={() => {
                const dates = [...funds.map(f => f.entry_date), ...matches.map(m => m.match_date)].filter(Boolean).sort();
                setFilterStart(dates[0] || '2025-01-01');
                setFilterEnd(getLastDayOfMonthStr());
              }}
              className="px-2.5 py-1 rounded-lg text-sm font-semibold border transition hover:opacity-80"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
            >
              Toàn bộ
            </button>
          </div>
        </div>
        <div className="report-actions flex items-center gap-2 shrink-0 justify-end">
          <button onClick={() => handleExport(true)} disabled={exporting} className="btn-secondary flex items-center gap-1.5 !text-sm">
            <Copy className="w-3.5 h-3.5" style={{ color: greenColor }} /> Copy ảnh
          </button>
          <button onClick={() => handleExport(false)} disabled={exporting} className="btn-primary flex items-center gap-1.5 !text-sm !py-1.5">
            <Camera className="w-3.5 h-3.5" /> {exporting ? 'Đang xuất...' : 'Lưu ảnh báo cáo'}
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="flex items-center gap-2 p-3 text-base rounded-md animate-fade-in" style={{ color: greenColor }}>
          <Check className="w-4 h-4 shrink-0" /><span>{toastMsg}</span>
        </div>
      )}

      {/* ===== THẺ BÁO CÁO QUỸ XUẤT ẢNH ===== */}
      <div id="fund-report-card" className="card-lg p-4 sm:p-6 space-y-5 relative overflow-hidden" style={{ background: 'var(--recap-export-bg)' }}>
        {/* Header */}
        <ReportHeader
          title="Báo cáo quỹ nhóm"
          startDate={filterStart}
          endDate={filterEnd}
          summaryLabel="Số dư sau kỳ lọc"
          summary={`${filteredTotal >= 0 ? '+' : ''}${filteredTotal.toLocaleString('vi-VN')} đ`}
          summaryColor={filteredTotal >= 0 ? greenColor : redColor}
          summaryTone={filteredTotal >= 0 ? 'green' : 'rose'}
        />

        {/* 3 THẺ TỔNG QUAN QUỸ (Nằm trong vùng chụp ảnh báo cáo) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="fund-highlight fund-highlight--balance p-4 sm:p-5 rounded-lg relative overflow-hidden">
            <div className="flex items-center justify-between text-base font-bold mb-2" style={{ color: 'var(--text-muted)' }}>
              <span>Số Dư Quỹ Hiện Tại</span>
              <Wallet className="w-4 h-4" style={{ color: greenColor }} />
            </div>
            <div className="text-xl sm:text-2xl font-bold" style={{ color: currentTotalFund >= 0 ? greenColor : redColor }}>
              {currentTotalFund.toLocaleString('vi-VN')} đ
            </div>
            <span className="text-sm block mt-1" style={{ color: 'var(--text-muted)' }}>
              Gồm +{totalMatchPenalty.toLocaleString('vi-VN')}đ thu trận thua
            </span>
          </div>

          <div className="fund-highlight report-highlight--green p-4 sm:p-5 rounded-lg relative overflow-hidden">
            <div className="flex items-center justify-between text-base font-bold mb-2" style={{ color: 'var(--text-muted)' }}>
              <span>Tổng Thu</span>
              <TrendingUp className="w-4 h-4" style={{ color: greenColor }} />
            </div>
            <div className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              +{totalIncome.toLocaleString('vi-VN')} đ
            </div>
            <span className="text-sm block mt-1" style={{ color: greenColor }}>
              {filterStart || filterEnd ? `Kỳ lọc này: +${filteredIncome.toLocaleString('vi-VN')}đ` : 'Thu trận thua + thu bổ sung'}
            </span>
          </div>

          <div className="fund-highlight report-highlight--rose p-4 sm:p-5 rounded-lg relative overflow-hidden">
            <div className="flex items-center justify-between text-base font-bold mb-2" style={{ color: 'var(--text-muted)' }}>
              <span>Tổng Đã Chi</span>
              <TrendingDown className="w-4 h-4" style={{ color: redColor }} />
            </div>
            <div className="text-xl sm:text-2xl font-bold" style={{ color: redColor }}>
              -{totalExpense.toLocaleString('vi-VN')} đ
            </div>
            <span className="text-sm block mt-1" style={{ color: 'var(--text-muted)' }}>
              {filterStart || filterEnd ? `Kỳ lọc này: -${filteredExpense.toLocaleString('vi-VN')}đ` : 'Sân, bóng, nước, liên hoan...'}
            </span>
          </div>
        </div>

        {/* Bảng chi tiết từng giao dịch (kế toán format) */}
        <div className="fund-mobile-ledger">
          <h3 className="section-title">Thu chi trong kỳ</h3>
          {filteredMatchPenalty > 0 && <div className="fund-mobile-entry">
            <div><strong>Thu trận thua</strong><p>Tự tính từ trận đấu trong kỳ</p></div>
            <strong className="income-amount">+{filteredMatchPenalty.toLocaleString('vi-VN')} đ</strong>
          </div>}
          {!filteredFunds.length && filteredMatchPenalty === 0 && <p className="empty-state">Không có giao dịch thu/chi trong khoảng đã chọn.</p>}
          {filteredFunds.map(f => <div key={f.id} className="fund-mobile-entry">
            <div><strong>{f.title}</strong><p>{formatVNDate(f.entry_date)}</p></div>
            <strong className={f.amount >= 0 ? 'income-amount' : 'expense-amount'}>{f.amount >= 0 ? '+' : ''}{f.amount.toLocaleString('vi-VN')} đ</strong>
            {canEdit && <button type="button" className="text-button" onClick={() => onDeleteTransaction(f.id)} aria-label={`Xóa giao dịch ${f.title}`}>Xóa giao dịch</button>}
          </div>)}
          <dl className="fund-mobile-totals">
            <div><dt>Tổng thu</dt><dd>+{filteredIncome.toLocaleString('vi-VN')} đ</dd></div>
            <div><dt>Tổng chi</dt><dd>-{filteredExpense.toLocaleString('vi-VN')} đ</dd></div>
            <div><dt>Thu − Chi</dt><dd>{filteredTotal >= 0 ? '+' : ''}{filteredTotal.toLocaleString('vi-VN')} đ</dd></div>
          </dl>
        </div>
        <div data-export-expand className="table-scroll fund-table-scroll" style={{ border: '1px solid var(--border-color)' }}>
          <table className="data-table" style={{ minWidth: '640px' }}>
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Nội Dung</th>
                <th className="text-right">Thu (+)</th>
                <th className="text-right">Chi (-)</th>
                {canEdit && !exporting && <th className="text-center">Xóa</th>}
              </tr>
            </thead>
            <tbody>
              {/* Dòng Thu trận thua tự tính từ các trận đấu */}
              {filteredMatchPenalty > 0 && (
                <tr style={{ background: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(5, 150, 105, 0.05)' }}>
                  <td className="whitespace-nowrap text-base font-semibold" style={{ color: greenColor }}>
                    {formatVNDate(filterStart)} - {formatVNDate(filterEnd)}
                  </td>
                  <td className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span>Thu trận thua</span>
                      <span className="text-base px-1.5 py-0.5 rounded font-normal" style={{ color: greenColor }}>
                        (tự tính từ trận đấu)
                      </span>
                    </div>
                  </td>
                  <td className="text-right font-bold text-base" style={{ color: greenColor }}>
                    +{filteredMatchPenalty.toLocaleString('vi-VN')} đ
                  </td>
                  <td className="text-right text-base" style={{ color: 'var(--text-muted)' }}>—</td>
                  {canEdit && !exporting && (
                    <td className="text-center text-base" style={{ color: 'var(--text-muted)' }}>
                      <span className="italic opacity-60">Hệ thống</span>
                    </td>
                  )}
                </tr>
              )}

              {filteredFunds.length === 0 && filteredMatchPenalty === 0 ? (
                <tr>
                  <td colSpan={canEdit && !exporting ? 5 : 4} className="py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                    Không có giao dịch thu/chi trong khoảng đã chọn.
                  </td>
                </tr>
              ) : (
                filteredFunds.map((f, idx) => (
                  <tr key={f.id || idx}>
                    <td style={{ color: 'var(--text-muted)' }}>{formatVNDate(f.entry_date)}</td>
                    <td className="font-semibold break-words" style={{ color: 'var(--text-primary)' }}>{f.title}</td>
                    <td className="text-right font-bold" style={{ color: f.amount > 0 ? greenColor : 'transparent' }}>
                      {f.amount > 0 ? `+${f.amount.toLocaleString('vi-VN')} đ` : ''}
                    </td>
                    <td className="text-right font-bold" style={{ color: f.amount < 0 ? redColor : 'transparent' }}>
                      {f.amount < 0 ? `${f.amount.toLocaleString('vi-VN')} đ` : ''}
                    </td>
                    {canEdit && !exporting && (
                      <td className="text-center">
                        <button onClick={() => onDeleteTransaction(f.id)} className="p-1 rounded transition" style={{ color: 'var(--accent-red)' }} title="Xóa giao dịch">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
            {(filteredFunds.length > 0 || filteredMatchPenalty > 0) && (
              <tfoot>
                {/* 1. Tổng Thu */}
                <tr style={{ borderTop: '2px solid var(--border-color)', background: 'var(--bg-input)' }}>
                  <td colSpan={2} className="font-bold text-base py-2 px-3" style={{ color: 'var(--text-secondary)' }}>
                    Tổng Thu (+)
                  </td>
                  <td className="text-right font-bold text-base py-2 px-3" style={{ color: greenColor }}>
                    +{filteredIncome.toLocaleString('vi-VN')} đ
                  </td>
                  <td className="text-right text-base py-2 px-3" style={{ color: 'var(--text-muted)' }}>—</td>
                  {canEdit && !exporting && <td></td>}
                </tr>

                {/* 2. Tổng Chi */}
                <tr style={{ borderTop: '1px solid var(--border-color)', background: 'var(--bg-input)' }}>
                  <td colSpan={2} className="font-bold text-base py-2 px-3" style={{ color: 'var(--text-secondary)' }}>
                    Tổng Chi (-)
                  </td>
                  <td className="text-right text-base py-2 px-3" style={{ color: 'var(--text-muted)' }}>—</td>
                  <td className="text-right font-bold text-base py-2 px-3" style={{ color: redColor }}>
                    {filteredExpense > 0 ? `-${filteredExpense.toLocaleString('vi-VN')} đ` : '0 đ'}
                  </td>
                  {canEdit && !exporting && <td></td>}
                </tr>

                {/* 3. Tổng Cộng */}
                <tr style={{ borderTop: '2px solid var(--border-accent)', background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)' }}>
                  <td colSpan={2} className="font-bold text-base py-3 px-3" style={{ color: 'var(--text-primary)' }}>
                    Tổng Cộng (Thu - Chi)
                  </td>
                  <td colSpan={2} className="text-right font-bold text-base py-3 px-3" style={{ color: filteredTotal >= 0 ? greenColor : redColor }}>
                    {filteredTotal >= 0 ? '+' : ''}{filteredTotal.toLocaleString('vi-VN')} đ
                  </td>
                  {canEdit && !exporting && <td></td>}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* ===== THÔNG TIN & MÃ QR TÀI KHOẢN THỦ QUỸ ===== */}
        {treasuryName && treasuryAccount && <div
          className="p-4 sm:p-6 rounded-lg flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6"
          style={{
            background: isDark ? 'rgba(15, 23, 42, 0.7)' : 'rgba(241, 245, 249, 0.8)',
            border: '1.5px solid var(--border-color)',
          }}
        >
          {/* Cột trái: QR to bự chiếm 60 - 70% div */}
          {treasuryQrPath && <div className="w-full md:w-[35%] flex items-center justify-center">
            <div
              className="p-2.5 sm:p-3 rounded-lg bg-white flex items-center justify-center w-full max-w-[240px]"
              style={{ border: '1px solid var(--border-color)' }}
            >
              <img
                src={treasuryQrPath}
                alt="Mã QR tài khoản thủ quỹ"
                className="w-full h-auto aspect-square object-contain rounded-md"
              />
            </div>
          </div>}

          {/* Thông tin tài khoản được cấu hình riêng cho từng môi trường. */}
          <div className="w-full md:w-[65%] flex flex-col justify-center space-y-3 sm:space-y-4 text-left">
            <div>
              <span
                className="text-sm sm:text-base font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5"
                style={{ color: greenColor }}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                Tài Khoản Thủ Quỹ {treasuryBank && `| ${treasuryBank}`}
              </span>
            </div>

            <div>
              <span className="text-sm block font-bold" style={{ color: 'var(--text-muted)' }}>
                Tên Thủ Quỹ
              </span>
              <h4 className="text-base sm:text-xl font-bold tracking-wide" style={{ color: 'var(--text-primary)' }}>
                {treasuryName}
              </h4>
            </div>

            <div>
              <span className="text-sm block font-bold" style={{ color: 'var(--text-muted)' }}>
                Số Tài Khoản (STK)
              </span>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <span className="tabular-nums text-lg sm:text-2xl font-bold" style={{ color: greenColor }}>
                  {treasuryAccount}
                </span>
                {!exporting && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(treasuryAccount);
                      setToastMsg('Đã copy số tài khoản Thủ Quỹ!');
                      setTimeout(() => setToastMsg(null), 3000);
                    }}
                    className="text-sm font-bold px-2 py-1 rounded-lg transition hover:opacity-80 flex items-center gap-1"
                    style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}
                    title="Copy số tài khoản"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy STK
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>}

        {/* Footer */}
        <div className="pt-3 flex items-center justify-between text-sm" style={{ borderTop: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1"><Flame className="w-3.5 h-3.5" style={{ color: greenColor }} /> CLB Pickleball</span>
          <span>{filteredFunds.length + (filteredMatchPenalty > 0 ? 1 : 0)} khoản ghi nhận</span>
        </div>
      </div>

      {/* ===== TỔNG KẾT THU CHI THEO TỪNG THÁNG (Accordion) ===== */}
      {monthlySummary.length > 0 && (
        <div className="card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <BookOpen className="w-4 h-4" style={{ color: amberColor }} />
              Sổ quỹ theo tháng
            </h3>
            <span className="text-sm font-semibold px-2.5 py-0.5 rounded-full" style={{ background: 'var(--bg-input)', color: 'var(--text-muted)', border: '1px solid var(--border-color)' }}>
              {monthlySummary.length} tháng ghi nhận
            </span>
          </div>
          <div className="space-y-2 max-h-[380px] sm:max-h-[460px] overflow-y-auto pr-1 sm:pr-1.5">
            {monthlySummary.map((m) => {
              const isOpen = expandedMonth === m.monthKey;
              const penaltyForMonth = matchPenaltyByMonth[m.monthKey] || 0;
              // Tổng tháng = Thu quỹ khác (income từ cleanFunds) + Tiền phạt trận - Chi
              const totalMonthNet = m.income + penaltyForMonth - m.expense;
              return (
                <div key={m.monthKey} className="rounded-md overflow-hidden" style={{ border: '1px solid var(--border-color)' }}>
                  {/* Month header */}
                  <button
                    onClick={() => setExpandedMonth(isOpen ? null : m.monthKey)}
                    className="w-full p-3 sm:p-4 flex items-center justify-between text-base transition"
                    style={{ background: 'var(--bg-input)' }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>{formatMonth(m.monthKey)}</span>
                      <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
                        Thu: +{(m.income + penaltyForMonth).toLocaleString('vi-VN')}đ • Chi: -{m.expense.toLocaleString('vi-VN')}đ
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base" style={{ color: totalMonthNet >= 0 ? greenColor : redColor }}>
                        {totalMonthNet >= 0 ? '+' : ''}{totalMonthNet.toLocaleString('vi-VN')}đ
                      </span>
                      {isOpen ? <ChevronUp className="w-4 h-4" style={{ color: 'var(--text-muted)' }} /> : <ChevronDown className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />}
                    </div>
                  </button>

                  {/* Expanded detail */}
                  {isOpen && (
                    <div className="p-3 space-y-2 animate-fade-in" style={{ borderTop: '1px solid var(--border-color)' }}>
                      {/* Tiền phạt trận thua — tự tính từ trận đấu */}
                      {penaltyForMonth > 0 && (
                        <div className="flex items-center justify-between p-2 rounded-lg text-base" style={{ background: 'var(--accent-green-bg)' }}>
                          <span className="font-semibold" style={{ color: greenColor }}>Thu trận thua</span>
                          <span className="font-bold" style={{ color: greenColor }}>+{penaltyForMonth.toLocaleString('vi-VN')} đ</span>
                        </div>
                      )}
                      {/* Các giao dịch thu/chi khác từ cleanFunds */}
                      {m.items.sort((a, b) => a.entry_date.localeCompare(b.entry_date)).map((item, idx) => (
                        <div key={item.id || idx} className="flex items-center justify-between p-2 rounded-lg text-base" style={{ background: 'var(--bg-card)' }}>
                          <div className="flex items-center gap-2 min-w-0">
                            <span style={{ color: 'var(--text-muted)' }}>{formatVNDate(item.entry_date)}</span>
                            <span className="font-semibold break-words" style={{ color: 'var(--text-primary)' }}>{item.title}</span>
                          </div>
                          <span className="font-bold shrink-0 ml-2" style={{ color: item.amount >= 0 ? greenColor : redColor }}>
                            {item.amount >= 0 ? '+' : ''}{item.amount.toLocaleString('vi-VN')} đ
                          </span>
                        </div>
                      ))}
                      <div className="flex items-center justify-end pt-1 text-base font-bold" style={{ color: totalMonthNet >= 0 ? greenColor : redColor }}>
                        Tổng tháng: {totalMonthNet >= 0 ? '+' : ''}{totalMonthNet.toLocaleString('vi-VN')} đ
                      </div>
                    </div>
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
