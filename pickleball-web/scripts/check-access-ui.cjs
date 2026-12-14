// Read-only UI permission checks with synthetic data; no network or database writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
  return originalResolve.call(this, request.startsWith('@/')
    ? path.resolve(__dirname, '../src', request.slice(2)) : request, ...args);
};
for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  module._compile(outputText, filename);
};

const { ClubAccessContext } = require('../src/components/common/ClubAccess.tsx');
const { FundView } = require('../src/components/funds/FundView.tsx');
const { DailyRecapCard } = require('../src/components/matches/DailyRecapCard.tsx');
const { Header } = require('../src/components/common/Header.tsx');
const failWrite = async () => { throw new Error('A render must never perform a write'); };
const date = new Date();
const dateStr = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-01`;
const match = { id: 'fixture-match', match_date: dateStr, winner_team: 'A B', loser_team: 'C D', custom_price: -1, is_shutout: false };
const fund = { id: 'fixture-fund', entry_date: dateStr, title: 'Permission fixture', category: 'OTHER', amount: 1000 };
const render = (role, component, props) => renderToStaticMarkup(React.createElement(ClubAccessContext.Provider,
  { value: role }, React.createElement(component, props)));

for (const role of ['viewer', 'editor', 'admin']) {
  const editable = role !== 'viewer';
  const funds = render(role, FundView, { funds: [fund], matches: [match], onAddTransaction: failWrite, onDeleteTransaction: failWrite });
  assert.ok(funds.includes('Permission fixture'), `${role} can view actual rows`);
  assert.equal(funds.includes('Ghi nhận thu / chi quỹ'), editable, `${role} fund form`);
  assert.equal(funds.includes('Xóa giao dịch'), editable, `${role} fund delete control`);
  assert.ok(funds.includes('Copy ảnh'), `${role} can export reports`);
  const daily = render(role, DailyRecapCard, { selectedDate: dateStr, matches: [match], onEditMatch: failWrite, onDeleteMatch: failWrite });
  assert.equal(daily.includes('title="Sửa"'), editable, `${role} match edit`);
  assert.equal(daily.includes('title="Xóa"'), editable, `${role} match delete`);
  const header = render(role, Header, { activeTab: 'matches', setActiveTab: () => {} });
  assert.ok(header.includes(editable ? 'Nhập trận' : 'Trận đấu'));
}
console.log('PASS: viewer/editor/admin see data; only editors/admins see match/fund mutation controls; viewer exports remain available.');
