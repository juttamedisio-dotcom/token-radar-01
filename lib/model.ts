import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ProtocolRecord {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: ProtocolRecord[];
  watchlist: string[];
}

export interface ModelParams {
  base_multiple: number;
  growth_floor: number;
  growth_cap: number;
  growth_weight: number;
  maturity_floor: number;
  maturity_days: number;
  maturity_range: number;
  unknown_age_days: number;
}

export const MODEL: ModelParams = {
  base_multiple: 0.35,
  growth_floor: -20,
  growth_cap: 50,
  // Growth carries a little more weight than the starter: a pre-token protocol
  // compounding TVL at this stage is the clearest launch signal we have.
  // Second revision: 0.55 instead of 0.6 so a one-week spike alone cannot
  // outrank a much larger protocol that has compounded steadily.
  growth_weight: 0.55,
  maturity_floor: 0.7,
  maturity_days: 730,
  maturity_range: 0.6,
  unknown_age_days: 365,
};

export const MODEL_VERSION = 'radar-mdl-3-rev2';

export interface BoardRow extends ProtocolRecord {
  token_status: 'pre-token' | 'live';
  age_days: number | null;
  growth_multiplier: number;
  maturity_multiplier: number;
  implied_value_usd: number;
  model: string;
  farm_steps: string[];
}

export interface RadarData {
  as_of: string;
  floor_usd: number;
  model_version: string;
  model: ModelParams;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: BoardRow[];
  live: BoardRow[];
}

const REQUIRED_FIELDS = [
  'slug',
  'name',
  'category',
  'chains',
  'tvl_usd',
  'change_7d',
  'mcap_usd',
  'listed_at',
  'gecko_id',
  'symbol',
] as const;

export function parseSnapshot(text: string): Snapshot {
  const data = JSON.parse(text) as Snapshot;
  if (typeof data.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.as_of)) {
    throw new Error('snapshot.as_of must be a YYYY-MM-DD date');
  }
  if (!Array.isArray(data.protocols) || !Array.isArray(data.watchlist)) {
    throw new Error('snapshot.protocols and snapshot.watchlist must be arrays');
  }
  for (const p of data.protocols) {
    const keys = Object.keys(p).sort();
    const want = [...REQUIRED_FIELDS].sort();
    if (keys.length !== want.length || keys.some((k, i) => k !== want[i])) {
      throw new Error(`protocol ${p.slug} does not carry exactly the ten snapshot fields`);
    }
    if (typeof p.tvl_usd !== 'number' || p.tvl_usd < 5_000_000) {
      throw new Error(`protocol ${p.slug} is below the snapshot floor`);
    }
  }
  return data;
}

export function ageDays(listedAt: string | null, asOf: string): number | null {
  if (listedAt === null) return null;
  const start = Date.UTC(...listedAt.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))) as [number, number, number]);
  const endParts = asOf.split('-').map(Number);
  const end = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
  const days = Math.round((end - start) / 86_400_000);
  return days < 0 ? 0 : days;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

export function impliedValue(p: ProtocolRecord, asOf: string, m: ModelParams = MODEL): { value: number; growth: number; maturity: number; age: number | null } {
  const age = ageDays(p.listed_at, asOf);
  const growthChange = p.change_7d === null ? 0 : clamp(p.change_7d, m.growth_floor, m.growth_cap);
  const growth = 1 + (growthChange / 100) * m.growth_weight;
  const effectiveAge = age === null ? m.unknown_age_days : age;
  const maturity = m.maturity_floor + (Math.min(effectiveAge, m.maturity_days) / m.maturity_days) * m.maturity_range;
  const value = Math.round(p.tvl_usd * m.base_multiple * growth * maturity);
  return { value, growth, maturity, age };
}

function firstChain(p: ProtocolRecord): string {
  return p.chains.length > 0 ? p.chains[0] : 'its main chain';
}

function capitalFor(p: ProtocolRecord): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function actionFor(p: ProtocolRecord, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `Supply $${capital} of USDC to ${p.name} on ${chain} and keep the position open.`;
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) {
    return `Provide $${capital} of liquidity to ${p.name}'s main pool on ${chain} and keep the position open.`;
  }
  if (c.includes('bridge')) {
    return `Bridge $${capital} of USDC to ${chain} through ${p.name} and use the bridged funds in its app.`;
  }
  if (c.includes('staking') || c.includes('restak')) {
    return `Stake $${capital} of the chain's staking asset through ${p.name} and keep the receipt.`;
  }
  if (c.includes('perpetual') || c.includes('derivative')) {
    return `Deposit $${capital} of USDC as margin on ${p.name} and open one small hedge.`;
  }
  if (c.includes('prediction')) {
    return `Fund $${capital} and place one market position on ${p.name}.`;
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return `Deposit $${capital} into a ${p.name} vault on ${chain} and keep the shares.`;
  }
  if (c.includes('stable')) {
    return `Mint or deposit $${capital} of the stable asset through ${p.name} on ${chain}.`;
  }
  if (c.includes('rwa')) {
    return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  }
  if (c.includes('insurance')) {
    return `Buy $${capital} of cover from ${p.name} on ${chain} and keep the policy.`;
  }
  return `Deposit $${capital} of USDC into ${p.name} on ${chain} and keep the position open.`;
}

function stepText(text: string, cost: string, time: string): string {
  let s = `${text} Cost: ${cost}. Time: ${time}.`;
  if (s.length > 600) s = s.slice(0, 596) + '...';
  if (s.length < 20) s += " Hold the position and check the protocol's own page.";
  return s;
}

export function farmSteps(p: ProtocolRecord, age: number | null): string[] {
  const chain = firstChain(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  return [
    stepText('Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', 'under $3 of gas for the first transaction', '5 minutes'),
    stepText(actionFor(p, capital, chain), `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`, '15 minutes to set up'),
    stepText('Make one qualifying action each week — a deposit, a borrow, a swap or a vote — and log the transaction hash the same day.', 'about $2 of gas a week', '10 minutes a week'),
    stepText(`Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, `the $${capital} stays in the position`, `${hold} days`),
    stepText("Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.", 'no fee to check, and never pay to claim', '10 minutes'),
    stepText('Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', 'nothing but the log', '5 minutes'),
  ];
}

function isPreToken(p: ProtocolRecord): boolean {
  return p.gecko_id === null && p.symbol === null;
}

export function buildRadar(snapshot: Snapshot, m: ModelParams = MODEL): { board: BoardRow[]; radar: RadarData } {
  const watch = new Set(snapshot.watchlist);
  const scored: BoardRow[] = [];
  const live: BoardRow[] = [];

  for (const p of snapshot.protocols) {
    const { value, growth, maturity, age } = impliedValue(p, snapshot.as_of, m);
    const row: BoardRow = {
      ...p,
      token_status: isPreToken(p) ? 'pre-token' : 'live',
      age_days: age,
      growth_multiplier: Math.round(growth * 10000) / 10000,
      maturity_multiplier: Math.round(maturity * 10000) / 10000,
      implied_value_usd: value,
      model: MODEL_VERSION,
      farm_steps: farmSteps(p, age),
    };
    if (row.token_status === 'pre-token') scored.push(row);
    else live.push(row);
  }

  scored.sort((a, b) => {
    if (b.implied_value_usd !== a.implied_value_usd) return b.implied_value_usd - a.implied_value_usd;
    if (b.tvl_usd !== a.tvl_usd) return b.tvl_usd - a.tvl_usd;
    return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
  });
  live.sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));

  const board = scored.map((row, i) => ({ ...row, rank: i + 1 }));
  const early = board.filter((row) => !watch.has(row.slug));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    model: m,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early.length,
    live_size: live.length,
    rows: board,
    live,
  };
  return { board, radar };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length === 0) return 'board is empty';
  const slugs = new Set<string>();
  for (const [i, row] of board.entries()) {
    if (row.rank !== i + 1) return `row ${row.slug} has rank ${row.rank}, expected ${i + 1}`;
    if (slugs.has(row.slug)) return `duplicate slug ${row.slug}`;
    slugs.add(row.slug);
    if (row.token_status !== 'pre-token') return `row ${row.slug} is not pre-token`;
    if (!Number.isFinite(row.implied_value_usd) || row.implied_value_usd < 0) return `row ${row.slug} has a bad implied value`;
    if (!Array.isArray(row.farm_steps) || row.farm_steps.length !== 6) return `row ${row.slug} must carry six farm steps`;
    for (const step of row.farm_steps) {
      if (typeof step !== 'string' || step.trim().length === 0) return `row ${row.slug} has an empty farm step`;
    }
  }
  for (let i = 1; i < board.length; i++) {
    if (board[i - 1].implied_value_usd < board[i].implied_value_usd) return 'board is not sorted by implied value';
  }
  const watch = new Set(snapshot.watchlist);
  for (const slug of watch) {
    if (!slugs.has(slug)) return `watchlist protocol ${slug} is missing from the board`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR_DATA = ${JSON.stringify(radar)};\n`;
}

export function readSnapshotFile(path: string): Snapshot {
  if (!existsSync(path)) throw new Error(`no snapshot at ${path}`);
  return parseSnapshot(readFileSync(join(path), 'utf8'));
}
