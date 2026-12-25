#!/usr/bin/env node
/**
 * scrape-python-class.js — WP6.3: extend Python API coverage by scraping missing
 * "<Name> Class" pages from docs.derivative.ca (Category:Python_Reference).
 *
 * Deterministic: parses the official {{TDClassSummary}} / {{ClassMember}} / {{ClassMethod}}
 * templates from wikitext. No synthesis — verify-or-omit on fetch failure.
 *
 * CLI: node scripts/scrape-python-class.js <Name>       # prints parsed summary (test)
 *      node scripts/scrape-python-class.js --all <ts>     # add classes missing locally
 *      node scripts/scrape-python-class.js --refresh <ts> # rebuild every local class from the docs;
 *                                                         # a class whose page is gone is reported
 */
import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { findTemplateBlocks, parseFields, fetchWikitext, cleanMarkup } from './scrape-operator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIR = join(__dirname, '..', 'wiki', 'data', 'python-api');
const API = 'https://docs.derivative.ca/api.php';
const CONCURRENCY = 6;
const CAP = 600;

/** Pull <syntaxhighlight> code samples out of a doc text. */
function splitExamples(text) {
  const examples = [];
  const prose = (text || '').replace(/<syntaxhighlight([^>]*)>([\s\S]*?)<\/syntaxhighlight>/g, (_, attrs, code) => {
    if (/\binline\b/.test(attrs)) return `<code>${code}</code>`;
    if (code.trim()) examples.push(code.replace(/^\n+|\s+$/g, ''));
    return '';
  });
  return { prose, examples };
}

function clean(s) {
  return cleanMarkup(splitExamples(s).prose);
}

/** Split "a, b=(1,2), *c" on top-level commas. */
function splitArgs(argList) {
  const out = []; let depth = 0, cur = '';
  for (const ch of argList) {
    if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

/** Method text = prose + "*arg - description" bullets + samples. Bullets naming an argument document it. */
function parseMethod(f) {
  const name = f.name.trim();
  const call = cleanMarkup(f.call || '');
  const signature = !call ? `${name}()` : (call.startsWith(name) || name === '[]' ? call : `${name}${call}`);
  const open = signature.indexOf('('), close = signature.lastIndexOf(')');
  const parameters = (open >= 0 && close > open && name !== '[]' ? splitArgs(signature.slice(open + 1, close)) : [])
    .map(arg => ({ name: arg, type: 'Any', description: '' }));
  const bare = n => n.split(/[=:]/)[0].replace(/[*.\s]/g, '').toLowerCase();
  const { prose, examples } = splitExamples(f.text);
  const rest = [];
  for (const line of prose.split('\n')) {
    const m = line.match(/^\s*\*+\s*([A-Za-z_][\w*.]*)\s*(?:-|–|:)\s*(.+)$/);
    const target = m && parameters.find(q => bare(q.name) === bare(m[1]));
    if (target) target.description = cleanMarkup(m[2]); else rest.push(line);
  }
  const out = { name, signature, returns: clean(f.returns || ''), parameters, description: cleanMarkup(rest.join('\n')) };
  if (examples.length) out.examples = examples;
  return out;
}

function categoryFor(className) {
  if (/(CHOP|TOP|SOP|DAT|MAT|COMP|POP)$/.test(className)) return 'Operator';
  if (/(COMP)$/.test(className)) return 'Component';
  if (/^(UI|Pane|Panel|Monitor)/.test(className)) return 'UI';
  return 'General';
}

export function parseClassWikitext(wt, className) {
  const out = { members: [], methods: [], description: '', inherits: '' };
  const summ = findTemplateBlocks(wt, 'TDClassSummary')[0];
  if (summ) out.description = clean(parseFields(summ).summary);
  const opSumm = findTemplateBlocks(wt, 'OPClassSummary')[0];
  if (!out.description && opSumm) {        // what the docs template renders for operator classes
    const f = parseFields(opSumm);
    const op = `${clean(f.OPlabel)} ${clean(f.OPfamily)}`.trim();
    if (op) out.description = `References a specific ${op}. Inherits the members and methods of the ${clean(f.OPfamily)} and OP classes.`;
  }
  out.inherits = findTemplateBlocks(wt, 'ClassInheritance')
    .map(b => clean(parseFields(b).class)).filter(Boolean).join(', ');   // nearest ancestor first

  for (const block of findTemplateBlocks(wt, 'ClassMember')) {
    const f = parseFields(block);
    if (!f.name) continue;
    const { prose, examples } = splitExamples(f.text);
    const member = {
      name: f.name.trim(),
      returnType: clean(f.type),
      readOnly: (f.set || '').trim() !== '1',
      description: cleanMarkup(prose),
    };
    if (examples.length) member.examples = examples;
    out.members.push(member);
  }
  for (const block of findTemplateBlocks(wt, 'ClassMethod')) {
    const f = parseFields(block);
    if (!f.name) continue;
    out.methods.push(parseMethod(f));
  }
  // de-dup by name within each collection
  for (const k of ['members', 'methods']) {
    const seen = new Set();
    out[k] = out[k].filter(x => (seen.has(x.name) ? false : seen.add(x.name)));
  }
  return out;
}

async function classMembers() {
  let cont = '', all = [];
  for (let i = 0; i < 6; i++) {
    const url = `${API}?action=query&list=categorymembers&cmtitle=Category:Python_Reference&cmlimit=500&format=json${cont ? '&cmcontinue=' + encodeURIComponent(cont) : ''}`;
    const j = await (await fetch(url, { headers: { 'User-Agent': 'td-mcp-docs-sync/3.0' } })).json();
    all.push(...(j.query.categorymembers || []).map(m => m.title));
    if (j.continue && j.continue.cmcontinue) cont = j.continue.cmcontinue; else break;
  }
  return all.filter(t => / Class$/.test(t) && !t.includes(':')).map(t => t.replace(/ Class$/, ''));
}

async function main() {
  const STAMP = process.argv[3] || '2026-06-25T00:00:00.000Z';
  const wantClasses = await classMembers();                 // class names (no " Class")
  const index = JSON.parse(await fs.readFile(join(DIR, 'index.json'), 'utf8'));
  const localNames = new Set((index.classes || []).map(c => (typeof c === 'string' ? c : c.className).toLowerCase()));
  const sanitize = n => `${n.replace(/[^a-zA-Z0-9]/g, '_')}.json`;
  // also treat existing files as present
  for (const f of (await fs.readdir(DIR))) if (f.endsWith('.json') && f !== 'index.json') localNames.add(f.replace(/\.json$/, '').toLowerCase());

  const missing = wantClasses.filter(n => !localNames.has(n.toLowerCase())).slice(0, CAP);
  const report = { wantClasses: wantClasses.length, alreadyLocal: localNames.size, missing: missing.length, created: [], empty: [], failed: [] };

  const newEntries = [];
  async function worker(name) {
    const file = join(DIR, sanitize(name));
    try { await fs.access(file); report.empty.push(`${name} (file exists)`); return; } catch { /* create */ }
    try {
      const wt = await fetchWikitext(`${name}_Class`);
      const parsed = parseClassWikitext(wt, name);
      if (!parsed.members.length && !parsed.methods.length && (!parsed.description || /^References a specific /.test(parsed.description))) { report.empty.push(name); return; }
      const obj = {
        className: name, displayName: name, category: categoryFor(name),
        description: parsed.description, inherits: parsed.inherits || undefined,
        members: parsed.members, methods: parsed.methods,
        url: `https://docs.derivative.ca/${name.replace(/[^a-zA-Z0-9]/g, '_')}_Class`,
        sourceUrl: `${API}?action=parse&page=${encodeURIComponent(name + '_Class')}&prop=wikitext`,
        lastUpdated: STAMP, processingVersion: '3.0.0',
        _provenance: [{ fact: `scraped from the ${name} Class wiki page`, url: `https://docs.derivative.ca/${name.replace(/[^a-zA-Z0-9]/g, '_')}_Class`, fetchedAt: STAMP }],
      };
      await fs.writeFile(file, JSON.stringify(obj, null, 2) + '\n');
      newEntries.push(name);
      report.created.push(`${name} (${parsed.members.length}m/${parsed.methods.length}M)`);
    } catch (e) {
      report.failed.push(`${name}: ${e.message}`);
    }
  }
  const queue = [...missing];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => { while (queue.length) await worker(queue.shift()); }));

  if (newEntries.length) await writeIndex(STAMP);

  console.log(`Python classes: want ${report.wantClasses}, missing ${report.missing}, created ${report.created.length}, empty ${report.empty.length}, failed ${report.failed.length}`);
  console.log('created:', report.created.slice(0, 60).join(', '));
  if (report.failed.length) console.log('failed:', report.failed.slice(0, 15).join(', '));
}

/** index.json is derived: always rebuild it from the class files. */
async function writeIndex(STAMP) {
  const classes = []; let totalMembers = 0, totalMethods = 0;
  for (const f of (await fs.readdir(DIR)).filter(f => f.endsWith('.json') && f !== 'index.json')) {
    const c = JSON.parse(await fs.readFile(join(DIR, f), 'utf8'));
    classes.push(c.className); totalMembers += c.members.length; totalMethods += c.methods.length;
  }
  classes.sort((a, b) => a.localeCompare(b, 'en'));
  const index = { classes, stats: { totalClasses: classes.length, totalMembers, totalMethods, lastProcessed: STAMP }, lastUpdated: STAMP };
  await fs.writeFile(join(DIR, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`index: ${classes.length} classes, ${totalMembers} members, ${totalMethods} methods`);
}

async function refresh() {
  const STAMP = process.argv[3] || new Date().toISOString();
  const files = (await fs.readdir(DIR)).filter(f => f.endsWith('.json') && f !== 'index.json');
  const gone = [], failed = [];
  let ok = 0, members = 0, methods = 0;
  const queue = [...files];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const f = queue.shift();
      const old = JSON.parse(await fs.readFile(join(DIR, f), 'utf8'));
      const name = old.className;
      const title = name === 'td' ? 'Td_Module' : `${name}_Class`;
      try {
        const p = parseClassWikitext(await fetchWikitext(title), name);
        const url = `https://docs.derivative.ca/${title.replace(/ /g, '_')}`;
        const obj = {
          className: name, displayName: old.displayName || name, category: categoryFor(name),
          description: p.description || cleanMarkup(old.description), inherits: p.inherits || undefined,
          members: p.members, methods: p.methods, url,
          sourceUrl: `${API}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext`,
          lastUpdated: STAMP, processingVersion: '3.0.0',
          _provenance: [{ fact: `scraped from the ${title} wiki page`, url, fetchedAt: STAMP }],
        };
        await fs.writeFile(join(DIR, f), JSON.stringify(obj, null, 2) + '\n');
        ok++; members += p.members.length; methods += p.methods.length;
      } catch (e) { (/doesn't exist/.test(e.message) ? gone : failed).push(`${name}: ${e.message}`); }
    }
  }));
  await writeIndex(STAMP);
  console.log(`Refreshed ${ok}/${files.length} classes: ${members} members, ${methods} methods`);
  if (gone.length) console.log('no docs page (left untouched, review):', gone.join('; '));
  if (failed.length) console.log('failed:', failed.join('; '));
}

// Everything below is CLI-only, so importing parseClassWikitext has no side effects.
const isCli = process.argv[1] && process.argv[1].endsWith('scrape-python-class.js');
if (isCli && process.argv[2] === '--refresh') {
  refresh().catch(e => { console.error(e); process.exit(1); });
} else if (isCli && process.argv[2] && process.argv[2] !== '--all') {
  const name = process.argv[2];
  fetchWikitext(`${name}_Class`).then(wt => {
    const r = parseClassWikitext(wt, name);
    console.log(`${name}: ${r.members.length} members, ${r.methods.length} methods, inherits=${r.inherits || '-'}`);
    console.log('members:', r.members.slice(0, 8).map(m => `${m.name}:${m.returnType}${m.readOnly ? '(ro)' : ''}`).join(', '));
    console.log('methods:', r.methods.slice(0, 8).map(m => m.name).join(', '));
  }).catch(e => { console.error('ERROR:', e.message); process.exit(1); });
} else if (isCli && process.argv[2] === '--all') {
  main().catch(e => { console.error(e); process.exit(1); });
}
