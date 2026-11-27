/**
 * Freistellung des Fotos komplett im Browser (MediaPipe Image Segmenter,
 * Modell "selfie_multiclass_256x256"). Alle Dateien liegen lokal im Projekt,
 * das Foto verlässt das Gerät nicht.
 */
const WASM_PATH = new URL('../vendor/mediapipe/wasm', import.meta.url).href;
const MODEL_PATH = new URL('../assets/models/selfie_multiclass_256x256.tflite', import.meta.url).href;

const MAX_OUTPUT_SIDE = 2000; // Auflösung des freigestellten Bildes
const MAX_INPUT_SIDE = 768;   // Auflösung für die Segmentierung (Geschwindigkeit)

let segmenterPromise = null;

function getSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import('../vendor/mediapipe/vision_bundle.mjs');
      const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
      return ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    })();
    segmenterPromise.catch(() => { segmenterPromise = null; });
  }
  return segmenterPromise;
}

function scaledCanvas(img, maxSide) {
  const s = Math.min(1, maxSide / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Liefert ein Canvas gleichen Seitenverhältnisses mit transparentem Hintergrund. */
export async function removeBackground(img) {
  const segmenter = await getSegmenter();
  const out = scaledCanvas(img, MAX_OUTPUT_SIDE);
  const input = scaledCanvas(img, MAX_INPUT_SIDE);

  const result = segmenter.segment(input);
  try {
    const bgMask = result.confidenceMasks[0]; // Kategorie 0 = Hintergrund
    const bg = bgMask.getAsFloat32Array();
    const mw = bgMask.width, mh = bgMask.height;

    const mask = document.createElement('canvas');
    mask.width = mw;
    mask.height = mh;
    const mctx = mask.getContext('2d');
    const data = mctx.createImageData(mw, mh);
    for (let i = 0; i < bg.length; i++) {
      // weiche, aber klare Kante: Vordergrund-Wahrscheinlichkeit 0.3..0.7 -> 0..1
      const t = Math.min(1, Math.max(0, ((1 - bg[i]) - 0.3) / 0.4));
      data.data[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
    }
    mctx.putImageData(data, 0, 0);

    const octx = out.getContext('2d');
    octx.globalCompositeOperation = 'destination-in';
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(mask, 0, 0, out.width, out.height);
    return out;
  } finally {
    result.close?.();
  }
}

/** Modell schon im Hintergrund laden, damit der erste Klick schneller ist. */
export function preloadSegmenter() {
  getSegmenter().catch((e) => console.warn('Segmenter konnte nicht geladen werden', e));
}
