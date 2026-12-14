'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, LabelList } from 'recharts';
import type { PlayerStats } from '@/lib/types';

interface StatsChartsProps {
  players: PlayerStats[];
}

export const getStatsChartMinWidth = (playerCount: number) => Math.max(440, playerCount * 80 + 88);

/** Both charts use the same filtered statistics as the ranking table. */
export function StatsCharts({ players }: StatsChartsProps) {
  const money = [...players].sort((a, b) => b.totalMoney - a.totalMoney);
  const losses = players.filter(p => p.matchesPlayed > 0)
    .map(p => ({ ...p, lossRate: Math.round(p.losses / p.matchesPlayed * 100) }))
    .sort((a, b) => b.lossRate - a.lossRate);
  const height = 380;
  const minWidth = getStatsChartMinWidth(players.length);
  const tick = { fill: 'var(--text-secondary)', fontSize: 14 };
  const tooltipStyle = { background: 'var(--bg-card)', border: '1px solid var(--border-accent)', borderRadius: 6, color: 'var(--text-primary)', fontSize: 16 };

  if (!players.length) return <p className="empty-state">Chưa có trận đấu trong kỳ này. Chọn khoảng ngày khác để xem biểu đồ.</p>;

  return (
    <div className="stats-charts-grid">
      <section className="stats-chart-panel" aria-labelledby="money-chart-title">
        <h3 id="money-chart-title" className="section-title">Thu trận thua theo người</h3>
        <p className="section-note">Đơn vị: đồng · Xếp từ cao xuống thấp</p>
        <div className="chart-scroll" data-export-expand>
          <div className="stats-chart" style={{ height, minWidth }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={money} layout="horizontal" margin={{ top: 36, right: 24, bottom: 12, left: 0 }}>
                <CartesianGrid stroke="var(--border-color)" vertical={false} />
                <XAxis type="category" dataKey="name" interval={0} height={64} tick={{ ...tick, fill: 'var(--text-primary)', fontSize: 16 }} tickLine={false} axisLine={false} />
                <YAxis type="number" width={64} tick={tick} tickLine={false} axisLine={false} tickCount={5} tickFormatter={(v: number) => `${v / 1000}k`} />
                <Tooltip cursor={{ fill: 'var(--bg-input)' }} contentStyle={tooltipStyle} formatter={(value: number) => [`${value.toLocaleString('vi-VN')} đ`, 'Thu trận thua']} />
                <Bar dataKey="totalMoney" fill="var(--chart-income)" maxBarSize={40} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  <LabelList dataKey="totalMoney" content={({ x, y, width, height, value }) => (
                    <text x={Number(x) + Number(width) / 2} y={Number(value) < 0 ? Number(y) + Number(height) + 18 : Number(y) - 10} textAnchor="middle" fill="var(--text-primary)" fontSize={14} fontWeight={600}>{Number(value).toLocaleString('vi-VN')}</text>
                  )} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
      <section className="stats-chart-panel" aria-labelledby="loss-chart-title">
        <h3 id="loss-chart-title" className="section-title">Tỷ lệ thua theo người</h3>
        <p className="section-note">Số trận thua / tổng số trận · Đơn vị: %</p>
        <div className="chart-scroll" data-export-expand>
          <div className="stats-chart" style={{ height, minWidth }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={losses} layout="horizontal" margin={{ top: 36, right: 24, bottom: 12, left: 0 }}>
                <CartesianGrid stroke="var(--border-color)" vertical={false} />
                <XAxis type="category" dataKey="name" interval={0} height={64} tick={{ ...tick, fill: 'var(--text-primary)', fontSize: 16 }} tickLine={false} axisLine={false} />
                <YAxis type="number" width={64} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={tick} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
                <Tooltip cursor={{ fill: 'var(--bg-input)' }} contentStyle={tooltipStyle} formatter={(value: number) => [`${value}%`, 'Tỷ lệ thua']} />
                <Bar dataKey="lossRate" fill="var(--chart-loss)" maxBarSize={40} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  <LabelList dataKey="lossRate" position="top" formatter={(value: number) => `${value}%`} style={{ fill: 'var(--text-primary)', fontSize: 15, fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
