// Run with: node scripts/check-report-presentation.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  module._compile(outputText, filename);
};
const { getMoneyRanks, getShutoutPairs } = require('../src/lib/report-presentation.ts');
const player = (name, totalMoney) => ({ name, totalMoney, wins: 1, losses: 1, matchesPlayed: 2, winRate: 50 });
const players = [player('Hùng', 10000), player('Ty', 30000), player('Triều', 30000), player('Mạnh', 20000), player('Hạnh', 5000), player('Thành', 5000), player('Hoàng', 0), player('Ly', -5000)];
const original = JSON.stringify(players);
const ranks = getMoneyRanks(players);
assert.deepEqual(players.map(p => ranks.get(p.totalMoney)), [3, 1, 1, 2, 4, 4, 5, 6]);
assert.equal(JSON.stringify(players), original, 'Presentation must not mutate monetary stats');
assert.equal(getMoneyRanks([]).size, 0);
assert.equal(getMoneyRanks([player('Ty', 0), player('Hùng', 0)]).size, 1);

const match = (id, winner_team, loser_team, match_date = '2026-11-01', is_shutout = false) => ({ id, winner_team, loser_team, match_date, is_shutout, custom_price: -1 });
const known = ['Hùng', 'Mạnh', 'Ty', 'Triều'];
const matches = [
  match('a', 'Hùng Mạnh', 'Ty Triều (Hùng Mạnh)'),
  match('b', 'Mạnh Hùng', 'Triều Ty (Mạnh Hùng)', '2026-11-02'),
  match('c', 'Hùng Mạnh', 'Ty Triều (Hùng Mạnh)'),
  match('d', 'Ty Triều', 'Hùng Mạnh (Ty Triều)'),
  match('e', 'Hùng Ty', 'Mạnh Triều', '2026-11-03', true),
  match('f', 'Hùng Mạnh', 'Ty Triều'),
];
const before = JSON.stringify(matches);
const pairs = getShutoutPairs(matches, known);
assert.equal(pairs.length, 3, 'Only shutouts count; reversing winner and loser creates a separate pair');
assert.deepEqual(pairs[0].winners, ['Hùng', 'Mạnh']);
assert.deepEqual(pairs[0].losers, ['Triều', 'Ty']);
assert.equal(pairs[0].count, 3, 'Reordered teammates aggregate; multiple matches on one date still count');
assert.deepEqual(pairs[0].dates, ['2026-11-02', '2026-11-01']);
assert.equal(JSON.stringify(matches), before);
const loserNotation = getShutoutPairs([match('g', 'Hùng Mạnh', 'Ty Triều (Ty)')], known)[0];
assert.deepEqual(loserNotation.winners, ['Hùng', 'Mạnh'], 'Parenthesized losers must not become winners');
assert.deepEqual(getShutoutPairs([match('h', '', '(Ty)')], known), []);
assert.deepEqual(getShutoutPairs([], known), []);
console.log('PASS: medal ties, dense ranks, non-mutation, pair direction, reordered names, dates, flag-only and empty cases.');
