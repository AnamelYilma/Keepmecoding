// Compiles Go source to a js/wasm program with the real Go compiler. It never runs the user's program: that happens in
// the sandboxed iframe (src/lib/runner/go-runner.ts). The worker stays alive so the tools load only once per visit.
/* global importScripts, runGoWasm */
const version = new URL(self.location.href).searchParams.get('v');
const base = `/runner/${version}`;
importScripts('/runner/go-host.js', `${base}/wasm_exec.js`);

const once = new Map();
const load = (key, make) => {
  if (!once.has(key)) {
    const pending = make();
    // A failed download must not be remembered, or every later run would fail too.
    pending.catch(() => once.delete(key));
    once.set(key, pending);
  }
  return once.get(key);
};
const get = async (name) => {
  const res = await fetch(`${base}/${name}`);
  if (!res.ok) throw new Error(`Could not download ${name} (${res.status})`);
  return res;
};
const getGz = async (name) => {
  const res = await get(name);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
};
const tool = (name) => load(name, async () => WebAssembly.compile(await getGz(`${name}.wasm.gz`)));

async function build({ files, imports }) {
  const [index, baseData, compiler, linker] = await Promise.all([
    load('index', async () => (await get('index.json')).json()),
    load('base', () => getGz('base.gz')),
    tool('compile'),
    tool('link'),
  ]);

  const missing = imports.filter((name) => name !== 'unsafe' && !index.importable.includes(name));
  if (missing.length > 0) return { missing };

  const extra = [...new Set(imports.filter((name) => index.packages[name]).flatMap((name) => [name, ...index.packages[name]]))];
  const extraData = await Promise.all(extra.map((name) => load(`pkg:${name}`, () => getGz(`pkg/${name.replaceAll('/', '-')}.a.gz`))));
  self.postMessage({ stage: 'building' });

  const inputs = {};
  for (const [name, [offset, length]] of Object.entries(index.base)) inputs[`/pkg/${name}.a`] = baseData.subarray(offset, offset + length);
  extra.forEach((name, i) => { inputs[`/pkg/${name}.a`] = extraData[i]; });
  inputs['/work/importcfg'] = [...Object.keys(index.base), ...extra].map((name) => `packagefile ${name}=/pkg/${name}.a\n`).join('');

  const sources = Object.keys(files).map((path) => `/work/${path}`);
  for (const [path, content] of Object.entries(files)) inputs[`/work/${path}`] = content;
  const compiled = await runGoWasm(
    compiler,
    ['compile', '-o', '/work/main.a', '-p', 'main', '-complete', '-pack', '-c=1', '-importcfg', '/work/importcfg', ...sources],
    inputs
  );
  if (compiled.exitCode !== 0) return { compileOutput: compiled.output };

  const linked = await runGoWasm(
    linker,
    ['link', '-o', '/work/main.wasm', '-s', '-w', '-importcfg', '/work/importcfg', '-buildmode=exe', '/work/main.a'],
    { ...inputs, '/work/main.a': compiled.readFile('/work/main.a') }
  );
  if (linked.exitCode !== 0) return { compileOutput: linked.output };

  const runtime = await load('runtime', async () =>
    (await Promise.all([fetch('/runner/go-host.js'), get('wasm_exec.js')].map(async (r) => (await r).text()))).join('\n')
  );
  return { program: linked.readFile('/work/main.wasm').buffer, runtime };
}

self.onmessage = async (event) => {
  try {
    const result = await build(event.data);
    self.postMessage({ result }, result.program ? [result.program] : []);
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : String(err) });
  }
};
