// Runs the Go typing helper (scripts/go-guide) away from the page, so slow or broken code can never freeze typing.
/* global importScripts */
const base = '/runner/go-guide';
importScripts(`${base}/wasm_exec.js`);

const getGz = async (name) => {
  const res = await fetch(`${base}/${name}`);
  if (!res.ok) throw new Error(`Could not download ${name} (${res.status})`);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
};

const started = (async () => {
  const [wasm, packages, meta] = await Promise.all(['guide.wasm.gz', 'packages.gz', 'meta.json.gz'].map(getGz));
  globalThis.goGuidePackages = packages;
  globalThis.goGuideMeta = meta;
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(wasm, go.importObject);
  await new Promise((resolve, reject) => {
    globalThis.goGuideReady = resolve;
    go.run(instance).then(() => reject(new Error('The Go helper stopped')), reject);
  });
})();
started.then(() => self.postMessage({ ready: true }), (err) => self.postMessage({ failed: String(err) }));

self.onmessage = async ({ data: { id, request } }) => {
  try {
    await started;
    self.postMessage({ id, result: JSON.parse(globalThis.goGuide(JSON.stringify(request))) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
