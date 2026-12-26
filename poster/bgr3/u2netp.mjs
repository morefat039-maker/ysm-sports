// u2netp general cutout (4.6 MB, keeps the ball), client-side via onnxruntime-web.
// Bundles its own onnxruntime (1.17.3, single-threaded SIMD wasm) in this folder:
// the older shared copy under ../bgr2/ is the threaded build, which needs a
// SharedArrayBuffer and therefore cross-origin isolation. A normal page does not
// have one, so that build aborts before it can run. This one needs nothing special.
let ortP = null, sessP = null;
const here = new URL('./', import.meta.url).href;

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => res();
    s.onerror = () => rej(new Error('مش قادرين نحمّل مشغّل القص'));
    document.head.appendChild(s);
  });
}

async function loadOrt() {
  if (ortP) return ortP;
  ortP = (async () => {
    const prev = window.ort;
    await loadScript(here + 'ort.min.js');
    const ort = window.ort;
    try { window.ort = prev; } catch (e) {}
    if (!ort || !ort.InferenceSession) throw new Error('مشغّل القص مشتغلش');
    ort.env.wasm.wasmPaths = here;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    ort.env.wasm.proxy = false;
    return ort;
  })();
  ortP = ortP.catch(e => { ortP = null; throw e; });
  return ortP;
}

function mkSession(ort) {
  if (!sessP) {
    sessP = ort.InferenceSession.create(here + 'u2netp.onnx', {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all'
    }).catch(e => { sessP = null; throw e; });
  }
  return sessP;
}

export async function warm() { const ort = await loadOrt(); await mkSession(ort); return true; }

export async function cutout(blob) {
  const ort = await loadOrt();
  const session = await mkSession(ort);
  const bmp = await createImageBitmap(blob);
  const S = 320;
  const c = document.createElement('canvas'); c.width = S; c.height = S; const cx = c.getContext('2d');
  cx.drawImage(bmp, 0, 0, S, S);
  const px = cx.getImageData(0, 0, S, S).data;
  const n = S * S; const data = new Float32Array(3 * n);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    data[i] = (px[p] / 255 - mean[0]) / std[0];
    data[n + i] = (px[p + 1] / 255 - mean[1]) / std[1];
    data[2 * n + i] = (px[p + 2] / 255 - mean[2]) / std[2];
  }
  const inName = (session.inputNames && session.inputNames[0]) || 'input.1';
  const feeds = {}; feeds[inName] = new ort.Tensor('float32', data, [1, 3, S, S]);
  const out = await session.run(feeds);
  const key = (session.outputNames && session.outputNames[0]) || Object.keys(out)[0];
  const raw = out[key].data;
  let mn = Infinity, mx = -Infinity; for (let i = 0; i < n; i++) { const v = raw[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
  const rng = (mx - mn) || 1;
  const m = document.createElement('canvas'); m.width = S; m.height = S; const mc = m.getContext('2d'); const mi = mc.createImageData(S, S);
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(1, (raw[i] - mn) / rng)); mi.data[i * 4] = 255; mi.data[i * 4 + 1] = 255; mi.data[i * 4 + 2] = 255; mi.data[i * 4 + 3] = Math.round(v * 255); }
  mc.putImageData(mi, 0, 0);
  const F = document.createElement('canvas'); F.width = bmp.width; F.height = bmp.height; const fc = F.getContext('2d');
  fc.drawImage(bmp, 0, 0);
  const Ad = document.createElement('canvas'); Ad.width = bmp.width; Ad.height = bmp.height; const adc = Ad.getContext('2d');
  adc.drawImage(m, 0, 0, bmp.width, bmp.height);
  const fd = fc.getImageData(0, 0, bmp.width, bmp.height); const al = adc.getImageData(0, 0, bmp.width, bmp.height).data;
  for (let i = 0; i < fd.data.length; i += 4) fd.data[i + 3] = al[i + 3];
  fc.putImageData(fd, 0, 0);
  return await new Promise(r => F.toBlob(r, 'image/png'));
}
