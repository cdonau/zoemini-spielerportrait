import { defaults, OUTPUT } from './config.js';
import { designs } from './designs/index.js';
import { clamp, loadImage, loadCrest, readFileAsDataURL, dataURLToBlob } from './util.js';
import { removeBackground, preloadSegmenter } from './segment.js';

const STORE_KEY = 'spielerkarte.settings.v1';
const FONT = '"Bebas Neue", Impact, "Arial Narrow", sans-serif';
const MIN_ZOOM = 1, MAX_ZOOM = 4;

const $ = (id) => document.getElementById(id);
const canvas = $('card');
const ctx = canvas.getContext('2d');

// ---------- Zustand ----------
const settings = loadSettings();
const state = { img: null, imgUrl: null, zoom: 1, ox: 0, oy: 0, name: '', crest: null, cutout: null, busy: false };

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    return { ...defaults, ...s, colors: { ...defaults.colors, ...(s.colors || {}) } };
  } catch {
    return { ...defaults, colors: { ...defaults.colors } };
  }
}
function saveSettings() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch { /* privater Modus o. ä. */ }
}

const design = () => designs[settings.design] || Object.values(designs)[0];

// ---------- Foto-Geometrie ----------
function photoRect() {
  const pa = design().photoArea;
  const { img } = state;
  const s = Math.max(pa.w / img.width, pa.h / img.height) * state.zoom;
  const w = img.width * s, h = img.height * s;
  const mx = (w - pa.w) / 2, my = (h - pa.h) / 2;
  state.ox = clamp(state.ox, -mx, mx);
  state.oy = clamp(state.oy, -my, my);
  return { x: pa.x + pa.w / 2 - w / 2 + state.ox, y: pa.y + pa.h / 2 - h / 2 + state.oy, w, h };
}

function drawPhoto(c) {
  const pa = design().photoArea;
  if (!state.img) {
    // Platzhalter-Silhouette
    c.fillStyle = '#cfd6e0';
    c.fillRect(pa.x, pa.y, pa.w, pa.h);
    c.fillStyle = '#aeb8c6';
    const cx = pa.x + pa.w / 2;
    c.beginPath();
    c.arc(cx, pa.y + pa.h * 0.4, pa.w * 0.17, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(cx, pa.y + pa.h * 0.95, pa.w * 0.36, pa.h * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    return;
  }
  const r = photoRect();
  c.imageSmoothingQuality = 'high';
  if (settings.removeBg && state.cutout) {
    const d = design();
    if (d.backdrop) d.backdrop(c, settings.colors);
    else { c.fillStyle = settings.colors.primary; c.fillRect(pa.x, pa.y, pa.w, pa.h); }
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.45)';
    c.shadowBlur = 30;
    c.shadowOffsetY = 12;
    c.drawImage(state.cutout, r.x, r.y, r.w, r.h);
    c.restore();
    return;
  }
  c.drawImage(state.img, r.x, r.y, r.w, r.h);
}

// ---------- Hintergrund entfernen ----------
function setBusy(busy, text = '') {
  state.busy = busy;
  $('bgStatus').textContent = text;
  $('export').disabled = busy;
}

async function updateCutout() {
  if (!settings.removeBg || !state.img || state.cutout) { render(); return; }
  const img = state.img;
  setBusy(true, 'Hintergrund wird entfernt …');
  try {
    const cut = await removeBackground(img);
    if (state.img === img) state.cutout = cut; // Foto inzwischen gewechselt? Dann verwerfen
    setBusy(false);
  } catch (err) {
    console.error(err);
    setBusy(false, 'Freistellen nicht möglich');
  }
  render();
}

// ---------- Rendering ----------
function renderNow() {
  const d = design();
  if (canvas.width !== d.width) canvas.width = d.width;
  if (canvas.height !== d.height) canvas.height = d.height;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  d.draw(ctx, {
    drawPhoto,
    name: state.name.trim(),
    team: settings.team,
    crest: state.crest,
    colors: settings.colors,
    font: FONT,
  });
}
let raf = 0;
function render() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; renderNow(); });
}

// ---------- Eingaben ----------
$('photo').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    if (state.imgUrl) URL.revokeObjectURL(state.imgUrl);
    state.imgUrl = URL.createObjectURL(file);
    state.img = await loadImage(state.imgUrl);
    state.cutout = null;
    state.zoom = 1; state.ox = 0; state.oy = 0;
    $('zoom').value = 1;
    render();
    updateCutout();
  } catch (err) {
    alert('Das Foto konnte nicht geladen werden.');
    console.error(err);
  }
  e.target.value = ''; // gleiches Foto erneut wählbar
});

$('removeBg').addEventListener('change', (e) => {
  settings.removeBg = e.target.checked;
  saveSettings();
  updateCutout();
});

$('name').addEventListener('input', (e) => { state.name = e.target.value; render(); });

$('zoom').addEventListener('input', (e) => { state.zoom = +e.target.value; render(); });

$('team').addEventListener('input', (e) => { settings.team = e.target.value; saveSettings(); render(); });

$('c1').addEventListener('input', (e) => { settings.colors.primary = e.target.value; saveSettings(); render(); });
$('c2').addEventListener('input', (e) => { settings.colors.accent = e.target.value; saveSettings(); render(); });

const designSelect = $('design');
for (const d of Object.values(designs)) designSelect.add(new Option(d.name, d.id));
designSelect.addEventListener('change', (e) => { settings.design = e.target.value; saveSettings(); render(); });

$('crest').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const dataUrl = await readFileAsDataURL(file);
  const img = await loadCrest(dataUrl);
  if (!img) { alert('Das Wappen konnte nicht gelesen werden.'); return; }
  settings.crestData = dataUrl;
  saveSettings();
  state.crest = img;
  render();
  e.target.value = '';
});

$('reset').addEventListener('click', async () => {
  if (!confirm('Mannschaft, Farben, Design und Wappen auf Standard zurücksetzen?')) return;
  try { localStorage.removeItem(STORE_KEY); } catch {}
  Object.assign(settings, loadSettings());
  syncForm();
  state.crest = await loadCrest(settings.crestUrl);
  render();
});

function syncForm() {
  $('team').value = settings.team;
  $('c1').value = settings.colors.primary;
  $('c2').value = settings.colors.accent;
  designSelect.value = design().id;
  $('removeBg').checked = settings.removeBg;
}

// ---------- Verschieben & Zoomen (Touch/Maus) ----------
const pointers = new Map();
let pinch = null;

function toCanvasScale() { return canvas.width / canvas.getBoundingClientRect().width; }

canvas.addEventListener('pointerdown', (e) => {
  if (!state.img) { $('photo').click(); return; }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  pinch = null;
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId);
  const cur = { x: e.clientX, y: e.clientY };
  pointers.set(e.pointerId, cur);
  const k = toCanvasScale();

  if (pointers.size === 1) {
    state.ox += (cur.x - prev.x) * k;
    state.oy += (cur.y - prev.y) * k;
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch) {
      const newZoom = clamp(state.zoom * dist / pinch.dist, MIN_ZOOM, MAX_ZOOM);
      const f = newZoom / state.zoom;
      state.ox = state.ox * f + (mid.x - pinch.mid.x) * k;
      state.oy = state.oy * f + (mid.y - pinch.mid.y) * k;
      state.zoom = newZoom;
      $('zoom').value = newZoom;
    }
    pinch = { dist, mid };
  }
  render();
});

const endPointer = (e) => { pointers.delete(e.pointerId); pinch = null; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener('wheel', (e) => {
  if (!state.img) return;
  e.preventDefault();
  const newZoom = clamp(state.zoom * Math.exp(-e.deltaY * 0.002), MIN_ZOOM, MAX_ZOOM);
  const f = newZoom / state.zoom;
  state.ox *= f; state.oy *= f;
  state.zoom = newZoom;
  $('zoom').value = newZoom;
  render();
}, { passive: false });

// ---------- Export ----------
$('export').addEventListener('click', async () => {
  renderNow();
  // synchron erzeugen, damit iOS das Teilen-Menü noch als Nutzeraktion akzeptiert
  const dataUrl = canvas.toDataURL(OUTPUT.mime, OUTPUT.quality);
  const blob = dataURLToBlob(dataUrl);
  const safeName = (state.name.trim() || 'Spieler').replace(/[^\p{L}\p{N}_-]+/gu, '_');
  const file = new File([blob], `Spielerkarte_${safeName}.jpg`, { type: OUTPUT.mime });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.warn('Teilen fehlgeschlagen, nutze Download', err);
    }
  }
  showResult(dataUrl, file.name);
});

// Fallback ohne Web Share (z. B. lokal über http): Bild anzeigen -> lange drücken -> "Zu Fotos hinzufügen"
function showResult(dataUrl, fileName) {
  const dlg = $('result');
  $('result-img').src = dataUrl;
  const a = $('result-dl');
  a.href = dataUrl;
  a.download = fileName;
  dlg.showModal();
}
$('result-close').addEventListener('click', () => $('result').close());

// ---------- Start ----------
async function init() {
  syncForm();
  renderNow();
  try {
    const face = new FontFace('Bebas Neue', 'url(assets/fonts/BebasNeue-Regular.ttf)');
    document.fonts.add(await face.load());
  } catch (e) { console.warn('Schrift nicht geladen', e); }
  state.crest = await loadCrest(settings.crestData || settings.crestUrl);
  renderNow();
  if (settings.removeBg) preloadSegmenter();
}
init();
