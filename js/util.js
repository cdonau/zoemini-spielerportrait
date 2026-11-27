export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden: ' + src.slice(0, 60)));
    img.src = src;
  });
}

/**
 * SVGs ohne width/height werden in Safari beim drawImage teils mit 0 px gerendert.
 * Daher feste Größe aus der viewBox ableiten (hochauflösend, 1000 px Breite).
 */
function normalizeSvg(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg') throw new Error('Ungültige SVG-Datei');
  const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  let ratio = 1;
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
    ratio = vb[3] / vb[2];
  } else {
    const w = parseFloat(svg.getAttribute('width'));
    const h = parseFloat(svg.getAttribute('height'));
    if (w > 0 && h > 0) {
      ratio = h / w;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
  }
  svg.setAttribute('width', '1000');
  svg.setAttribute('height', String(Math.round(1000 * ratio)));
  return new XMLSerializer().serializeToString(svg);
}

/**
 * Lädt Wappen aus URL oder Data-URL (SVG oder Rastergrafik). Gibt null zurück, wenn nicht vorhanden.
 * Setzt img.opaque = true, wenn das Wappen einen eigenen (nicht transparenten) Hintergrund hat.
 */
export async function loadCrest(src) {
  if (!src) return null;
  try {
    let img;
    const isSvg = src.startsWith('data:image/svg') || /\.svg(\?|$)/i.test(src);
    if (!isSvg) {
      img = await loadImage(src);
    } else {
      const res = await fetch(src);
      if (!res.ok) return null;
      const svgText = normalizeSvg(await res.text());
      img = await loadImage(URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' })));
    }
    img.opaque = hasOpaqueCorners(img);
    return img;
  } catch (e) {
    console.warn(e);
    return null;
  }
}

function hasOpaqueCorners(img) {
  try {
    const n = 32;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, n, n);
    const corners = [[1, 1], [n - 2, 1], [1, n - 2], [n - 2, n - 2]];
    return corners.every(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] > 240);
  } catch {
    return true; // im Zweifel als Plakette darstellen
  }
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Synchrone Umwandlung, damit navigator.share noch innerhalb der User-Geste aufgerufen wird (iOS). */
export function dataURLToBlob(dataURL) {
  const [head, b64] = dataURL.split(',');
  const mime = head.match(/:(.*?);/)[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

// ---------- Zeichen-Helfer für Designs ----------

/** Hex-Farbe aufhellen (amount > 0) oder abdunkeln (amount < 0), amount in -1..1 */
export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amount < 0 ? 0 : 255, p = Math.abs(amount);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Schriftgröße so wählen, dass der Text in maxWidth passt. */
export function fitText(ctx, text, maxWidth, maxSize, minSize, fontFamily) {
  let size = maxSize;
  for (; size > minSize; size -= 4) {
    ctx.font = `${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) break;
  }
  ctx.font = `${size}px ${fontFamily}`;
  return size;
}

/** Bild proportional in Box einpassen (contain). */
export function drawContain(ctx, img, x, y, w, h) {
  const s = Math.min(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
