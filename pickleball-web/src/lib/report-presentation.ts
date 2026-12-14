import { parseLoserTeamWithShutout, parseTeamPlayers } from './calculations';
import type { Match, PlayerStats } from './types';

/** Dense ranks by distinct amounts: 1, 1, 2, 3, 4. No fee recalculation. */
export function getMoneyRanks(players: PlayerStats[]) {
  const amounts = Array.from(new Set(players.map(player => player.totalMoney))).sort((a, b) => b - a);
  return new Map(amounts.map((amount, index) => [amount, index + 1]));
}

interface ShutoutPair {
  key: string;
  winners: string[];
  losers: string[];
  count: number;
  dates: string[];
}

/** Team roles come from the match, not the position of names inside parentheses. */
export function getShutoutPairs(matches: Match[], knownPlayers?: string[]): ShutoutPair[] {
  const pairs = new Map<string, ShutoutPair>();
  const canonical = (names: string[]) => Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, 'vi'));
  for (const match of matches) {
    const parsed = parseLoserTeamWithShutout(match.loser_team, knownPlayers);
    if (!match.is_shutout && parsed.shutoutPlayers.length === 0) continue;
    const winners = canonical(parseTeamPlayers(match.winner_team, knownPlayers));
    const losers = canonical(parsed.losers);
    if (winners.length === 0 || losers.length === 0) continue;
    // A reversed result is a different matchup; reordered teammates are the same pair.
    const key = JSON.stringify([winners, losers]);
    const entry = pairs.get(key) || { key, winners, losers, count: 0, dates: [] };
    entry.count += 1;
    if (!entry.dates.includes(match.match_date)) entry.dates.push(match.match_date);
    pairs.set(key, entry);
  }
  return Array.from(pairs.values())
    .map(pair => ({ ...pair, dates: pair.dates.sort((a, b) => b.localeCompare(a)) }))
    .sort((a, b) => b.count - a.count || b.dates[0].localeCompare(a.dates[0]) || a.key.localeCompare(b.key, 'vi'));
}
