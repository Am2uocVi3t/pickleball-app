import { Match, PlayerStats, PairSynergy } from './types';
import { REAL_PLAYERS } from './players';
import { getLocalTodayStr } from './date-utils';

export const DEFAULT_FEE_PER_PLAYER = 5000;

export const DEFAULT_PLAYER_FEES: { [name: string]: number } = {
  'Hoàng': 5000,
  'Hùng': 5000,
  'HùngE': 5000,
  'Hạnh': 5000,
  'Mạnh': 5000,
  'Thành': 5000,
  'Triều': 5000,
  'Ty': 5000,
};

/**
 * Tự động nhận diện danh sách người chơi trong chuỗi dựa trên danh sách VĐV đã biết
 * Hỗ trợ nhận diện khi tên dính liền (MạnhThành -> Mạnh, Thành), hoặc có khoảng trắng, ký tự ngăn cách
 */
export function detectPlayersInTeam(
  teamStr: string,
  knownPlayers: string[] = REAL_PLAYERS
): string[] {
  if (!teamStr) return [];
  // Chuẩn hóa, bỏ dấu ngoặc đơn nếu có
  const clean = teamStr.replace(/[()]/g, ' ').trim();
  if (!clean) return [];

  // Nếu không có danh sách người chơi, fallback tách theo khoảng trắng và dấu phẩy
  if (!knownPlayers || knownPlayers.length === 0) {
    return clean
      .replace(/[,/&+]/g, ' ')
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // Sắp xếp danh sách tên người chơi theo độ dài giảm dần (để HùngE được khớp trước Hùng)
  const sortedKnown = [...knownPlayers].sort((a, b) => b.length - a.length);
  const matches: { name: string; start: number; end: number }[] = [];
  const lowerClean = clean.toLowerCase();

  for (const p of sortedKnown) {
    if (!p) continue;
    const lowerP = p.toLowerCase();
    let pos = lowerClean.indexOf(lowerP);
    while (pos !== -1) {
      const start = pos;
      const end = pos + lowerP.length;

      // Không trùng lặp vị trí đã khớp (ví dụ Hùng trong HùngE)
      const overlaps = matches.some((m) => Math.max(start, m.start) < Math.min(end, m.end));
      if (!overlaps) {
        matches.push({ name: p, start, end });
      }
      pos = lowerClean.indexOf(lowerP, pos + 1);
    }
  }

  matches.sort((a, b) => a.start - b.start);

  if (matches.length > 0) {
    const result: string[] = [];
    let lastIndex = 0;

    for (const m of matches) {
      if (m.start > lastIndex) {
        const leftover = clean.slice(lastIndex, m.start).replace(/[,/&+]/g, ' ').trim();
        const leftoverWords = leftover.split(/\s+/).map((w) => w.trim()).filter(Boolean);
        result.push(...leftoverWords);
      }
      result.push(m.name);
      lastIndex = m.end;
    }

    if (lastIndex < clean.length) {
      const leftover = clean.slice(lastIndex).replace(/[,/&+]/g, ' ').trim();
      const leftoverWords = leftover.split(/\s+/).map((w) => w.trim()).filter(Boolean);
      result.push(...leftoverWords);
    }

    return result;
  }

  return clean
    .replace(/[,/&+]/g, ' ')
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Phân tích danh sách tên người chơi từ chuỗi (đối chiếu danh sách VĐV của web)
 */
export function parseTeamPlayers(teamStr: string, knownPlayers: string[] = REAL_PLAYERS): string[] {
  return detectPlayersInTeam(teamStr, knownPlayers);
}

/**
 * Phân tích chuỗi đội thua và kiểm tra xem có ăn trắng (shutout) không
 * Ví dụ: "Hạnh Thành (Ty Triều)" -> đội thua: ["Hạnh", "Thành"], ăn trắng: ["Ty", "Triều"]
 */
export function parseLoserTeamWithShutout(
  loserStr: string,
  knownPlayers: string[] = REAL_PLAYERS
): {
  losers: string[];
  shutoutPlayers: string[];
} {
  if (!loserStr) return { losers: [], shutoutPlayers: [] };

  if (loserStr.includes('(') && loserStr.includes(')')) {
    const parts = loserStr.split('(');
    const regularPart = parts[0] || '';
    const shutoutPart = (parts[1] || '').replace(')', '');

    const losers = parseTeamPlayers(regularPart, knownPlayers);
    const shutoutPlayers = parseTeamPlayers(shutoutPart, knownPlayers);
    return { losers, shutoutPlayers };
  }

  return {
    losers: parseTeamPlayers(loserStr, knownPlayers),
    shutoutPlayers: [],
  };
}

/**
 * Tách danh sách các trận đấu từ chuỗi nhập vào theo dấu phẩy, chấm phẩy hoặc xuống dòng
 * Bảo toàn nội dung trong ngoặc đơn (ví dụ không tách bên trong (Ty Triều))
 */
export function splitMatchSegments(inputStr: string): string[] {
  if (!inputStr) return [];
  const tokens: string[] = [];
  let current = '';
  let inParen = false;

  for (let i = 0; i < inputStr.length; i++) {
    const char = inputStr[i];
    if (char === '(') inParen = true;
    if (char === ')') inParen = false;

    if (!inParen && (char === ',' || char === ';' || char === '\n' || char === '\r')) {
      if (current.trim()) {
        tokens.push(current.trim());
      }
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) {
    tokens.push(current.trim());
  }

  return tokens
    .map((t) => t.replace(/^[-*•\d+.)\s]+/, '').trim())
    .filter(Boolean);
}

/**
 * Tự động tách chuỗi kết hợp (ví dụ copy từ Zalo: Thắng ... Thua ...)
 */
export function splitCombinedText(rawText: string): { winnerStr: string; loserStr: string } | null {
  if (!rawText) return null;
  const text = rawText.trim();

  // Tìm từ khóa "Thắng" và "Thua"
  const winMatch = text.match(/(?:^|\n|\r)\s*(?:đội\s+)?(?:thắng|thang)\s*[:：\n\r\t-]?/i);
  const loseMatch = text.match(/(?:^|\n|\r)\s*(?:đội\s+)?(?:thua)\s*[:：\n\r\t-]?/i);

  if (winMatch && loseMatch && winMatch.index !== undefined && loseMatch.index !== undefined) {
    let winnerStr = '';
    let loserStr = '';

    if (winMatch.index < loseMatch.index) {
      const afterWin = winMatch.index + winMatch[0].length;
      winnerStr = text.substring(afterWin, loseMatch.index).trim();
      const afterLose = loseMatch.index + loseMatch[0].length;
      loserStr = text.substring(afterLose).trim();
    } else {
      const afterLose = loseMatch.index + loseMatch[0].length;
      loserStr = text.substring(afterLose, winMatch.index).trim();
      const afterWin = winMatch.index + winMatch[0].length;
      winnerStr = text.substring(afterWin).trim();
    }

    return { winnerStr, loserStr };
  }

  return null;
}

export interface ParseMatchesResult {
  matches: Omit<Match, 'id' | 'created_at'>[];
  isMultiple: boolean;
  count: number;
  error: string | null;
  winnerCount: number;
  loserCount: number;
}

/**
 * Phân tích chuỗi đầu vào Đội Thắng và Đội Thua để tự động tách thành nhiều trận
 */
export function parseMultipleMatches(
  winnerStr: string,
  loserStr: string,
  options: {
    selectedDate?: string;
    defaultCustomPrice?: number;
    defaultIsShutout?: boolean;
    playerList?: string[];
  } = {}
): ParseMatchesResult {
  const {
    selectedDate = getLocalTodayStr(),
    defaultCustomPrice = -1,
    defaultIsShutout = false,
    playerList = REAL_PLAYERS,
  } = options;

  const winnerSegments = splitMatchSegments(winnerStr);
  const loserSegments = splitMatchSegments(loserStr);

  const winnerCount = winnerSegments.length;
  const loserCount = loserSegments.length;

  if (winnerCount === 0 || loserCount === 0) {
    return {
      matches: [],
      isMultiple: false,
      count: 0,
      error: 'Vui lòng nhập đầy đủ thông tin Đội thắng và Đội thua.',
      winnerCount,
      loserCount,
    };
  }

  if (winnerCount !== loserCount) {
    return {
      matches: [],
      isMultiple: true,
      count: 0,
      error: `Số lượng trận không khớp: Đội thắng có ${winnerCount} trận, Đội thua có ${loserCount} trận. Vui lòng kiểm tra lại dấu phẩy ngăn cách!`,
      winnerCount,
      loserCount,
    };
  }

  const isMultiple = winnerCount > 1;
  const matches: Omit<Match, 'id' | 'created_at'>[] = [];

  for (let i = 0; i < winnerCount; i++) {
    const rawWinner = winnerSegments[i];
    const rawLoser = loserSegments[i];

    let matchIsShutout = defaultIsShutout;
    let matchShutoutPlayers = '';
    let cleanLoser = rawLoser;

    const parenMatch = rawLoser.match(/\(([^)]+)\)/);
    if (parenMatch) {
      const inside = parenMatch[1].trim();
      const lowerInside = inside.toLowerCase();
      if (lowerInside.includes('x2') || lowerInside.includes('trắng') || lowerInside.includes('shutout')) {
        matchIsShutout = true;
        cleanLoser = rawLoser.replace(/\(([^)]+)\)/, '').trim();
      } else {
        matchIsShutout = true;
        matchShutoutPlayers = inside;
      }
    }

    const winnerPlayers = detectPlayersInTeam(rawWinner, playerList);
    const loserPlayers = detectPlayersInTeam(cleanLoser, playerList);

    const winnerTeamFormatted = winnerPlayers.length > 0 ? winnerPlayers.join(' ') : rawWinner;
    let loserTeamFormatted = loserPlayers.length > 0 ? loserPlayers.join(' ') : cleanLoser;
    if (matchShutoutPlayers) {
      loserTeamFormatted += ` (${matchShutoutPlayers})`;
    }

    matches.push({
      match_date: selectedDate,
      winner_team: winnerTeamFormatted,
      loser_team: loserTeamFormatted,
      is_shutout: matchIsShutout,
      shutout_players: matchShutoutPlayers,
      custom_price: defaultCustomPrice,
    });
  }

  return {
    matches,
    isMultiple,
    count: matches.length,
    error: null,
    winnerCount,
    loserCount,
  };
}

/**
 * Tính toán phí phạt thua cho từng người trong một trận đấu
 */
export function calculateMatchFees(
  match: Match,
  defaultFee = DEFAULT_FEE_PER_PLAYER,
  playerFeeMap: { [name: string]: number } = DEFAULT_PLAYER_FEES
): { [playerName: string]: { win: number; loss: number; fee: number } } {
  const result: { [playerName: string]: { win: number; loss: number; fee: number } } = {};
  const knownPlayers = Object.keys(playerFeeMap).length > 0 ? Object.keys(playerFeeMap) : REAL_PLAYERS;

  const winners = parseTeamPlayers(match.winner_team, knownPlayers);
  const { losers, shutoutPlayers } = parseLoserTeamWithShutout(match.loser_team, knownPlayers);

  const numLosers = losers.length || 1;

  // Tính cho đội thua
  for (const player of losers) {
    const playerBase = match.custom_price > 0
      ? match.custom_price
      : (playerFeeMap[player] ?? defaultFee);
    // Trong dữ liệu cũ, dấu ngoặc chứa tên đội thắng ăn trắng; người thua nộp bình thường hoặc nếu ghi đích danh người thua bị ăn trắng
    const isShutout = shutoutPlayers.length > 0
      ? shutoutPlayers.includes(player)
      : Boolean(match.is_shutout);
    const fee = isShutout ? playerBase * 2 : playerBase;

    result[player] = {
      win: 0,
      loss: 1,
      fee: fee, // số tiền phải nộp phạt
    };
  }

  // Tính cho đội thắng
  for (const player of winners) {
    const playerBase = match.custom_price > 0
      ? match.custom_price
      : (playerFeeMap[player] ?? defaultFee);
    // Trong dữ liệu cũ, đội thắng ăn trắng được ghi nhận tên trong shutoutPlayers
    const hasShutoutReward = shutoutPlayers.includes(player);
    const fee = hasShutoutReward ? -playerBase : 0;

    result[player] = {
      win: 1,
      loss: 0,
      fee: fee,
    };
  }

  return result;
}

/**
 * Tổng hợp toàn bộ thống kê người chơi từ danh sách các trận đấu
 */
export function aggregatePlayerStats(
  matches: Match[],
  defaultFee = DEFAULT_FEE_PER_PLAYER,
  playerFeeMap: { [name: string]: number } = DEFAULT_PLAYER_FEES
): {
  playerStats: PlayerStats[];
  totalPenaltyFee: number;
} {
  const map: { [name: string]: { wins: number; losses: number; totalMoney: number } } = {};

  for (const match of matches) {
    const fees = calculateMatchFees(match, defaultFee, playerFeeMap);
    for (const [name, data] of Object.entries(fees)) {
      if (!map[name]) {
        map[name] = { wins: 0, losses: 0, totalMoney: 0 };
      }
      map[name].wins += data.win;
      map[name].losses += data.loss;
      // Trong Pickleball: người thua phải nộp tiền phạt (ghi dương trên tổng nộp vào quỹ)
      map[name].totalMoney += data.fee;
    }
  }

  let totalPenaltyFee = 0;
  const playerStats: PlayerStats[] = Object.entries(map).map(([name, data]) => {
    const matchesPlayed = data.wins + data.losses;
    const winRate = matchesPlayed > 0 ? Math.round((data.wins / matchesPlayed) * 100) : 0;
    totalPenaltyFee += data.totalMoney;

    return {
      name,
      matchesPlayed,
      wins: data.wins,
      losses: data.losses,
      winRate,
      totalMoney: data.totalMoney,
    };
  });

  // Sắp xếp người nộp phạt nhiều nhất lên đầu
  playerStats.sort((a, b) => b.totalMoney - a.totalMoney);

  return { playerStats, totalPenaltyFee };
}

/**
 * Phân tích cặp đôi: tính tỷ lệ thua chung giữa các cặp người chơi
 */
export function calculatePairSynergies(
  matches: Match[],
  knownPlayers: string[] = REAL_PLAYERS
): PairSynergy[] {
  const pairLosses: { [key: string]: { player1: string; player2: string; losses: number; total: number } } = {};

  for (const match of matches) {
    const winners = parseTeamPlayers(match.winner_team, knownPlayers);
    const { losers } = parseLoserTeamWithShutout(match.loser_team, knownPlayers);

    // Cặp thắng cùng nhau
    if (winners.length >= 2) {
      for (let i = 0; i < winners.length; i++) {
        for (let j = i + 1; j < winners.length; j++) {
          const key = [winners[i], winners[j]].sort().join(' & ');
          if (!pairLosses[key]) {
            const sorted = [winners[i], winners[j]].sort();
            pairLosses[key] = { player1: sorted[0], player2: sorted[1], losses: 0, total: 0 };
          }
          pairLosses[key].total += 1;
        }
      }
    }

    // Cặp thua cùng nhau
    if (losers.length >= 2) {
      for (let i = 0; i < losers.length; i++) {
        for (let j = i + 1; j < losers.length; j++) {
          const key = [losers[i], losers[j]].sort().join(' & ');
          if (!pairLosses[key]) {
            const sorted = [losers[i], losers[j]].sort();
            pairLosses[key] = { player1: sorted[0], player2: sorted[1], losses: 0, total: 0 };
          }
          pairLosses[key].total += 1;
          pairLosses[key].losses += 1;
        }
      }
    }
  }

  const result: PairSynergy[] = Object.values(pairLosses).map((item) => {
    const lossRate = item.total > 0 ? Math.round((item.losses / item.total) * 100) : 0;
    return {
      player1: item.player1,
      player2: item.player2,
      togetherMatches: item.total,
      togetherLosses: item.losses,
      togetherWins: item.total - item.losses,
      lossRate,
    };
  });

  // Sắp xếp các cặp thua nhiều nhất hoặc đánh nhiều trận nhất
  result.sort((a, b) => b.togetherLosses - a.togetherLosses);
  return result;
}
