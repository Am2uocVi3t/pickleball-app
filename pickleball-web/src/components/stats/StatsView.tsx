'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Camera, Copy, Loader2 } from 'lucide-react';
import type { Match, FundTransaction } from '@/lib/types';
import { aggregatePlayerStats, calculatePairSynergies, DEFAULT_FEE_PER_PLAYER } from '@/lib/calculations';
import { exportElementAsImage } from '@/lib/image-exporter';
import { ReportHeader } from '@/components/common/ReportHeader';
import { ReportPeriod } from '@/components/common/ReportPeriod';
import { RankMedal } from '@/components/common/RankMedal';
import { getMoneyRanks, getShutoutPairs } from '@/lib/report-presentation';
import { StatsCharts, getStatsChartMinWidth } from './StatsCharts';
import { StatsHeatmap, getStatsHeatmapMinWidth } from './StatsHeatmap';
import { getLocalTodayStr, getFirstDayOfMonthStr, getLastDayOfMonthStr, getFirstDayOfPrevMonthStr, getLastDayOfPrevMonthStr, formatVNDate } from '@/lib/date-utils';

interface StatsViewProps {
  matches: Match[];
  funds: FundTransaction[];
  clubName?: string;
  playerFees?: { [name: string]: number };
}

type ExportTarget = 'ranking' | 'charts' | 'shutouts';
const reportNames: Record<ExportTarget, string> = { ranking: 'bảng xếp hạng và heatmap', charts: 'hai biểu đồ', shutouts: 'chi tiết ăn trắng' };

function ExportActions({ target, exporting, disabled, onExport }: {
  target: ExportTarget;
  exporting: ExportTarget | null;
  disabled: boolean;
  onExport: (target: ExportTarget, copy: boolean) => Promise<void>;
}) {
  return (
    <div className="report-actions">
      <button type="button" className="btn-secondary" disabled={disabled || !!exporting} onClick={() => onExport(target, true)} aria-label={`Copy ảnh ${reportNames[target]}`}>
        <Copy size={18} aria-hidden="true" /> Copy ảnh
      </button>
      <button type="button" className="btn-primary" disabled={disabled || !!exporting} onClick={() => onExport(target, false)} aria-label={`Lưu ảnh ${reportNames[target]}`}>
        {exporting === target ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Camera size={18} aria-hidden="true" />}
        {exporting === target ? 'Đang tạo ảnh…' : 'Lưu ảnh báo cáo'}
      </button>
    </div>
  );
}

export const StatsView: React.FC<StatsViewProps> = ({ matches, clubName = 'CLB PICKLEBALL', playerFees }) => {
  const [startDate, setStartDate] = useState(() => getFirstDayOfMonthStr());
  const [endDate, setEndDate] = useState(() => getLocalTodayStr());
  const [exporting, setExporting] = useState<ExportTarget | null>(null);
  const [toast, setToast] = useState<{ success: boolean; message: string } | null>(null);
  const [showAllShutouts, setShowAllShutouts] = useState(false);
  const exportLock = useRef(false);
  const invalidRange = !startDate || !endDate || startDate > endDate;
  const filteredMatches = useMemo(() => matches.filter(m => m.match_date >= startDate && m.match_date <= endDate), [matches, startDate, endDate]);
  const { playerStats, totalPenaltyFee } = useMemo(() => aggregatePlayerStats(filteredMatches, DEFAULT_FEE_PER_PLAYER, playerFees), [filteredMatches, playerFees]);
  const pairSynergies = useMemo(() => calculatePairSynergies(filteredMatches, playerFees && Object.keys(playerFees).length ? Object.keys(playerFees) : undefined), [filteredMatches, playerFees]);
  const moneyRanks = useMemo(() => getMoneyRanks(playerStats), [playerStats]);
  const moneyCounts = useMemo(() => {
    const counts = new Map<number, number>();
    playerStats.forEach(p => counts.set(p.totalMoney, (counts.get(p.totalMoney) || 0) + 1));
    return counts;
  }, [playerStats]);
  const shutoutSummary = useMemo(() => getShutoutPairs(filteredMatches, playerFees && Object.keys(playerFees).length ? Object.keys(playerFees) : undefined), [filteredMatches, playerFees]);
  const mvpPlayers = useMemo(() => {
    const candidates = playerStats.filter(p => p.matchesPlayed >= 2);
    const pool = candidates.length ? candidates : playerStats.filter(p => p.matchesPlayed > 0);
    const max = Math.max(...pool.map(p => p.winRate));
    return pool.filter(p => p.winRate === max);
  }, [playerStats]);
  const topSponsors = useMemo(() => {
    const max = Math.max(...playerStats.map(p => p.totalMoney));
    return max > 0 ? playerStats.filter(p => p.totalMoney === max) : [];
  }, [playerStats]);

  const handleExport = async (target: ExportTarget, copy: boolean) => {
    if (exportLock.current || invalidRange || !playerStats.length) return;
    exportLock.current = true;
    setExporting(target);
    setToast(null);
    try {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const result = await exportElementAsImage(target === 'ranking' ? 'monthly-stats-card' : target === 'charts' ? 'stats-charts-card' : 'stats-shutouts-card', {
        filename: `Pickleball-${target}-${startDate}-to-${endDate}.png`,
        copyToClipboard: copy,
        fitScrollableContent: true,
        // The heatmap occupies 55% of the two-column report after its padding/gutter.
        minExportWidth: target === 'ranking' ? Math.max(1560, Math.ceil(getStatsHeatmapMinWidth(playerStats) / 0.55) + 100) : target === 'charts' ? Math.max(1440, getStatsChartMinWidth(playerStats.length) * 2 + 100) : 1080,
        exportClassName: 'report-capture',
      });
      setToast({ ...result, message: result.success ? `${result.message} (${reportNames[target]})` : result.message });
    } finally {
      setExporting(null);
      exportLock.current = false;
    }
  };

  const presets = [
    { label: 'Tháng này', start: getFirstDayOfMonthStr(), end: getLocalTodayStr() },
    { label: 'Hết tháng', start: getFirstDayOfMonthStr(), end: getLastDayOfMonthStr() },
    { label: 'Tháng trước', start: getFirstDayOfPrevMonthStr(), end: getLastDayOfPrevMonthStr() },
    { label: 'Hôm nay', start: getLocalTodayStr(), end: getLocalTodayStr() },
    { label: 'Toàn bộ', start: matches.reduce((min, m) => m.match_date < min ? m.match_date : min, getLocalTodayStr()), end: getLocalTodayStr() },
  ];
  const disabled = invalidRange || !playerStats.length;
  const visibleShutouts = showAllShutouts || exporting === 'shutouts' ? shutoutSummary : shutoutSummary.slice(0, 2);

  return (
    <div className="stats-view">
      <div className="page-heading"><h2>Thống kê thi đấu</h2><p>Thu trận thua, kết quả cá nhân và thành tích đánh chung.</p></div>
      <div className="report-toolbar">
        <div className="report-filters">
          <label className="date-field">Từ ngày<input type="date" aria-label="Thống kê từ ngày" value={startDate} onChange={e => setStartDate(e.target.value)} disabled={!!exporting} /></label>
          <label className="date-field">Đến ngày<input type="date" aria-label="Thống kê đến ngày" value={endDate} onChange={e => setEndDate(e.target.value)} disabled={!!exporting} /></label>
        </div>
        <div className="report-presets">{presets.map(preset => (
          <button key={preset.label} type="button" aria-pressed={startDate === preset.start && endDate === preset.end} disabled={!!exporting} onClick={() => { setStartDate(preset.start); setEndDate(preset.end); }}>{preset.label}</button>
        ))}</div>
      </div>
      {invalidRange && <p className="feedback feedback-error" role="alert">Chọn đủ ngày bắt đầu và kết thúc. Ngày bắt đầu cần trước hoặc bằng ngày kết thúc.</p>}
      {toast && <p className={`feedback ${toast.success ? '' : 'feedback-error'}`} role={toast.success ? 'status' : 'alert'}>{toast.message}</p>}

      <section aria-label="Báo cáo bảng xếp hạng và heatmap">
        <div className="report-section-heading"><p>Ảnh bảng xếp hạng & heatmap</p><ExportActions target="ranking" exporting={exporting} disabled={disabled} onExport={handleExport} /></div>
        <div id="monthly-stats-card" className="report-sheet">
          <ReportHeader title={clubName} subtitle={`${filteredMatches.length.toLocaleString('vi-VN')} trận · ${playerStats.length} người chơi`} startDate={startDate} endDate={endDate} summaryLabel="Thu trận thua" summary={`${totalPenaltyFee.toLocaleString('vi-VN')} đ`} summaryTone="green" />
          <div className="achievement-strip">
            <div><span>Vua gánh team{mvpPlayers.length > 1 ? ' · Đồng hạng' : ''}</span><strong>{mvpPlayers.length ? mvpPlayers.map(p => p.name).join(' & ') : '—'}</strong><small>{mvpPlayers.length ? `${mvpPlayers[0].winRate}% thắng` : 'Chưa có kết quả'}</small></div>
            <div><span>Nhà tài trợ vàng{topSponsors.length > 1 ? ' · Đồng hạng' : ''}</span><strong>{topSponsors.length ? topSponsors.map(p => p.name).join(' & ') : '—'}</strong><small>{topSponsors.length ? `${topSponsors[0].totalMoney.toLocaleString('vi-VN')} đ / người` : 'Chưa có khoản thu'}</small></div>
            {shutoutSummary.length > 0 && <div><span>Ăn trắng</span><strong>{shutoutSummary.reduce((total, pair) => total + pair.count, 0)} trận</strong><small>{shutoutSummary.length} cặp đối đầu</small></div>}
          </div>
          {/* Two columns share a 32px gutter; capture fixes 1560px independently of the viewport. */}
          <div className="stats-main-grid">
            <section aria-labelledby="ranking-title">
              <h3 id="ranking-title" className="section-title">Bảng xếp hạng</h3><p className="section-note">Xếp theo thu trận thua · Cùng số tiền, cùng hạng</p>
              <ol className="ranking-mobile" aria-label="Xếp hạng và thu trận thua của từng người">
                {!playerStats.length ? <li className="empty-state">Chưa có trận đấu. Chọn khoảng ngày khác để xem kết quả.</li> : playerStats.map(p => (
                  <li key={p.name}>
                    <RankMedal rank={moneyRanks.get(p.totalMoney)!} tied={(moneyCounts.get(p.totalMoney) || 0) > 1} />
                    <div className="ranking-mobile-player"><strong>{p.name}</strong><span>{p.wins} thắng · {p.losses} thua · {p.winRate}% thắng</span></div>
                    <strong className="ranking-mobile-money">{p.totalMoney.toLocaleString('vi-VN')} đ</strong>
                  </li>
                ))}
              </ol>
              <div className="table-scroll ranking-scroll" data-export-expand tabIndex={0} role="region" aria-label="Bảng xếp hạng, cuộn ngang để xem đầy đủ">
                <table className="data-table ranking-table">
                  <thead><tr><th scope="col">Hạng</th><th scope="col">Người chơi</th><th scope="col" className="text-right">Thắng</th><th scope="col" className="text-right">Thua</th><th scope="col" className="text-right">% thắng</th><th scope="col" className="text-right">Thu trận thua</th></tr></thead>
                  <tbody>{!playerStats.length ? <tr><td colSpan={6} className="empty-state">Chưa có trận đấu. Chọn khoảng ngày khác để xem kết quả.</td></tr> : playerStats.map(p => (
                    <tr key={p.name}><td className="rank-cell"><RankMedal rank={moneyRanks.get(p.totalMoney)!} tied={(moneyCounts.get(p.totalMoney) || 0) > 1} /></td><th scope="row">{p.name}</th>
                      <td className="text-right">{p.wins}</td><td className="text-right">{p.losses}</td><td className="text-right">{p.winRate}%</td><td className="text-right money-cell">{p.totalMoney.toLocaleString('vi-VN')} đ</td></tr>
                  ))}</tbody>
                </table>
              </div>
              <p className="section-note">Huy chương dành cho ba mức thu cao nhất.</p>
            </section>
            <StatsHeatmap players={playerStats} pairs={pairSynergies} />
          </div>
          <div className="report-footnote">{clubName}<span>{formatVNDate(startDate)} – {formatVNDate(endDate)}</span></div>
        </div>
      </section>

      <section aria-label="Báo cáo hai biểu đồ">
        <div className="report-section-heading"><p>Ảnh hai biểu đồ</p><ExportActions target="charts" exporting={exporting} disabled={disabled} onExport={handleExport} /></div>
        <div id="stats-charts-card" className="report-sheet">
          <ReportHeader title="Biểu đồ thi đấu" subtitle={clubName} startDate={startDate} endDate={endDate} summaryLabel="Thu trận thua" summary={`${totalPenaltyFee.toLocaleString('vi-VN')} đ`} summaryTone="green" />
          <StatsCharts players={playerStats} />
          <div className="report-footnote">{filteredMatches.length.toLocaleString('vi-VN')} trận · {playerStats.length} người chơi<span>Cùng kỳ với bảng xếp hạng</span></div>
        </div>
      </section>

      {shutoutSummary.length > 0 && <section aria-label="Chi tiết ăn trắng">
        <div className="report-section-heading"><p>Chi tiết ăn trắng · Xuất riêng khi cần</p><ExportActions target="shutouts" exporting={exporting} disabled={disabled} onExport={handleExport} /></div>
        <div id="stats-shutouts-card" className="report-sheet shutout-report" data-testid="shutout-summary">
          <div className="shutout-report-heading"><h3 className="section-title">Các cặp ăn trắng</h3><ReportPeriod startDate={startDate} endDate={endDate} /></div>
          <ul className="shutout-list">{visibleShutouts.map(pair => <li key={pair.key}>
            <div><strong>{pair.winners.join(' & ')}</strong><span> ăn trắng </span><strong>{pair.losers.join(' & ')}</strong></div><span className="shutout-count">{pair.count} lần</span><p>{pair.dates.map(formatVNDate).join(' · ')}</p>
          </li>)}</ul>
        </div>
        {shutoutSummary.length > 2 && <button type="button" className="text-button" aria-expanded={showAllShutouts} onClick={() => setShowAllShutouts(value => !value)}>{showAllShutouts ? 'Thu gọn' : `Xem đủ ${shutoutSummary.length} cặp đối đầu`}</button>}
      </section>}

      {pairSynergies.length > 0 && <section className="pair-summary" aria-labelledby="pair-summary-title">
        <h3 id="pair-summary-title" className="section-title">Nhận xét cặp đôi</h3><p className="section-note">Dựa trên kết quả trong kỳ đã chọn.</p>
        <ul>{pairSynergies.slice(0, 5).map(pair => <li key={`${pair.player1}-${pair.player2}`}>
          <div><strong>{pair.player1} & {pair.player2}</strong><p>{pair.togetherMatches} trận · {pair.togetherWins} thắng · {pair.togetherLosses} thua</p></div>
          <div><strong>{pair.lossRate}% thua</strong><p>{pair.lossRate >= 60 ? 'Cần cải thiện phối hợp' : pair.lossRate >= 40 ? 'Phong độ trung bình' : 'Phối hợp tốt'}</p></div>
        </li>)}</ul>
      </section>}
    </div>
  );
};
