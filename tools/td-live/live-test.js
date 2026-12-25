/**
 * live-test.js — check the live-control tools against a real, running TouchDesigner.
 *
 *   npx -y github:r-spring/touchdesigner-mcp-server live-test [--keep] [--images <folder>]
 *
 * Builds every template, workflow pattern and GLSL technique, plus the operators added in 2025,
 * inside one new COMP in the sandbox, and deletes that COMP at the end (--keep leaves it).
 * Nothing that was already in the project is touched. Needs the bridge and its TD_MCP_TOKEN.
 */
import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createInterface } from 'readline/promises';
import { sendCommand, loadOperatorMap, bridgeNotice } from './client.js';
import { BUILD_TEMPLATES } from './templates.js';
import { handler as buildTemplate } from '../td_build_template.js';
import { handler as buildPattern } from '../td_build_pattern.js';
import { handler as buildGlsl } from '../td_build_glsl.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SANDBOX = '/td_mcp/sandbox';
// Nuitrack is left out: it needs a licence and a depth camera.
const NEW_OPS = [['scriptPOP', 33070], ['gltfinCOMP', 33070], ['gltfoutCOMP', 33070], ['timefilterPOP', 33230],
  ['colormixPOP', 33550], ['delaunayPOP', 33550], ['linethickPOP', 0]];

const text = r => (r.content || []).map(c => c.text || '').join('\n');
const settle = ms => new Promise(r => setTimeout(r, ms));

export async function run(argv = process.argv.slice(3)) {
  const keep = argv.includes('--keep');
  const imageDir = argv.includes('--images') ? argv[argv.indexOf('--images') + 1] : null;
  if (!process.env.TD_MCP_TOKEN && process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    process.env.TD_MCP_TOKEN = (await rl.question('TD_MCP_TOKEN (the bridge prints it in the Textport): ')).trim();
    rl.close();
  }

  let pass = 0;
  const failed = [], notes = [];
  const check = (ok, name, detail = '') => {
    if (ok) pass++; else failed.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${ok || !detail ? '' : `\n      ${detail}`}`);
    return ok;
  };

  const status = await sendCommand('status');
  if (!status.ok) { console.log(`Cannot reach TouchDesigner: ${status.error}`); return 1; }
  const { tdVersion, tdBuild } = status.result;
  const build = Number(String(tdBuild).split('.').pop()) || 0;
  console.log(`TouchDesigner ${tdVersion} build ${tdBuild}\n`);
  const outdated = bridgeNotice(status.result);
  if (outdated) { console.log(`${outdated}\n\nThen run the live test again.`); return 1; }

  const create = (parent, opType, name) => sendCommand('create_operator', { parent, opType, name });
  const home = await create(SANDBOX, 'baseCOMP', 'live_test');
  if (!check(home.ok, 'create a test COMP in the sandbox', home.error)) return 1;
  const base = home.result.path;

  // Do the documented parameter names exist on the operators we just made? One of each type.
  const byType = Object.fromEntries(Object.values((await loadOperatorMap()).operators).map(o => [o.createType, o]));
  const compared = new Set();
  async function compareNames(nodes) {
    for (const n of nodes) {
      if (compared.has(n.OPType) || !byType[n.OPType]) continue;
      compared.add(n.OPType);
      const r = await sendCommand('get_parameters', { path: n.path });
      if (!r.ok) { check(false, `read parameters of ${n.OPType}`, r.error); continue; }
      const real = new Set(r.result.parameters.map(p => p.name));
      const documented = Object.values(byType[n.OPType].params).filter(p => !p.components && p.type !== 'Sequence' && !p.sequence);
      const missing = [...new Set(documented.map(p => p.parName))].filter(p => !real.has(p));
      if (missing.length) notes.push(`${n.OPType}: in our data but not in this build: ${missing.join(', ')}`);
    }
  }

  // Build into a COMP of its own, read back what TouchDesigner says, and remove it again so
  // that only one test network is ever running.
  async function build1(label, name, fn, renderName) {
    const box = await create(base, 'baseCOMP', name.toLowerCase().replace(/[^a-z0-9]+/g, '_'));
    if (!box.ok) return check(false, label, box.error);
    const parent = box.result.path;
    const steps = text(await fn(parent)).split('\n');
    const bad = steps.filter(l => /\[FAIL\]|ABORTED|Refusing|Cannot build/.test(l)).map(l => l.trim());
    check(!bad.length && steps.some(l => /\[ok\]/.test(l)), label, bad.join('\n      ') || 'nothing was built');
    await settle(150);                                     // let it cook a few frames
    const e = await sendCommand('get_errors', { path: parent, recurse: true });
    for (const m of e.ok ? [...e.result.errors, ...e.result.scriptErrors] : [e.error]) notes.push(`${label}: ${String(m).trim().replace(/\s*\n\s*/g, ' | ')}`);
    const net = await sendCommand('list_network', { parent });
    const nodes = (net.ok && net.result.nodes) || [];
    await compareNames(nodes);
    for (const n of nodes.filter(n => n.OPType === 'glslTOP' && n.name === renderName)) {
      const g = await sendCommand('get_errors', { path: n.path, recurse: false });
      const said = g.ok ? [...g.result.errors, ...g.result.warnings] : [g.error];
      check(!said.length, `${label}: compiles`, said.join(' | '));
    }
    if (renderName) {
      const target = nodes.find(n => n.name === renderName);
      const r = target ? await sendCommand('render', { path: target.path, filetype: '.png' }, { timeoutMs: 20000 }) : { ok: false, error: `${renderName} was not created` };
      const png = r.ok ? Buffer.from(r.result.imageBase64, 'base64') : Buffer.alloc(0);
      check(png.subarray(1, 4).toString() === 'PNG', `${label}: renders`, r.error || 'no image came back');
      if (png.length && imageDir) { await fs.mkdir(imageDir, { recursive: true }); await fs.writeFile(join(imageDir, `${name.replace(/\W+/g, '-')}.png`), png); }
    }
    if (!keep) await sendCommand('delete', { path: parent });
  }

  try {
    for (const [id, t] of Object.entries(BUILD_TEMPLATES)) {
      const out = [...t.operators].reverse().find(o => / TOP$/.test(o.type));
      await build1(`template ${id}`, id, parent => buildTemplate({ template: id, parent }), out && out.id);
    }
    const { patterns } = JSON.parse(await fs.readFile(join(ROOT, 'data', 'patterns.json'), 'utf8'));
    for (const p of patterns) await build1(`pattern ${p.name}`, `p ${p.name}`, parent => buildPattern({ pattern: p.name, parent }));

    const { techniques } = JSON.parse(await fs.readFile(join(ROOT, 'wiki', 'data', 'experimental', 'glsl.json'), 'utf8'));
    for (const g of techniques.filter(x => x.setup?.uniforms?.length && x.setup.operators_needed?.length)) {
      await build1(`shader ${g.id}`, `g ${g.id}`, parent => buildGlsl({ technique: g.id, parent }), `${g.id}_glsl`);
    }

    for (const [type, since] of NEW_OPS) {
      if (build && build < since) { console.log(`skip  ${type} (needs build ${since})`); continue; }
      const r = await create(base, type, `new_${type}`);
      check(r.ok, `create ${type}`, r.error);
    }

    // Operators of two families cannot be wired; the bridge has to link them instead.
    const src = await create(base, 'nullCHOP', 'link_src'), dst = await create(base, 'choptoTOP', 'link_dst');
    const l = src.ok && dst.ok ? await sendCommand('connect', { from: src.result.path, to: dst.result.path }) : dst;
    check(l.ok && l.result.linked === 'chop', 'link a CHOP to a TOP', l.error || 'it was not linked');

    // Naming a sequence block that does not exist yet has to add it.
    const k = await create(base, 'constantCHOP', 'seq');
    const s = k.ok ? await sendCommand('set_parameter', { path: k.result.path, par: 'const2value', value: 7 }) : k;
    check(s.ok && Number(s.result.val) === 7, 'add sequence blocks (const2value)', s.error);

    await compareNames(((await sendCommand('list_network', { parent: base })).result || {}).nodes || []);
    check(compared.size > 0, `compare parameter names on ${compared.size} operator types`);
  } finally {
    if (keep) console.log(`\nKept the test networks in ${base}`);
    else check((await sendCommand('delete', { path: base })).ok, 'remove the test COMP');
  }

  console.log(`\nTouchDesigner ${tdVersion} build ${tdBuild}: ${pass} passed, ${failed.length} failed`);
  if (failed.length) console.log(`\nFailed:\n  ${failed.join('\n  ')}`);
  if (notes.length) console.log(`\nReported by TouchDesigner (a missing camera, microphone or file is normal here):\n  ${[...new Set(notes)].join('\n  ')}`);
  return failed.length ? 1 : 0;
}
