import * as XLSX from 'xlsx';
import { Match, FundTransaction } from './types';
import { getLocalTodayStr } from './date-utils';

export interface ParsedExcelData {
  players: string[];
  playerFees: { [name: string]: number };
  matches: Match[];
  funds: FundTransaction[];
  totalMatches: number;
  totalFunds: number;
}

/**
 * Format DD/MM/YYYY or Date object into YYYY-MM-DD
 */
function normalizeDate(raw: any): string {
  if (!raw) return getLocalTodayStr();
  if (raw instanceof Date) {
    return getLocalTodayStr(raw);
  }
  const s = String(raw).trim();
  const parts = s.split('/');
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const y = parseInt(parts[2], 10);
    return `${y.toString().padStart(4, '0')}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
  }
  return s;
}

/**
 * Phân tích trực tiếp File / Blob Excel từ browser
 */
export async function parseExcelFile(file: File): Promise<ParsedExcelData> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });

  const players: string[] = [];
  const playerFees: { [name: string]: number } = {};
  const matches: Match[] = [];
  const funds: FundTransaction[] = [];

  // 1. Members Sheet
  if (workbook.Sheets['members']) {
    const memRows: any[] = XLSX.utils.sheet_to_json(workbook.Sheets['members'], { header: 1 });
    for (let i = 1; i < memRows.length; i++) {
      const row = memRows[i];
      if (row && row[0]) {
        const name = String(row[0]).trim();
        players.push(name);
        if (row[1] !== undefined && row[1] !== null) {
          const fee = parseFloat(String(row[1]));
          if (!isNaN(fee) && fee > 0) {
            playerFees[name] = Math.round(fee);
          }
        }
      }
    }
  }

  // 2. Matches Sheet
  if (workbook.Sheets['matches']) {
    const matchRows: any[] = XLSX.utils.sheet_to_json(workbook.Sheets['matches'], { header: 1 });
    for (let i = 1; i < matchRows.length; i++) {
      const row = matchRows[i];
      if (!row || !row[0] || !row[1] || !row[2]) continue;

      const dateStr = normalizeDate(row[0]);
      const winner = String(row[1]).trim();
      const loser = String(row[2]).trim();

      let is_shutout = false;
      let shutout_players = '';
      if (loser.includes('(') && loser.includes(')')) {
        is_shutout = true;
        const p = loser.split('(');
        shutout_players = p[1].replace(')', '').trim();
      }

      let price = -1;
      if (row[3] !== undefined && row[3] !== null) {
        const pVal = parseFloat(String(row[3]));
        if (!isNaN(pVal) && pVal > 0) {
          price = Math.round(pVal);
        }
      }

      matches.push({
        id: `match-${i}-${Date.now()}`,
        match_date: dateStr,
        winner_team: winner,
        loser_team: loser,
        is_shutout,
        shutout_players,
        custom_price: price,
      });
    }
  }

  // 3. Funds Sheet
  if (workbook.Sheets['funds']) {
    const fundRows: any[] = XLSX.utils.sheet_to_json(workbook.Sheets['funds'], { header: 1 });
    for (let i = 1; i < fundRows.length; i++) {
      const row = fundRows[i];
      if (!row || !row[0] || !row[1]) continue;

      const dateStr = normalizeDate(row[0]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;

      const title = String(row[1]).trim();
      let amount = 0;
      if (row[2] !== undefined && row[2] !== null) {
        const aVal = parseFloat(String(row[2]));
        if (!isNaN(aVal)) {
          amount = Math.round(aVal);
        }
      }

      const tLower = title.toLowerCase();
      let category: FundTransaction['category'] = 'OTHER';
      if (tLower.includes('banh') || tLower.includes('bóng')) {
        category = 'BALL';
      } else if (tLower.includes('sân')) {
        category = 'COURT_FEE';
      } else if (tLower.includes('nhậu') || tLower.includes('tiệc') || tLower.includes('ăn')) {
        category = 'PARTY';
      } else if (tLower.includes('quỹ') || tLower.includes('thu quỹ') || tLower.includes('tổng thu')) {
        category = 'MATCH_PENALTY';
      }

      funds.push({
        id: `fund-${i}-${Date.now()}`,
        entry_date: dateStr,
        title,
        amount,
        category,
      });
    }
  }

  return {
    players,
    playerFees,
    matches,
    funds,
    totalMatches: matches.length,
    totalFunds: funds.length,
  };
}
