#!/usr/bin/env node
/**
 * build-maps.js — P0.5 data foundation for live TD control.
 * For every processed operator, scrape the wiki to produce an authoritative,
 * DOCUMENTED map of:
 *   - createType : the COMP.create() token = the Summary {{...|opClass=<token>_Class}} minus "_Class"
 *                  (e.g. Noise TOP -> noiseTOP, Geometry COMP -> geometryCOMP).
 *   - family     : the ending of that token (CHOP to TOP is a TOP).
 *   - inputs     : how many inputs the page lists; 0 means it can only be linked, never wired.
 *   - params     : label -> { parName, type, menu: {itemLabel: itemName} } from {{Parameter}}/{{ParameterItem}}.
 * Output: wiki/data/maps/operators.json  (consumed by td_create_operator / td_set_parameter / builders).
 * Deterministic, verify-or-omit: a page that fails to fetch or lacks opClass is logged, never guessed.
 */
import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { fetchWikitext, parseWikitext, countInputs } from './scrape-operator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROCESSED = join(__dirname, '..', 'wiki', 'data', 'processed');
const OUTDIR = join(__dirname, '..', 'wiki', 'data', 'maps');
const STAMP = process.argv[2] || '2026-06-26T00:00:00.000Z';
const CONCURRENCY = 8;

function titleFor(j) {
  if (j.sourceFile) return j.sourceFile.split(/[\\/]/).pop().replace(/\.html?$/i, '').replace(/^Experimental[-:]/i, '');
  if (j.name) return j.name.trim().replace(/^Experimental[-:]\s*/i, '').replace(/\s+/g, '_');
  return null;
}

async function main() {
  const files = (await fs.readdir(PROCESSED)).filter(f => f.endsWith('.json'));
  const map = {};
  const report = { total: files.length, ok: 0, noOpClass: [], failed: [] };

  async function worker(f) {
    let j;
    try { j = JSON.parse(await fs.readFile(join(PROCESSED, f), 'utf8')); } catch { report.failed.push(f + ' (bad json)'); return; }
    const id = j.id || f.replace(/\.json$/, '');
    const title = titleFor(j);
    if (!title) { report.failed.push(f + ' (no title)'); return; }
    try {
      const wt = await fetchWikitext(title);
      const opClass = (wt.match(/\|\s*opClass\s*=\s*(?:Experimental:)?([A-Za-z0-9_]+)/) || [])[1];
      const createType = opClass ? opClass.replace(/_Class$/, '') : null;
      if (!createType) report.noOpClass.push(id);
      // label -> {parName, type, menu}; also indexed by parName. The operator's own pages come
      // before shared ones, so on a duplicate label the first definition wins.
      const params = {};
      const parsed = parseWikitext(wt).parameters;
      const byParName = {};
      const addLabel = (label, entry) => { if (label && !params[label]) params[label] = entry; };
      // Parameters inside sequence blocks have generic labels ("Name", "Value"), so they claim labels last.
      for (const p of [...parsed.filter(q => !q.sequence), ...parsed.filter(q => q.sequence)]) {
        const label = p.label || p.name;
        const entry = { parName: p.name, type: p.type };
        if (p.sequence) entry.sequence = p.sequence;
        if (p.menuItems) {
          entry.menu = {};
          for (const mi of p.menuItems) if (mi.name) entry.menu[mi.label || mi.name] = mi.name;
        }
        if (p.components) {
          entry.components = p.components.map(c => c.name);
          for (const c of p.components) {
            if (c.name === p.name) continue;                // compound lists may repeat the parameter itself
            const ce = { parName: c.name, type: p.type, componentOf: p.name };
            if (p.sequence) ce.sequence = p.sequence;
            byParName[c.name] = ce;
            addLabel(`${label} ${c.label || c.name.slice(p.name.length).toUpperCase()}`, ce);
            if (c.label && c.label.length > 3) addLabel(c.label, ce);
          }
        }
        byParName[p.name] = entry;
        addLabel(label, entry);
      }
      Object.assign(params, byParName);                   // an exact scripting name always resolves to itself
      map[id] = {
        name: j.name,
        family: (String(createType).match(/(CHOP|COMP|TOP|SOP|POP|DAT|MAT)$/) || [])[1] || j.category,
        createType,
        inputs: countInputs(wt),
        url: `https://docs.derivative.ca/${title}`,
        params,
      };
      report.ok++;
    } catch (e) {
      report.failed.push(`${id} (${title}): ${e.message}`);
    }
  }

  const queue = [...files];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => { while (queue.length) await worker(queue.shift()); }));

  await fs.mkdir(OUTDIR, { recursive: true });
  const out = {
    schemaVersion: '1.0',
    description: 'Authoritative create() tokens and parameter scripting-names per operator, scraped from docs.derivative.ca (Summary opClass + {{Parameter}} templates).',
    _provenance: [{ fact: 'createType = wiki Summary opClass minus "_Class"; parName = {{Parameter|parName}}', url: 'https://docs.derivative.ca/api.php?action=parse&prop=wikitext', fetchedAt: STAMP }],
    generatedAt: STAMP,
    operators: Object.fromEntries(Object.entries(map).sort(([a], [b]) => (a < b ? -1 : 1))),  // stable order, readable diffs
  };
  await fs.writeFile(join(OUTDIR, 'operators.json'), JSON.stringify(out, null, 2) + '\n');

  const withType = Object.values(map).filter(m => m.createType).length;
  console.log(`maps: ${report.ok}/${report.total} ops mapped; ${withType} with createType; ${report.noOpClass.length} missing opClass; ${report.failed.length} failed`);
  if (report.noOpClass.length) console.log('no opClass:', report.noOpClass.slice(0, 30).join(', '));
  if (report.failed.length) console.log('failed:', report.failed.slice(0, 20).join(', '));
}
main().catch(e => { console.error(e); process.exit(1); });
