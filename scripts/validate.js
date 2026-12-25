#!/usr/bin/env node
/**
 * validate.js — Tier 8 harness + per-critical regression matrix.
 * Boots the real data manager, exercises all 21 tool handlers with realistic params,
 * and asserts the specific fixes from AUDIT_REPORT.md (C1-C15). Exits non-zero on any failure.
 */
import { join } from 'path';
import { promises as fs } from 'fs';
import OperatorDataManager from '../wiki/operator-data-manager.js';

const d = join(process.cwd());
let pass = 0, fail = 0;
const fails = [];
function check(name, cond) { if (cond) { pass++; } else { fail++; fails.push(name); } }

const m = new OperatorDataManager({
  wikiPath: join(d, 'wiki'), dataPath: join(d, 'wiki', 'data'),
  processedPath: join(d, 'wiki', 'data', 'processed'),
  searchIndexPath: join(d, 'wiki', 'data', 'search-index'),
  enablePersistence: true, tdDocsPath: join(d, 'wiki', 'docs', 'python'),
});
await m.initialize();

// Load workflow patterns like index.js does
let workflowPatterns = { patterns: [], common_transitions: {} };
try { workflowPatterns = JSON.parse(await fs.readFile(join(d, 'data', 'patterns.json'), 'utf8')); } catch { /* ignore */ }

// Dynamic-import every tool module
const T = {};
for (const t of ['get_operator', 'search_operators', 'suggest_workflow', 'list_operators',
  'get_tutorial', 'list_tutorials', 'get_python_api', 'search_python_api', 'search_tutorials',
  'get_operator_examples', 'list_python_classes', 'compare_operators', 'get_version_info',
  'list_versions', 'get_experimental_techniques', 'search_experimental', 'get_glsl_pattern',
  'get_operator_connections', 'get_network_template', 'get_experimental_build', 'list_experimental_builds']) {
  T[t] = await import(`../tools/${t}.js`);
}

// Per-tool realistic fixtures (avoids cross-tool param contamination).
const P = {
  get_operator: { name: 'Noise CHOP' },
  search_operators: { query: 'noise' },
  suggest_workflow: { current_operator: 'Movie File In TOP' },
  list_operators: { category: 'TOP' },
  get_tutorial: { name: 'Write a GLSL TOP' },
  list_tutorials: {},
  get_python_api: { class_name: 'CHOP' },
  search_python_api: { query: 'cook' },
  search_tutorials: { query: 'glsl' },
  get_operator_examples: { operator: 'Noise CHOP' },
  list_python_classes: {},
  compare_operators: { operator_a: 'Noise CHOP', operator_b: 'Feedback TOP' },
  get_version_info: { version: '2025' },
  list_versions: {},
  get_experimental_techniques: { category: 'glsl' },
  search_experimental: { query: 'shader' },
  get_glsl_pattern: { pattern: 'raymarching' },
  get_operator_connections: { operator_name: 'Feedback TOP' },
  get_network_template: { template: 'video-player' },
  get_experimental_build: { series_id: '2025.30000' },
  list_experimental_builds: {},
};
const ctxOps = { operatorDataManager: m };
const ctxWf = { operatorDataManager: m, workflowPatterns };
const ctxEmpty = {};
const ctxFor = {
  get_operator: ctxOps, search_operators: ctxOps, suggest_workflow: ctxWf, list_operators: ctxOps,
  get_tutorial: ctxOps, list_tutorials: ctxOps, get_python_api: ctxOps, search_python_api: ctxOps,
  search_tutorials: ctxOps, get_operator_examples: ctxOps, list_python_classes: ctxOps,
  compare_operators: ctxOps, get_version_info: ctxEmpty, list_versions: ctxEmpty,
  get_experimental_techniques: undefined, search_experimental: undefined, get_glsl_pattern: undefined,
  get_operator_connections: ctxEmpty, get_network_template: ctxEmpty, get_experimental_build: ctxEmpty,
  list_experimental_builds: ctxEmpty,
};

// F.5 — every handler returns valid MCP shape without throwing
const out = {};
for (const [name, mod] of Object.entries(T)) {
  try {
    const ctx = ctxFor[name];
    const params = P[name] || {};
    const r = ctx === undefined ? await mod.handler(params) : await mod.handler(params, ctx);
    const ok = r && Array.isArray(r.content) && r.content[0] && r.content[0].type === 'text' && typeof r.content[0].text === 'string';
    check(`shape:${name}`, ok);
    out[name] = ok ? r.content[0].text : '';
  } catch (e) {
    check(`shape:${name}`, false);
    fails[fails.length - 1] = `shape:${name} THREW ${e.message}`;
    out[name] = '';
  }
}

// --- Per-critical regression matrix ---
const stats = m.getSystemStats();
const opFiles = (await fs.readdir(join(d, 'wiki/data/processed'))).filter(f => f.endsWith('.json'));
check(`C2: banner count = operator files (${opFiles.length})`, stats.totalEntries === opFiles.length && opFiles.length >= 669);
check('C6: get_python_api shows Returns', /\*\*Returns:\*\*/.test(out.get_python_api));   // C6 returns bug
check('C6b: list_python_classes >= 200', /\b2\d\d\b/.test(out.list_python_classes));       // OP dedupe + class expansion
check('C8: version 2025 -> build 2025.33550, Python 3.11.18', /2025\.33550/.test(out.get_version_info) && /3\.11\.18/.test(out.get_version_info));
check('C8b: list_versions mentions 2025', /2025/.test(out.list_versions));
check('C11: experimental build 2025.30000 + POP', /2025\.30/.test(out.get_experimental_build) && /POP/i.test(out.get_experimental_build));

// C16 — happy-path content (these three tools once passed shape checks while
// returning error text, because the fixtures used wrong param keys)
check('C16: suggest_workflow real suggestions', /Workflow Suggestions for 'Movie File In TOP'/.test(out.suggest_workflow) && /related operators/.test(out.suggest_workflow));
check('C16b: get_operator_examples real examples', /Code Examples for Noise CHOP/.test(out.get_operator_examples));
check('C16c: compare_operators real comparison', /Operator Comparison: Noise CHOP vs Feedback TOP/.test(out.compare_operators));

// version data file assertions (C7, C11)
const manifest = JSON.parse(await fs.readFile(join(d, 'wiki/data/versions/version-manifest.json'), 'utf8'));
check('C7: currentStable=2025', manifest.currentStable === '2025');
check('C7b: no phantom 2024 version', !manifest.versions.some(v => v.id === '2024'));
const expb = JSON.parse(await fs.readFile(join(d, 'wiki/data/versions/experimental-builds.json'), 'utf8'));
check('C11b: currentExperimentalSeries 2026.20000', expb.currentExperimentalSeries === '2026.20000');
{
  const latest = (await T.get_experimental_build.handler({}, {})).content[0].text;
  check('C11c: latest experimental -> 2026.20987, Python 3.14', /2026\.20987/.test(latest) && /3\.14/.test(latest));
}

// C4/C5 POP params (accumulate_pop re-scraped, no flattened menu values)
const accum = JSON.parse(await fs.readFile(join(d, 'wiki/data/processed/accumulate_pop.json'), 'utf8'));
const accumNames = accum.parameters.map(p => (p.parName || p.name || '').toLowerCase());
check('C4: accumulate_pop has no flattened menu params', !accumNames.includes('point') && !accumNames.includes('float') && !accumNames.includes('1'));
check('C5: accumulate_pop paramsVerified', accum.paramsVerified === true);

// C17 — every buildable template compiles against the operator map (all
// opTypes and label-params resolve; explicit parNames are trusted). Before
// this check, ALL FIVE templates hard-errored at plan time on unmapped
// tuple-component labels ('Brightness', 'Scale X', …).
{
  const { resolveOpType, resolveParName } = await import('../tools/td-live/client.js');
  const { BUILD_TEMPLATES } = await import('../tools/td-live/templates.js');
  let unresolved = [];
  for (const [key, tpl] of Object.entries(BUILD_TEMPLATES)) {
    for (const op of tpl.operators) {
      if (!await resolveOpType(op.type)) unresolved.push(`${key}: opType ${op.type}`);
    }
    for (const p of tpl.parameters || []) {
      if (p.parName) continue;
      const op = tpl.operators.find(o => o.id === p.op);
      if (!await resolveParName(op ? op.type : p.op, p.param)) unresolved.push(`${key}: param ${p.param} on ${p.op}`);
    }
  }
  check('C17: all build templates compile (' + Object.keys(BUILD_TEMPLATES).length + ')', unresolved.length === 0);
  if (unresolved.length) fails[fails.length - 1] += ' -> ' + unresolved.join('; ');
}

// C18 — every workflow pattern resolves family-aware (mirrors td_build_pattern).
// Before this check 0/32 patterns were buildable (short names never resolved).
{
  const { resolveOpType } = await import('../tools/td-live/client.js');
  const FAMILIES = ['TOP', 'CHOP', 'SOP', 'DAT', 'MAT', 'COMP', 'POP'];
  const familyOf = t => FAMILIES.find(f => String(t).endsWith(f)) || null;
  const pdata = JSON.parse(await fs.readFile(join(d, 'data/patterns.json'), 'utf8'));
  let badPatterns = [];
  for (const pat of pdata.patterns) {
    const catFamilies = String(pat.category || '').split('_').filter(f => FAMILIES.includes(f));
    let cur = null;
    for (const opName of pat.workflow || []) {
      const cands = [];
      if (cur) cands.push(`${opName} ${cur}`);
      for (const f of catFamilies) { const c = `${opName} ${f}`; if (!cands.includes(c)) cands.push(c); }
      cands.push(opName);
      let t = null;
      for (const c of cands) { t = await resolveOpType(c); if (t) break; }
      if (!t) { badPatterns.push(`${pat.name}: ${opName}`); }
      else cur = familyOf(t) || cur;
    }
  }
  check('C18: all ' + pdata.patterns.length + ' workflow patterns resolve', badPatterns.length === 0);
  if (badPatterns.length) fails[fails.length - 1] += ' -> ' + badPatterns.join('; ');
}

// C19 — every operator has a create token, and parameters from the docs' shared
// (transcluded) pages are present. Geometry COMP once had 0 mapped parameters.
{
  const { loadOperatorMap, resolveParName, resolveMenuValue } = await import('../tools/td-live/client.js');
  const ops = Object.values((await loadOperatorMap()).operators);
  check(`C19: all ${ops.length} operators have a create token`, ops.length === opFiles.length && ops.every(o => o.createType && /^[A-Za-z0-9]+(CHOP|TOP|SOP|DAT|MAT|COMP|POP)$/.test(o.createType)));
  const want = [['Geometry COMP', 'Translate X', 'tx'], ['Geometry COMP', 'Material', 'material'], ['Geometry COMP', 'Instancing', 'instancing'],
    ['Container COMP', 'Width', 'w'], ['Noise TOP', 'resolutionw', 'resolutionw'], ['Noise TOP', 'Pixel Format', 'format'],
    ['Level TOP', 'Brightness 1', 'brightness1'], ['Web Server DAT', 'Local Address', 'localaddress'],
    ['Lag CHOP', 'Lag 2', 'lag2'], ['Movie File In TOP', 'Cue Pulse', 'cuepulse'],
    // parameters inside sequence blocks
    ['GLSL TOP', 'vec0name', 'vec0name'], ['GLSL TOP', 'vec0valuex', 'vec0valuex'], ['Constant CHOP', 'const0value', 'const0value']];
  const bad = [];
  for (const [op, label, par] of want) if ((await resolveParName(op, label)) !== par) bad.push(`${op}.${label}`);
  check('C19b: shared-page parameters resolve', bad.length === 0);
  if (bad.length) fails[fails.length - 1] += ' -> ' + bad.join(', ');
  const glslSrc = await fs.readFile(join(d, 'tools', 'td_build_glsl.js'), 'utf8');
  check('C19d: td_build_glsl uses documented uniform names', /`vec\$\{uniIndex\}name`/.test(glslSrc) && /`vec\$\{uniIndex\}valuex`/.test(glslSrc));
  check('C19c: menu labels resolve to tokens', (await resolveMenuValue('Composite TOP', 'operand', 'Add')) === 'add');
}

// C25 — every connection we ship is one TouchDesigner accepts: a wire within one family into an
// operator that has inputs, or a parameter that refers to the source. 14 of 32 patterns once failed this.
{
  const { loadOperatorMap, resolveOpType, linkParam } = await import('../tools/td-live/client.js');
  const { BUILD_TEMPLATES } = await import('../tools/td-live/templates.js');
  const byType = Object.fromEntries(Object.values((await loadOperatorMap()).operators).map(o => [o.createType, o]));
  const par = (o, n) => Object.values(o.params).find(p => p.parName === n);
  const problem = (a, b, port = 0) => {
    if (typeof port === 'string') return par(b, port) ? null : `${b.createType} has no parameter ${port}`;
    if (a.family !== b.family) return linkParam(a, b) ? null : `${a.createType} can be neither wired nor linked to ${b.createType}`;
    if (!b.inputs) return `${b.createType} has no inputs`;
    return b.inputs > 1 && port >= b.inputs ? `${b.createType} has no input ${port}` : null;
  };
  const bad = [];
  const note = (where, p) => { if (p) bad.push(`${where}: ${p}`); };
  for (const [key, tpl] of Object.entries(BUILD_TEMPLATES)) {
    const at = {};
    for (const o of tpl.operators) at[o.id] = byType[await resolveOpType(o.type)];
    for (const c of tpl.connections) note(key, problem(at[c.from], at[c.to], c.toPort));
  }
  const { patterns } = JSON.parse(await fs.readFile(join(d, 'data/patterns.json'), 'utf8'));
  const FAMILIES = ['TOP', 'CHOP', 'SOP', 'DAT', 'MAT', 'COMP', 'POP'];
  for (const pat of patterns) {
    const fams = pat.category.split('_').filter(f => FAMILIES.includes(f));
    const at = [];
    for (const name of pat.workflow) {
      let t = null;
      for (const c of [at.length && `${name} ${at.at(-1).family}`, ...fams.map(f => `${name} ${f}`), name]) if (c && (t = await resolveOpType(c))) break;
      at.push(byType[t]);
    }
    for (const [a, b, port] of pat.wires || at.slice(1).map((_, i) => [i, i + 1])) note(pat.name, problem(at[a], at[b], port));
    for (const [i, name, value] of pat.set || []) {
      const p = par(at[i], name);
      if (!p) note(pat.name, `${at[i].createType} has no parameter ${name}`);
      else if (p.menu && !Object.values(p.menu).includes(value)) note(pat.name, `${name} has no menu item ${value}`);
      for (const r of JSON.stringify(value).matchAll(/\{(\d+)\}/g)) if (!at[r[1]]) note(pat.name, `no step ${r[1]}`);
    }
    for (const [i] of pat.text || []) if (at[i].family !== 'DAT') note(pat.name, `step ${i} is not a DAT`);
    for (const [i, box] of Object.entries(pat.inside || {})) if (box >= i || at[box].family !== 'COMP') note(pat.name, `step ${i} cannot be inside step ${box}`);
  }
  check('C25: every shipped connection is allowed by TouchDesigner', bad.length === 0);
  if (bad.length) fails[fails.length - 1] += ' -> ' + bad.join('; ');
  check('C25b: families follow the create token', Object.values(byType).every(o => o.createType.endsWith(o.family)));

  // C26 — td_build_glsl wires nothing into the GLSL TOP, so its shader may not read an input.
  const { techniques } = JSON.parse(await fs.readFile(join(d, 'wiki/data/experimental/glsl.json'), 'utf8'));
  const reads = techniques.filter(t => t.setup?.uniforms?.length && t.setup.operators_needed?.length && /s?TD2D(Inputs|Infos)\s*\[/.test(t.code.snippet));
  check('C26: buildable shaders do not read inputs they do not have', reads.length === 0);

  // C27 — an outdated bridge is only noticed when both sides carry the same version.
  const { BRIDGE_VERSION, bridgeNotice } = await import('../tools/td-live/client.js');
  const router = await fs.readFile(join(d, 'td-bridge/router.py'), 'utf8');
  check('C27: server and bridge agree on the bridge version', router.includes(`BRIDGE_VERSION = '${BRIDGE_VERSION}'`)
    && !bridgeNotice({ bridgeVersion: BRIDGE_VERSION }) && !bridgeNotice({ bridgeVersion: '99.0.0' })
    && !!bridgeNotice({ bridgeVersion: '3.0.9' }) && !!bridgeNotice({}));
}

// C20 — get_network_template only names parameters that exist: the parameter
// table, and every op('x').par.y in its Python snippets.
{
  const { resolveParName } = await import('../tools/td-live/client.js');
  const { TEMPLATES } = await import('../tools/get_network_template.js');
  const bad = [];
  for (const [key, tpl] of Object.entries(TEMPLATES)) {
    const typeOf = id => tpl.operators.find(o => o.id === id)?.type;
    for (const p of tpl.parameters || []) if (!await resolveParName(typeOf(p.op), p.param)) bad.push(`${key}: ${p.op}.${p.param}`);
    for (const { code } of tpl.pythonScripts || []) {
      const vars = {};
      for (const v of code.matchAll(/(\w+) = op\('(\w+)'\)/g)) vars[v[1]] = v[2];
      for (const u of code.matchAll(/(?:op\('(\w+)'\)|\b(\w+))\.par\.(\w+)/g)) {
        const type = typeOf(u[1] || vars[u[2]]);
        if (type && !await resolveParName(type, u[3])) bad.push(`${key}: script ${u[1] || u[2]}.par.${u[3]}`);
      }
    }
  }
  check('C20: network template parameters exist', bad.length === 0);
  if (bad.length) fails[fails.length - 1] += ' -> ' + bad.join('; ');
}

// C21 — Python classes mirror the docs: core members present, invented classes gone.
{
  const cls = n => m.getPythonClasses().find(c => c.className === n);
  const has = (c, n) => cls(c) && [...cls(c).members, ...cls(c).methods].some(x => x.name === n);
  check('C21: core Python API present', has('OP', 'path') && has('OP', 'cook') && has('COMP', 'create') && has('Par', 'expr')
    && has('POP', 'saveByteArray') && has('ScriptPOP', 'loadByteArray') && has('App', 'build'));
  check('C21b: undocumented classes absent', !cls('PythonOp') && !cls('ScriptOp'));
  check('C21c: every class cites its docs page', m.getPythonClasses().every(c => /^https:\/\/docs\.derivative\.ca\//.test(c.url)));
  const chop = (await T.get_python_api.handler({ class_name: 'CHOP', show_inherited: true }, ctxOps)).content[0].text;
  check('C21d: inherited API is shown', /Inherits from:\*\* OP/.test(chop) && /Inherited from OP/.test(chop) && /`path`/.test(chop));
}

// C22 — operator output carries scripting names, and generated examples use them.
{
  const geo = (await T.get_operator.handler({ name: 'Geometry COMP', show_parameters: true }, ctxOps)).content[0].text;
  check('C22: get_operator shows scripting names', /`tx` `ty` `tz`/.test(geo) && !/Range: -?∞ to ∞/.test(geo));
  const ex = (await T.get_operator_examples.handler({ operator: 'Movie File In TOP' }, ctxOps)).content[0].text;
  check('C22b: examples use the create token', /create\(moviefileinTOP/.test(ex));
}

// C23 — counts quoted in the docs match the data.
{
  const pyCount = m.getPythonClasses().length;
  const stale = [];
  for (const f of ['README.md', 'package.json', 'MCP-ARCHITECTURE.md']) {
    const t = await fs.readFile(join(d, f), 'utf8');
    if (!t.includes(String(opFiles.length))) stale.push(`${f} (operators ${opFiles.length})`);
    if (!t.includes(String(pyCount))) stale.push(`${f} (classes ${pyCount})`);
  }
  check('C23: documented counts match data', stale.length === 0);
  if (stale.length) fails[fails.length - 1] += ' -> ' + stale.join('; ');
}

// C24 — every tool is documented, and relative links in the front-page docs resolve.
{
  const bad = [];
  const toolNames = (await fs.readdir(join(d, 'tools'))).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
  for (const f of ['README.md', 'docs/tools.md', 'SETUP-INSTRUCTIONS.md', 'td-bridge/README.md']) {
    const t = await fs.readFile(join(d, f), 'utf8');
    if (f === 'README.md' || f === 'docs/tools.md') for (const n of toolNames) if (!t.includes(n)) bad.push(`${f}: ${n} undocumented`);
    for (const [, a, b] of t.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
      const link = a || b;
      if (/^https?:/.test(link)) continue;
      const [path, anchor] = link.split('#');
      const target = path ? join(d, f, '..', path) : join(d, f);
      const text = await fs.readFile(target, 'utf8').catch(() => null);
      if (text === null) { bad.push(`${f} -> ${link}`); continue; }
      const slugs = [...text.matchAll(/^#+ (.+)$/gm)].map(m => m[1].toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-'));
      if (anchor && !slugs.includes(anchor)) bad.push(`${f} -> ${link}`);
    }
  }
  check('C24: tools documented, doc links resolve', bad.length === 0);
  if (bad.length) fails[fails.length - 1] += ' -> ' + bad.join('; ');
}

// C14 GLSL output declarations
const glsl = JSON.parse(await fs.readFile(join(d, 'wiki/data/experimental/glsl.json'), 'utf8'));
const glslStr = JSON.stringify(glsl);
const declaresFrag = (glslStr.match(/out vec4 fragColor/g) || []).length;
check('C14: GLSL snippets declare fragColor output', declaresFrag > 0 && declaresFrag >= 5);

console.log(`\nVALIDATION: ${pass} passed, ${fail} failed`);
if (fail) { console.log('FAILURES:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('ALL CHECKS PASSED');
