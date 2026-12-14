// TypeScript definitions for Pickleball Management

export interface Match {
  id: string;
  match_date: string; // YYYY-MM-DD
  winner_team: string; // e.g. "Hùng Nam"
  loser_team: string; // e.g. "Duy Tuấn" or "Duy Tuấn (Duy)"
  is_shutout: boolean; // Ăn trắng (double fee)
  shutout_players?: string;
  custom_price: number; // -1 if default fee
  note?: string;
  created_at?: string;
}

export interface FundTransaction {
  id: string;
  entry_date: string; // YYYY-MM-DD
  title: string;
  category: 'MATCH_PENALTY' | 'COURT_FEE' | 'BALL' | 'PARTY' | 'OTHER';
  amount: number; // positive = income, negative = expense
  created_by?: string;
  created_at?: string;
}

export interface PlayerStats {
  name: string;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate: number; // percentage 0 - 100
  totalMoney: number; // net amount (positive = won, negative = lost/fee owed)
}

export interface PairSynergy {
  player1: string;
  player2: string;
  togetherMatches: number;
  togetherLosses: number;
  togetherWins: number;
  lossRate: number; // percentage
}

export interface MonthlyStatsSummary {
  startDate: string;
  endDate: string;
  totalMatches: number;
  totalLossPenalty: number;
  totalFundChange: number;
  finalTotal: number;
  topWinner?: PlayerStats;
  topSponsor?: PlayerStats; // highest fee contributor
  players: PlayerStats[];
}
