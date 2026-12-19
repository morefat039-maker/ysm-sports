// MODNet (quantized) portrait cutout, client-side via onnxruntime-web.
let ortP = null, sessP = null;
const here = new URL('./', import.meta.url).href;

async function loadOrt() {
  if (ortP) return ortP;
  ortP = (async () => {
    if (!window.ort) {
      const s = document.createElement('script');
      s.src = here + 'ort.min.js';
      document.head.appendChild(s);
      await new Promise((res, rej) => { s.onload = res; s.onerror = () => rej(new Error('ort load failed')); });
    }
    const ort = window.ort;
    ort.env.wasm.wasmPaths = here;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    return ort;
  })();
  return ortP;
}

export async function warm() {
  const ort = await loadOrt();
  if (!sessP) sessP = ort.InferenceSession.create(here + 'modnet_q.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  await sessP;
  return true;
}

export async function cutout(blob) {
  const ort = await loadOrt();
  if (!sessP) sessP = ort.InferenceSession.create(here + 'modnet_q.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const session = await sessP;

  const bmp = await createImageBitmap(blob);
  const S = 512;
  const scale = S / Math.min(bmp.width, bmp.height);
  const w = Math.max(S, Math.round(bmp.width * scale));
  const h = Math.max(S, Math.round(bmp.height * scale));
  const left = (w - S) >> 1, top = (h - S) >> 1;

  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const cx = c.getContext('2d');
  cx.drawImage(bmp, -left, -top, w, h);
  const px = cx.getImageData(0, 0, S, S).data;

  const n = S * S, data = new Float32Array(3 * n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    data[i] = (px[p] / 255 - 0.5) / 0.5;
    data[n + i] = (px[p + 1] / 255 - 0.5) / 0.5;
    data[2 * n + i] = (px[p + 2] / 255 - 0.5) / 0.5;
  }
  const feeds = {};
  feeds[session.inputNames ? session.inputNames[0] : 'input'] = new ort.Tensor('float32', data, [1, 3, S, S]);
  const out = await session.run(feeds);
  const key = (session.outputNames && session.outputNames[0]) || Object.keys(out)[0];
  const raw = out[key].data;

  // matte -> canvas at 512, then scaled into the original frame
  const m = document.createElement('canvas'); m.width = S; m.height = S;
  const mc = m.getContext('2d'); const mi = mc.createImageData(S, S);
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(1, raw[i]));
    mi.data[i * 4] = 255; mi.data[i * 4 + 1] = 255; mi.data[i * 4 + 2] = 255;
    mi.data[i * 4 + 3] = Math.round(v * 255);
  }
  mc.putImageData(mi, 0, 0);

  const A = document.createElement('canvas'); A.width = w; A.height = h;
  const ac = A.getContext('2d'); ac.drawImage(m, left, top);

  const F = document.createElement('canvas'); F.width = bmp.width; F.height = bmp.height;
  const fc = F.getContext('2d');
  fc.drawImage(bmp, 0, 0);
  const fd = fc.getImageData(0, 0, bmp.width, bmp.height);
  const Ad = document.createElement('canvas'); Ad.width = bmp.width; Ad.height = bmp.height;
  const adc = Ad.getContext('2d'); adc.drawImage(A, 0, 0, bmp.width, bmp.height);
  const al = adc.getImageData(0, 0, bmp.width, bmp.height).data;
  for (let i = 0; i < fd.data.length; i += 4) fd.data[i + 3] = al[i + 3];
  fc.putImageData(fd, 0, 0);
  return await new Promise(r => F.toBlob(r, 'image/png'));
}
