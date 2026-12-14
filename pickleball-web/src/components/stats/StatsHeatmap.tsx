import type { PairSynergy, PlayerStats } from '@/lib/types';

interface StatsHeatmapProps {
  players: PlayerStats[];
  pairs: PairSynergy[];
}

/** Reserve room for full names and the longer L/W labels, including lifetime totals. */
export function getStatsHeatmapMinWidth(players: PlayerStats[]) {
  const nameWidth = Math.max(82, ...players.map(player => player.name.length * 8 + 12));
  const cellWidth = Math.max(nameWidth, ...players.map(player => `${player.losses}L - ${player.wins}W`.length * 8 + 12));
  return players.length * cellWidth + nameWidth;
}

export function StatsHeatmap({ players, pairs }: StatsHeatmapProps) {
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const pairMap = new Map(pairs.map(pair => [JSON.stringify([pair.player1, pair.player2].sort()), pair]));
  return (
    <section className="stats-heatmap-panel" aria-labelledby="heatmap-title">
      <h3 id="heatmap-title" className="section-title">Tỷ lệ thua khi đánh chung</h3>
      <p className="section-note">Heatmap · Số nhỏ hơn là kết quả tốt hơn</p>
      {players.length < 2 ? <p className="empty-state">Cần dữ liệu của ít nhất hai người để xem kết quả đánh chung.</p> : (
        <>
          <div className="table-scroll heatmap-scroll" data-export-expand tabIndex={0} role="region" aria-label="Bảng đánh chung, cuộn ngang để xem đầy đủ">
            <table className="heatmap-table" style={{ minWidth: getStatsHeatmapMinWidth(players) }}>
              <caption className="sr-only">Tỷ lệ thua của từng cặp. Dòng phụ ghi số trận thua và thắng.</caption>
              <thead><tr><th scope="col">Đồng đội</th>{sorted.map(p => <th scope="col" key={p.name}>{p.name}</th>)}</tr></thead>
              <tbody>{sorted.map(row => (
                <tr key={row.name}>
                  <th scope="row">{row.name}</th>
                  {sorted.map(col => {
                    const diagonal = row.name === col.name;
                    const pair = pairMap.get(JSON.stringify([row.name, col.name].sort()));
                    const total = diagonal ? row.matchesPlayed : pair?.togetherMatches || 0;
                    const wins = diagonal ? row.wins : pair?.togetherWins || 0;
                    const losses = diagonal ? row.losses : pair?.togetherLosses || 0;
                    const rate = total ? Math.round(losses / total * 100) : 0;
                    const level = rate >= 75 ? 4 : rate >= 50 ? 3 : rate >= 25 ? 2 : 1;
                    return (
                      <td key={col.name}>
                        <div className={`heatmap-cell ${diagonal ? 'heatmap-self' : total ? `heatmap-level-${level}` : 'heatmap-missing'}`}
                          title={`${diagonal ? row.name : `${row.name} & ${col.name}`}: ${losses} thua, ${wins} thắng, ${total} trận${total ? `, ${rate}% thua` : ''}`}>
                          <strong>{diagonal ? `${total} trận` : total ? `${rate}%` : '—'}</strong>
                          {total > 0 && <span>{losses}L - {wins}W</span>}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="heatmap-legend" aria-label="Chú thích tỷ lệ thua">
            {[['1', 'Dưới 25%'], ['2', '25–49%'], ['3', '50–74%'], ['4', '75–100%']].map(([level, label]) => (
              <span key={level}><i className={`heatmap-level-${level}`} aria-hidden="true" />{label}</span>
            ))}
          </div>
          <p className="section-note">Dòng nhỏ: Lose - Win. Ô cùng tên là tổng kết cá nhân. Dấu “—”: chưa đánh chung.</p>
        </>
      )}
    </section>
  );
}
