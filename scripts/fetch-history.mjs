// Reads the cube's full change history from CubeCobra and writes data/history.json.
// Run: node scripts/fetch-history.mjs   (Node 20 or newer, nothing to install)
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SITE = 'https://cubecobra.com';

export const needOf = d => {
  // Each entry is one mana symbol. Any one of its letters pays for it, so hybrid means either color.
  const out = new Set();
  const add = s => {
    const p = String(s).toUpperCase().split(/[-/]/);
    if (p.every(x => /^[WUBRG]$/.test(x))) out.add([...p].sort().join(''));
  };
  (d.parsed_cost || []).forEach(add);
  const rules = (d.oracle_text || '').replace(/\([^)]*\)/g, '').replace(/\badds? [^.\n]*/gi, '');
  for (const m of rules.matchAll(/\{([^}]+)\}/g)) add(m[1]);
  return [...out];
};

export const kindOf = d => {
  if (/\bLand\b/.test(d.type || '')) return 'L';
  const cost = new Set((d.parsed_cost || []).flatMap(s => String(s).toUpperCase().split(/[-/]/)).filter(x => /^[WUBRG]$/.test(x)));
  if (cost.size === 1) return [...cost][0];
  if (cost.size > 1) return 'M';
  return (d.color_identity || []).length > 1 ? 'M' : 'C';
};

export function build(posts, details) {
  const info = new Map(details.filter(Boolean).map(d => [d.scryfall_id, d]));
  const cards = [], seen = new Map(), tags = [], tagAt = new Map();
  const card = c => {
    const id = c.cardID;
    if (!seen.has(id)) {
      const d = info.get(id) || {};
      seen.set(id, cards.length);
      cards.push([id, d.name || c.name || 'Unknown card', kindOf(d), d.cmc || 0, needOf(d)]);
    }
    return seen.get(id);
  };
  const tag = c => (c.tags || []).map(t => {
    const k = t.replace(/^[^a-z0-9+\-]+/i, '').toLowerCase();
    if (!tagAt.has(k)) { tagAt.set(k, tags.length); tags.push(k); }
    return tagAt.get(k);
  });
  const events = [];
  for (const p of [...posts].sort((a, b) => a.date - b.date)) {
    const m = p.changelog?.mainboard;
    if (!m) continue;
    const swaps = m.swaps || [];
    const add = [...(m.adds || []), ...swaps.map(s => s.card)].filter(Boolean).map(c => [card(c), tag(c)]);
    const out = [...(m.removes || []), ...swaps].filter(r => r.oldCard).map(r => card(r.oldCard));
    const edit = (m.edits || []).filter(e => e.newCard && e.oldCard &&
      (e.newCard.cardID !== e.oldCard.cardID || JSON.stringify(e.newCard.tags || []) !== JSON.stringify(e.oldCard.tags || [])))
      .map(e => [card(e.oldCard), card(e.newCard), tag(e.newCard)]);
    if (add.length || out.length || edit.length) events.push([+p.date, add, out, edit]);
  }
  return { cards, tags, events };
}

async function post(path, body) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(SITE + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'counter-cube-movie (+https://github.com/KhanAppsDev/counter-cube)' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(`${path} answered ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i === 4) throw e;
      await new Promise(f => setTimeout(f, 3000 * i));
    }
  }
}

async function main() {
  const { cubeId } = JSON.parse(await readFile('config.json', 'utf8'));
  let posts = [], lastKey = null;
  for (let page = 0; page < 500; page++) {
    const j = await post('/cube/getmorechangelogs', { cubeId, lastKey });
    posts = posts.concat(j.posts || []);
    lastKey = j.lastKey;
    if (!lastKey || !(j.posts || []).length) break;
  }
  if (!posts.length) throw new Error('CubeCobra returned no history');
  const ids = new Set();
  for (const p of posts) {
    const m = p.changelog?.mainboard || {};
    for (const c of [...(m.adds || []), ...(m.removes || []).map(x => x.oldCard), ...(m.swaps || []).flatMap(x => [x.card, x.oldCard]), ...(m.edits || []).flatMap(x => [x.newCard, x.oldCard])])
      if (c?.cardID) ids.add(c.cardID);
  }
  const list = [...ids], details = [];
  for (let i = 0; i < list.length; i += 400) details.push(...((await post('/cube/api/getdetailsforcards', { cards: list.slice(i, i + 400) })).details || []));
  const h = build(posts, details);
  let old = null;
  try { old = JSON.parse(await readFile('data/history.json', 'utf8')); } catch {}
  if (old && !old.sample && old.events.length > h.events.length) throw new Error('New history is shorter than the saved one, so it was not kept');
  await mkdir('data', { recursive: true });
  await writeFile('data/history.json', JSON.stringify(h));
  const n = h.events.reduce((s, e) => s + e[1].length - e[2].length, 0);
  console.log(`${h.events.length} changes, ${h.cards.length} different cards, ${n} cards in the cube now`);
}

if (process.argv[1]?.endsWith('fetch-history.mjs')) main().catch(e => { console.error(e.message); process.exit(1); });
