/**
 * Design "Klassisch" – Sammelkarten-Look mit weißem Rand, Farbpanel,
 * schrägem Namensbanner, Wappen-Badge und Mannschaftszeile.
 *
 * Design-Schnittstelle:
 *   id, name          – Kennung und Anzeigename
 *   width, height     – Canvas-Größe in px (2:3)
 *   photoArea         – Bereich, den das Foto füllt (für Zoom/Verschieben)
 *   draw(ctx, data)   – zeichnet die Karte; data = { drawPhoto, name, team, crest, colors, font }
 *                       drawPhoto(ctx) zeichnet das Foto in photoArea (ohne Clipping)
 */
import { shade, roundRectPath, fitText, drawContain } from '../util.js';

const W = 1200, H = 1800;
const M = 48;              // weißer Rand (zugleich Sicherheitsabstand beim randlosen Druck)
const PANEL_R = 36;

const photoArea = { x: M, y: M, w: W - 2 * M, h: 1340 };

// Namensbanner (leicht schräg)
const BANNER = { yLeftTop: 1215, yRightTop: 1175, height: 200 };
// Wappen-Badge (Mittelpunkt und maximale Kantenlänge)
const BADGE = { cx: W - M - 180, cy: 1130, size: 300 };

function drawCrestFallback(ctx, cx, cy, size, colors) {
  // einfaches Schild als Platzhalter, falls kein Wappen hinterlegt ist
  const w = size * 0.75, h = size;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.quadraticCurveTo(cx + w / 2, cy + h * 0.35, cx, cy + h / 2);
  ctx.quadraticCurveTo(cx - w / 2, cy + h * 0.35, cx - w / 2, cy);
  ctx.closePath();
  ctx.fillStyle = colors.primary;
  ctx.fill();
  ctx.lineWidth = size * 0.06;
  ctx.strokeStyle = colors.accent;
  ctx.stroke();
}

export default {
  id: 'classic',
  name: 'Klassisch',
  width: W,
  height: H,
  photoArea,

  draw(ctx, { drawPhoto, name, team, crest, colors, font }) {
    const { primary, accent } = colors;
    const dark = shade(primary, -0.45);

    // 1) weißer Kartenrand
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // 2) Farbpanel (alles weitere wird darauf geclippt)
    ctx.save();
    roundRectPath(ctx, M, M, W - 2 * M, H - 2 * M, PANEL_R);
    ctx.clip();

    const bg = ctx.createLinearGradient(0, M, 0, H - M);
    bg.addColorStop(0, shade(primary, 0.15));
    bg.addColorStop(1, dark);
    ctx.fillStyle = bg;
    ctx.fillRect(M, M, W - 2 * M, H - 2 * M);

    // 3) Foto
    ctx.save();
    ctx.beginPath();
    ctx.rect(photoArea.x, photoArea.y, photoArea.w, photoArea.h);
    ctx.clip();
    drawPhoto(ctx);
    // Abdunklung zum unteren Rand für bessere Lesbarkeit
    const fade = ctx.createLinearGradient(0, photoArea.y + photoArea.h - 420, 0, photoArea.y + photoArea.h);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = fade;
    ctx.fillRect(photoArea.x, photoArea.y, photoArea.w, photoArea.h);
    ctx.restore();

    // 4) unterer Bereich: dezente Diagonalstreifen
    ctx.save();
    ctx.beginPath();
    ctx.rect(M, photoArea.y + photoArea.h - 40, W - 2 * M, H);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 18;
    for (let x = -H; x < W + H; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x + 500, H - 500);
      ctx.stroke();
    }
    ctx.restore();

    // 5) Namensbanner (Schatten + Banner)
    const { yLeftTop: yl, yRightTop: yr, height: bh } = BANNER;
    const bannerPath = (dy) => {
      ctx.beginPath();
      ctx.moveTo(M, yl + dy);
      ctx.lineTo(W - M, yr + dy);
      ctx.lineTo(W - M, yr + bh + dy);
      ctx.lineTo(M, yl + bh + dy);
      ctx.closePath();
    };
    bannerPath(16);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    bannerPath(0);
    const bannerGrad = ctx.createLinearGradient(0, yr, 0, yl + bh);
    bannerGrad.addColorStop(0, shade(accent, 0.25));
    bannerGrad.addColorStop(1, shade(accent, -0.1));
    ctx.fillStyle = bannerGrad;
    ctx.fill();

    // Name auf dem Banner (gleicher Neigungswinkel)
    const angle = Math.atan2(yr - yl, W - 2 * M);
    const textLeft = M + 60;
    const textMaxW = BADGE.cx - BADGE.size / 2 - 40 - textLeft;
    const label = (name || 'Vorname').toUpperCase();
    ctx.save();
    const tx = textLeft, ty = yl + bh / 2 + Math.tan(angle) * (textLeft - M);
    ctx.translate(tx, ty);
    ctx.rotate(angle);
    fitText(ctx, label, textMaxW, 210, 80, font);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = name ? dark : 'rgba(0,0,0,0.25)';
    ctx.fillText(label, 0, 10); // Bebas Neue sitzt optisch etwas hoch
    ctx.restore();

    // 6) Mannschaft / Jahrgang
    const teamLabel = (team || '').toUpperCase();
    const teamY = 1590;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitText(ctx, teamLabel, W - 2 * M - 260, 110, 50, font);
    ctx.fillText(teamLabel, W / 2, teamY + 6);
    // Zierlinien links und rechts
    const tw = ctx.measureText(teamLabel).width;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    const gap = 30, lineLen = Math.max(40, (W - 2 * M - tw) / 2 - gap - 50);
    ctx.beginPath();
    ctx.moveTo(W / 2 - tw / 2 - gap, teamY);
    ctx.lineTo(W / 2 - tw / 2 - gap - lineLen, teamY);
    ctx.moveTo(W / 2 + tw / 2 + gap, teamY);
    ctx.lineTo(W / 2 + tw / 2 + gap + lineLen, teamY);
    ctx.stroke();

    ctx.restore(); // Panel-Clip aufheben

    // 7) Akzent-Innenrahmen
    ctx.lineWidth = 10;
    ctx.strokeStyle = accent;
    roundRectPath(ctx, M + 5, M + 5, W - 2 * M - 10, H - 2 * M - 10, PANEL_R - 5);
    ctx.stroke();

    // 8) Wappen – Form richtet sich nach dem Wappen selbst
    drawCrestBadge(ctx, crest, angle, colors);
  },

  // Hintergrund hinter dem freigestellten Foto: Strahlenkranz in Vereinsfarben
  backdrop(ctx, { primary, accent }) {
    const { x, y, w, h } = photoArea;
    const cx = x + w / 2, cy = y + h * 0.42;
    const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, h * 0.85);
    g.addColorStop(0, shade(primary, 0.45));
    g.addColorStop(0.55, primary);
    g.addColorStop(1, shade(primary, -0.5));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Strahlen
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    const rays = 24, R = h * 1.2;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2, a1 = a0 + Math.PI / rays;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // dezenter Lichtschein in Akzentfarbe hinter dem Kopf
    const glow = ctx.createRadialGradient(cx, cy - 60, 0, cx, cy - 60, w * 0.5);
    glow.addColorStop(0, hexToRgba(accent, 0.35));
    glow.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);
  },
};

function hexToRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * Eckige Wappen mit eigenem Hintergrund (crest.opaque) -> Plakette mit weißem Rahmen,
 * leicht geneigt wie das Namensband. Freigestellte Wappen -> frei mit Schlagschatten.
 */
function drawCrestBadge(ctx, crest, angle, colors) {
  const { cx, cy, size } = BADGE;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  if (!crest) {
    drawCrestFallback(ctx, 0, 0, size * 0.9, colors);
    ctx.restore();
    return;
  }

  // Seitenverhältnis des Wappens beibehalten
  const ratio = crest.height / crest.width;
  const w = ratio > 1 ? size / ratio : size;
  const h = ratio > 1 ? size : size * ratio;

  if (crest.opaque) {
    const pad = 14, r = 18;
    const fw = w + pad * 2, fh = h + pad * 2;
    // Schatten + weißer Rahmen
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    roundRectPath(ctx, -fw / 2, -fh / 2, fw, fh, r);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
    // Akzentkante
    roundRectPath(ctx, -fw / 2, -fh / 2, fw, fh, r);
    ctx.lineWidth = 8;
    ctx.strokeStyle = colors.accent;
    ctx.stroke();
    // Wappen mit leicht abgerundeten Ecken
    ctx.save();
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 6);
    ctx.clip();
    ctx.drawImage(crest, -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    drawContain(ctx, crest, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
}
