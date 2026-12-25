#!/usr/bin/env node
/**
 * scrape-operator.js — deterministic TouchDesigner operator scraper (WP6.0).
 *
 * Fetches a wiki page's WIKITEXT (not rendered HTML) and parses the official
 * {{Parameter}} / {{ParameterItem}} templates. This is the reliable signal that
 * distinguishes a real parameter ({{Parameter|parName=...}}) from its menu options
 * ({{ParameterItem|itemName=...}}) — the exact distinction the original pipeline lost,
 * which produced fabricated params named "point"/"P"/"float"/"1".
 *
 * NO LLM, NO synthesis: every emitted parameter corresponds to a {{Parameter}} block
 * on the live page. Verify-or-omit: on fetch failure nothing is written.
 *
 * CLI:  node scripts/scrape-operator.js <Title>      # prints parsed JSON (for testing)
 */
const API = 'https://docs.derivative.ca/api.php';

/** Find top-level {{name ...}} blocks with correct nested-brace matching. */
export function findTemplateBlocks(text, name) {
  const blocks = [];
  let i = 0;
  while (i < text.length) {
    const idx = text.indexOf('{{' + name, i);
    if (idx === -1) break;
    const after = text[idx + 2 + name.length];
    if (after && /[A-Za-z]/.test(after)) { i = idx + 2; continue; } // e.g. ParameterPage vs Parameter
    let depth = 0, j = idx, end = -1;
    for (; j < text.length - 1; j++) {
      if (text[j] === '{' && text[j + 1] === '{') { depth++; j++; }
      else if (text[j] === '}' && text[j + 1] === '}') { depth--; j++; if (depth === 0) { end = j + 1; break; } }
    }
    if (end === -1) break;
    blocks.push(text.slice(idx, end));
    i = end;
  }
  return blocks;
}

/** Parse the top-level |key=value fields of a template body, ignoring nested templates. */
export function parseFields(body) {
  // strip nested templates so their |key= don't leak into this level
  let depth = 0, flat = '';
  for (let k = 0; k < body.length; k++) {
    if (body[k] === '{' && body[k + 1] === '{') { depth++; k++; continue; }
    if (body[k] === '}' && body[k + 1] === '}') { depth--; k++; continue; }
    if (depth === 1) flat += body[k]; // depth 1 = this template's own level
  }
  const fields = {};
  const re = /\|\s*([A-Za-z0-9_]+)\s*=/g;
  let m, last = null, lastKey = null;
  while ((m = re.exec(flat)) !== null) {
    if (lastKey !== null) fields[lastKey] = flat.slice(last, m.index).trim();
    lastKey = m[1]; last = re.lastIndex;
  }
  if (lastKey !== null) fields[lastKey] = flat.slice(last).trim();
  return fields;
}

/** Reduce wiki markup to plain text: links to their label, tags and comments dropped. */
export function cleanMarkup(s) {
  return (s || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1')
    .replace(/<code>([^<]*)<\/code>/g, '`$1`')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/**
 * Compound parameters document their real scripting names as {{ParameterItem}}s:
 * XYZ t -> tx, ty, tz; Float length -> length, lengthunit; Toggle cue -> cue, cuepulse.
 * Those are parameters of their own, not menu entries.
 */
export function isComponentList(parType, parName, itemNames) {
  if (/menu/i.test(parType || '') || !itemNames.length) return false;
  return itemNames.every(n => n.startsWith(parName)) && itemNames.some(n => n !== parName);
}

/**
 * How many inputs the page lists. 0: nothing can be wired into this operator, it is linked through
 * parameters instead. The docs list one entry for operators that take any number (Composite, Merge).
 */
export function countInputs(wikitext) {
  const seen = new Set();
  for (const block of findTemplateBlocks(wikitext, 'InputsPage')) {
    for (const m of block.matchAll(/inputIndex\s*=\s*(\d+)/g)) seen.add(m[1]);
  }
  return seen.size;
}

/** Parse a full wikitext page into { description, parameters[] }. */
export function parseWikitext(wikitext) {
  const result = { description: '', parameters: [] };

  // Description from the {{Summary}} block's long/short field
  const sum = findTemplateBlocks(wikitext, 'Summary')[0];
  if (sum) {
    const f = parseFields(sum);
    result.description = cleanMarkup(f.long || f.short || '');
  }

  // parName -> page name, from the enclosing {{ParameterPage}} blocks
  const pageOf = new Map();
  for (const pg of findTemplateBlocks(wikitext, 'ParameterPage')) {
    const pageName = cleanMarkup(parseFields(pg).pageName);
    for (const b of findTemplateBlocks(pg, 'Parameter')) {
      const n = (parseFields(b).parName || '').trim();
      if (n && pageName && !pageOf.has(n)) pageOf.set(n, pageName);
    }
  }

  const seen = new Set();
  // A sequence parameter (vec, const, ...) nests the parameters of its first block in |sequenceItems=.
  // They are parameters of their own (vec0name, vec0valuex): list them right after their header.
  const queue = findTemplateBlocks(wikitext, 'Parameter').map(block => ({ block, sequence: '', page: '' }));
  while (queue.length) {
    const { block: whole, sequence, page } = queue.shift();
    const nested = findTemplateBlocks(whole.slice(2), 'Parameter');
    const block = nested.reduce((s, n) => s.replace(n, () => ''), whole); // so their items don't leak into this one
    const f = parseFields(block);
    let name = (f.parName || '').trim();
    // a few pages give the label here ("Verify Client"); scripting names never contain spaces
    if (/\s/.test(name)) name = name.replace(/\s+/g, '').toLowerCase();
    if (nested.length) {
      const inner = { sequence: name || sequence, page: pageOf.get(name) || page };
      queue.unshift(...nested.map(n => ({ block: n, ...inner })));
    }
    if (!name || seen.has(name)) continue; // no parName: not a real parameter; first definition wins
    seen.add(name);
    const param = {
      name,
      label: cleanMarkup(f.parLabel),
      type: (f.parType || '').trim(),
      page: pageOf.get(name) || page,
      description: cleanMarkup(f.parSummary),
      readOnly: /true/i.test(f.parReadOnly || ''),
    };
    if (sequence) param.sequence = sequence;
    if (f.hidden && /true/i.test(f.hidden)) param.hidden = true;
    if (f.deprecated && /true/i.test(f.deprecated)) param.deprecated = true;
    // nested {{ParameterItem}} -> menuItems
    const items = findTemplateBlocks(block, 'ParameterItem');
    if (items.length) {
      param.menuItems = items.map(it => {
        const itf = parseFields(it);
        return { name: (itf.itemName || '').trim(), label: cleanMarkup(itf.itemLabel).replace(/^"+$/, '') };
      }).filter(x => x.name || x.label);
      if (isComponentList(param.type, name, param.menuItems.map(x => x.name))) {
        param.components = param.menuItems;
        delete param.menuItems;
      }
    }
    result.parameters.push(param);
  }
  return result;
}

async function fetchRaw(title, { redirects = false } = {}) {
  const url = `${API}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json${redirects ? '&redirects=1' : ''}`;
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise(r => setTimeout(r, 1000 * 2 ** (attempt - 1)));
    let j;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'td-mcp-docs-sync/3.0 (operator data refresh)' }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${title}`);
      j = await res.json();
    } catch (e) { lastErr = e; continue; }          // transient: retry
    if (j.error) throw new Error(`API error for ${title}: ${j.error.info || j.error.code}`);
    const wt = j.parse && j.parse.wikitext && j.parse.wikitext['*'];
    if (!wt) throw new Error(`No wikitext for ${title}`);
    return wt;
  }
  throw lastErr;
}

const sharedPages = new Map(); // shared parameter pages are reused by hundreds of operators

/**
 * Inline {{:Some Page}} transclusions. Operator pages pull their shared parameter pages in this
 * way (e.g. {{:COMP Xform Page}} holds tx/ty/tz, {{:TOP Generator Common Page}} the resolution
 * parameters), so without this step every shared parameter is silently missing.
 */
async function inlineTransclusions(wt, depth = 0) {
  if (depth > 3) return wt;
  // {{:Page}} and {{Shared:Page|args}} (the latter holds methods common to several classes)
  const re = /\{\{\s*(?::\s*|(?=Shared:))([^{}|]+?)\s*(?:\|[^{}]*)?\}\}/g;
  const names = [...new Set([...wt.matchAll(re)].map(m => m[1]))];
  const bodies = {};
  for (const n of names) {
    if (!sharedPages.has(n)) sharedPages.set(n, fetchRaw(n.startsWith('Shared:') ? `Template:${n}` : n, { redirects: true }).then(t => inlineTransclusions(t, depth + 1), e => {
      if (!/doesn't exist/.test(e.message)) throw e;
      console.error(`  dead transclusion in the docs, skipped: ${n}`); // renders as a red link on the wiki
      return '';
    }));
    bodies[n] = await sharedPages.get(n);
  }
  return wt.replace(re, (_, n) => bodies[n]);
}

export async function fetchWikitext(title) {
  let wt = await fetchRaw(title);
  // Follow a redirect only when it is the same operator with different capitalisation
  // ("Nvidia Flex TOP" -> "NVIDIA Flex TOP"). Others ("Force POP" -> "Force Radial POP") are different operators.
  const target = (wt.match(/^\s*#REDIRECT\s*\[\[([^\]|#]+)/i) || [])[1];
  if (target && target.trim().replace(/[ _]+/g, '_').toLowerCase() === title.replace(/[ _]+/g, '_').toLowerCase()) {
    wt = await fetchRaw(target.trim());
  }
  return inlineTransclusions(wt);
}

/** Convert a parsed parameter to the shape stored in wiki/data/processed. */
export function mapParam(p) {
  const out = {
    name: p.label || p.name,
    parName: p.name,
    label: p.label || p.name,
    type: p.type || '',
    page: p.page || '',
    description: p.description || '',
    isReadOnly: !!p.readOnly,
  };
  if (p.hidden) out.isHidden = true;
  if (p.deprecated) out.deprecated = true;
  if (p.sequence) out.sequence = p.sequence;
  if (p.components) out.components = p.components.map(c => c.name);
  if (p.menuItems && p.menuItems.length) {
    out.menuItems = p.menuItems.map(mi => mi.name).filter(Boolean);
    out.menuLabels = p.menuItems.map(mi => mi.label || mi.name).filter(Boolean);
  }
  return out;
}

export async function scrapeOperator(title) {
  const wt = await fetchWikitext(title);
  const parsed = parseWikitext(wt);
  return { ...parsed, sourceUrl: `${API}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext`, docUrl: `https://docs.derivative.ca/${title}` };
}

// CLI test mode
if (process.argv[1] && process.argv[1].endsWith('scrape-operator.js') && process.argv[2]) {
  scrapeOperator(process.argv[2]).then(r => {
    console.log(`title=${process.argv[2]}  params=${r.parameters.length}`);
    console.log('paramNames:', r.parameters.map(p => p.name).join(', '));
    console.log('first param:', JSON.stringify(r.parameters[0], null, 2));
    console.log('description:', r.description.slice(0, 160));
  }).catch(e => { console.error('ERROR:', e.message); process.exit(1); });
}
