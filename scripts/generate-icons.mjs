// Genera los iconos de la PWA a partir de un SVG original (SKIN-04: arte propio, sin assets de terceros).
// Uso: pnpm icons
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const NAVY = '#1f2a44';
const SUN = '#e8574a';
const SNOW = '#f7f5f2';
const SPARK = '#f2c066';

/** Sol + montaña nevada genérica + chispa de XP. `pad` reduce el dibujo para la zona segura maskable. */
function art(pad = 0) {
  const s = 1 - pad * 2;
  const t = (v) => (512 * pad + v * s).toFixed(1);
  const k = s.toFixed(3);
  return `
  <circle cx="${t(256)}" cy="${t(214)}" r="${(118 * s).toFixed(1)}" fill="${SUN}"/>
  <path transform="translate(${t(0)} ${t(0)}) scale(${k})"
        d="M56 430 L206 236 Q256 176 306 236 L456 430 Z" fill="${SNOW}"/>
  <path transform="translate(${t(0)} ${t(0)}) scale(${k})"
        d="M206 236 Q256 176 306 236 L282 266 L262 248 L244 270 L226 252 Z" fill="${NAVY}" opacity="0.18"/>
  <path transform="translate(${t(0)} ${t(0)}) scale(${k})"
        d="M392 92 L402 122 L432 132 L402 142 L392 172 L382 142 L352 132 L382 122 Z" fill="${SPARK}"/>`;
}

const svg = ({ rounded, pad }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${NAVY}"/>${art(pad)}
</svg>`;

await mkdir('public/icons', { recursive: true });
const standard = svg({ rounded: true, pad: 0 });
const square = svg({ rounded: false, pad: 0 });
const maskable = svg({ rounded: false, pad: 0.1 });

await writeFile('public/icons/favicon.svg', standard);
await sharp(Buffer.from(standard)).resize(192).png().toFile('public/icons/icon-192.png');
await sharp(Buffer.from(standard)).resize(512).png().toFile('public/icons/icon-512.png');
await sharp(Buffer.from(maskable)).resize(512).png().toFile('public/icons/icon-maskable-512.png');
// iOS aplica su propia máscara: el apple-touch-icon va cuadrado y sin transparencia.
await sharp(Buffer.from(square)).resize(180).png().toFile('public/icons/apple-touch-icon.png');
console.log('Iconos generados en public/icons/');
