// Detector de personas (MediaPipe, corre en el teléfono: ninguna imagen sale de él)
importScripts('vision_bundle.js');
let det = null;
onmessage = async e => {
  const m = e.data;
  if (m.init) {
    try { const base = self.location.href.replace(/[^/]*$/, ''); det = await Vision.ObjectDetector.createFromOptions({ wasmLoaderPath: base + 'vision_wasm_internal.js', wasmBinaryPath: base + 'vision_wasm_internal.wasm' }, { baseOptions: { modelAssetPath: base + (m.model || 'personas.tflite'), delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: .28, maxResults: 12, categoryAllowlist: ['person'] }); postMessage({ ready: 1 }); } catch (x) { postMessage({ fail: String(x && x.message || x) }); }
    return;
  }
  if (!det) return;
  const t = performance.now(); let b = [];
  try { b = det.detect(m.img).detections.map(d => [d.boundingBox.originX, d.boundingBox.originY, d.boundingBox.width, d.boundingBox.height, d.categories[0].score]); } catch (x) { return postMessage({ fail: String(x && x.message || x) }); }
  postMessage({ id: m.id, boxes: b, ms: performance.now() - t });
};
