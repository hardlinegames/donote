// Builds the Donote app icon (PNG, ICNS, favicon) from one vector source.
// Usage: npm run icons
import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const buildDir = path.join(root, 'build');
const publicDir = path.join(root, 'public');

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#18244d"/>
      <stop offset="0.5" stop-color="#11152f"/>
      <stop offset="1" stop-color="#090c17"/>
    </linearGradient>
    <radialGradient id="glowLime" cx="0.78" cy="0.36" r="0.58">
      <stop offset="0" stop-color="#c8f169" stop-opacity="0.42"/>
      <stop offset="1" stop-color="#c8f169" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowWarm" cx="0.1" cy="0.94" r="0.62">
      <stop offset="0" stop-color="#ff8f6b" stop-opacity="0.34"/>
      <stop offset="1" stop-color="#ff8f6b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="card" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.13"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0.03"/>
    </linearGradient>
    <filter id="blurLime" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="44"/>
    </filter>
    <filter id="blurWhite" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="24"/>
    </filter>
    <clipPath id="clip">
      <rect x="48" y="48" width="928" height="928" rx="224"/>
    </clipPath>
  </defs>

  <rect x="48" y="48" width="928" height="928" rx="224" fill="url(#bg)"/>
  <g clip-path="url(#clip)">
    <rect x="48" y="48" width="928" height="928" fill="url(#glowLime)"/>
    <rect x="48" y="48" width="928" height="928" fill="url(#glowWarm)"/>
    <circle cx="366" cy="776" r="230" fill="none" stroke="#ffffff" stroke-opacity="0.045" stroke-width="2"/>
    <circle cx="366" cy="776" r="340" fill="none" stroke="#ffffff" stroke-opacity="0.035" stroke-width="2"/>
    <circle cx="366" cy="776" r="450" fill="none" stroke="#ffffff" stroke-opacity="0.025" stroke-width="2"/>
  </g>

  <!-- The D constellation: nodes that form a letter D -->
  <circle cx="742" cy="512" r="112" fill="#c8f169" opacity="0.55" filter="url(#blurLime)"/>
  <g fill="none" stroke="#f5f1e8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M360 318 L360 706" stroke-width="30" stroke-opacity="0.9"/>
    <path d="M360 318 L618 344 L742 512 L618 680 L360 706" stroke-width="30" stroke-opacity="0.9"/>
    <path d="M360 512 L520 512" stroke-width="18" stroke-opacity="0.28"/>
  </g>

  <!-- Soft node shadows -->
  <g fill="#05070f" opacity="0.45" filter="url(#blurWhite)">
    <circle cx="360" cy="318" r="44"/>
    <circle cx="360" cy="706" r="44"/>
    <circle cx="618" cy="344" r="42"/>
    <circle cx="618" cy="680" r="42"/>
    <circle cx="742" cy="512" r="96"/>
  </g>

  <!-- Nodes -->
  <circle cx="360" cy="318" r="46" fill="#f5f1e8"/>
  <circle cx="360" cy="706" r="46" fill="#f5f1e8"/>
  <circle cx="618" cy="344" r="42" fill="#f5f1e8"/>
  <circle cx="618" cy="680" r="42" fill="#f5f1e8"/>
  <circle cx="360" cy="512" r="24" fill="#ff8f6b"/>
  <circle cx="742" cy="512" r="92" fill="#c8f169"/>
  <circle cx="742" cy="512" r="92" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="4"/>
  <circle cx="742" cy="512" r="34" fill="#10142d"/>

  <!-- Fine inner highlight -->
  <rect x="49.5" y="49.5" width="925" height="925" rx="222.5" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="3"/>
</svg>`;

async function render(size) {
  return sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
}

function icnsChunk(type, png) {
  const header = Buffer.alloc(8);
  header.write(type, 0, 4, 'ascii');
  header.writeUInt32BE(png.length + 8, 4);
  return Buffer.concat([header, png]);
}

async function main() {
  await mkdir(path.join(buildDir, 'icon.iconset'), { recursive: true });
  await mkdir(publicDir, { recursive: true });

  const sizes = [16, 32, 64, 128, 256, 512, 1024];
  const pngs = {};
  for (const size of sizes) {
    pngs[size] = await render(size);
    await writeFile(path.join(buildDir, 'icon.iconset', `icon_${size}x${size}.png`), pngs[size]);
  }

  // Retina variants for macOS iconutil compatibility.
  await copyFile(path.join(buildDir, 'icon.iconset', 'icon_32x32.png'), path.join(buildDir, 'icon.iconset', 'icon_16x16@2x.png'));
  await copyFile(path.join(buildDir, 'icon.iconset', 'icon_64x64.png'), path.join(buildDir, 'icon.iconset', 'icon_32x32@2x.png'));
  await copyFile(path.join(buildDir, 'icon.iconset', 'icon_256x256.png'), path.join(buildDir, 'icon.iconset', 'icon_128x128@2x.png'));
  await copyFile(path.join(buildDir, 'icon.iconset', 'icon_512x512.png'), path.join(buildDir, 'icon.iconset', 'icon_256x256@2x.png'));
  await copyFile(path.join(buildDir, 'icon.iconset', 'icon_1024x1024.png'), path.join(buildDir, 'icon.iconset', 'icon_512x512@2x.png'));

  await writeFile(path.join(buildDir, 'icon.png'), pngs[1024]);
  await writeFile(path.join(publicDir, 'favicon.png'), pngs[64]);

  // Modern ICNS container with PNG payloads (supported by macOS 10.7+).
  const chunks = [
    icnsChunk('icp4', pngs[16]),
    icnsChunk('icp5', pngs[32]),
    icnsChunk('icp6', pngs[64]),
    icnsChunk('ic07', pngs[128]),
    icnsChunk('ic08', pngs[256]),
    icnsChunk('ic09', pngs[512]),
    icnsChunk('ic10', pngs[1024]),
    icnsChunk('ic11', pngs[32]),
    icnsChunk('ic12', pngs[64]),
    icnsChunk('ic13', pngs[256]),
    icnsChunk('ic14', pngs[512]),
  ];
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(8);
  header.write('icns', 0, 4, 'ascii');
  header.writeUInt32BE(body.length + 8, 4);
  await writeFile(path.join(buildDir, 'icon.icns'), Buffer.concat([header, body]));

  await rm(path.join(buildDir, 'icon.iconset'), { recursive: true, force: true });
  console.log('Icons geschrieben: build/icon.png, build/icon.icns, public/favicon.png');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
