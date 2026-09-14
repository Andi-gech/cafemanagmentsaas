import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const publicIconsDir = path.resolve('public/icons');
fs.mkdirSync(publicIconsDir, { recursive: true });

// Vector SVG for Standard PWA Icon (with slight padding and rounded aesthetic)
const standardSvg = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#141a22"/>
      <stop offset="100%" stop-color="#090c10"/>
    </linearGradient>
    <linearGradient id="primaryGrad" x1="120" y1="140" x2="380" y2="400" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#4ade80"/>
      <stop offset="50%" stop-color="#36c819"/>
      <stop offset="100%" stop-color="#15803d"/>
    </linearGradient>
    <linearGradient id="steamGrad" x1="0" y1="120" x2="0" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#36c819" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#4ade80" stop-opacity="0.1"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="16" flood-color="#36c819" flood-opacity="0.35"/>
    </filter>
  </defs>

  <!-- Background rounded card -->
  <rect width="512" height="512" rx="108" fill="url(#bgGrad)"/>
  <rect x="2" y="2" width="508" height="508" rx="106" stroke="#36c819" stroke-width="4" stroke-opacity="0.25"/>

  <!-- Glowing Accent Ring -->
  <circle cx="256" cy="256" r="184" stroke="url(#primaryGrad)" stroke-width="2" stroke-dasharray="8 12" opacity="0.4"/>

  <!-- Steam Waves -->
  <path d="M210 130 C200 110 220 90 210 70" stroke="url(#steamGrad)" stroke-width="12" stroke-linecap="round" fill="none"/>
  <path d="M256 120 C246 100 266 80 256 60" stroke="url(#steamGrad)" stroke-width="12" stroke-linecap="round" fill="none"/>
  <path d="M302 130 C292 110 312 90 302 70" stroke="url(#steamGrad)" stroke-width="12" stroke-linecap="round" fill="none"/>

  <!-- Coffee Cup Body -->
  <g filter="url(#glow)">
    <path d="M150 160 H330 C330 260 305 310 256 310 C207 310 150 260 150 160 Z" fill="url(#primaryGrad)"/>
    
    <!-- Cup Handle -->
    <path d="M325 185 H365 C395 185 395 255 365 255 H310" stroke="url(#primaryGrad)" stroke-width="24" stroke-linecap="round" fill="none"/>

    <!-- Saucer / Base Platform (representing both saucer & digital terminal base) -->
    <path d="M130 340 H382 C395 340 400 354 388 360 L370 368 C360 372 152 372 142 368 L124 360 C112 354 117 340 130 340 Z" fill="#22c55e"/>
    
    <!-- Digital checkmark emblem in cup center -->
    <path d="M225 235 L245 255 L285 205" stroke="#090c10" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </g>

  <!-- Subtle brand text baseline -->
  <text x="256" y="440" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="34" font-weight="800" fill="#ffffff" letter-spacing="4">CAFÉOS</text>
  <circle cx="346" cy="432" r="5" fill="#36c819"/>
</svg>
`;

// Vector SVG for Maskable PWA Icon (full bleed background, all content inside 80% safe zone: 512 * 0.8 = ~410px centered)
const maskableSvg = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgGradMask" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#141a22"/>
      <stop offset="100%" stop-color="#090c10"/>
    </linearGradient>
    <linearGradient id="primaryGradMask" x1="120" y1="140" x2="380" y2="400" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#4ade80"/>
      <stop offset="50%" stop-color="#36c819"/>
      <stop offset="100%" stop-color="#15803d"/>
    </linearGradient>
    <linearGradient id="steamGradMask" x1="0" y1="120" x2="0" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#36c819" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#4ade80" stop-opacity="0.1"/>
    </linearGradient>
    <filter id="glowMask" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="12" flood-color="#36c819" flood-opacity="0.35"/>
    </filter>
  </defs>

  <!-- Full Bleed Background -->
  <rect width="512" height="512" fill="url(#bgGradMask)"/>

  <!-- Inside Safe Zone (Scale to ~0.78 and center) -->
  <g transform="translate(56, 45) scale(0.78)">
    <!-- Steam Waves -->
    <path d="M210 130 C200 110 220 90 210 70" stroke="url(#steamGradMask)" stroke-width="12" stroke-linecap="round" fill="none"/>
    <path d="M256 120 C246 100 266 80 256 60" stroke="url(#steamGradMask)" stroke-width="12" stroke-linecap="round" fill="none"/>
    <path d="M302 130 C292 110 312 90 302 70" stroke="url(#steamGradMask)" stroke-width="12" stroke-linecap="round" fill="none"/>

    <!-- Coffee Cup Body -->
    <g filter="url(#glowMask)">
      <path d="M150 160 H330 C330 260 305 310 256 310 C207 310 150 260 150 160 Z" fill="url(#primaryGradMask)"/>
      <path d="M325 185 H365 C395 185 395 255 365 255 H310" stroke="url(#primaryGradMask)" stroke-width="24" stroke-linecap="round" fill="none"/>
      <path d="M130 340 H382 C395 340 400 354 388 360 L370 368 C360 372 152 372 142 368 L124 360 C112 354 117 340 130 340 Z" fill="#22c55e"/>
      <path d="M225 235 L245 255 L285 205" stroke="#090c10" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </g>

    <!-- Brand text -->
    <text x="256" y="440" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="36" font-weight="800" fill="#ffffff" letter-spacing="4">CAFÉOS</text>
    <circle cx="350" cy="432" r="5" fill="#36c819"/>
  </g>
</svg>
`;

async function generate() {
  console.log('Generating PWA Icons in /public/icons...');

  const standardBuffer = Buffer.from(standardSvg(512));
  const maskableBuffer = Buffer.from(maskableSvg(512));

  // 1. icon-512x512.png
  await sharp(standardBuffer).resize(512, 512).png().toFile(path.join(publicIconsDir, 'icon-512x512.png'));
  console.log('✓ icon-512x512.png');

  // 2. icon-192x192.png
  await sharp(standardBuffer).resize(192, 192).png().toFile(path.join(publicIconsDir, 'icon-192x192.png'));
  console.log('✓ icon-192x192.png');

  // 3. icon-maskable-512x512.png
  await sharp(maskableBuffer).resize(512, 512).png().toFile(path.join(publicIconsDir, 'icon-maskable-512x512.png'));
  console.log('✓ icon-maskable-512x512.png');

  // 4. icon-maskable-192x192.png
  await sharp(maskableBuffer).resize(192, 192).png().toFile(path.join(publicIconsDir, 'icon-maskable-192x192.png'));
  console.log('✓ icon-maskable-192x192.png');

  // 5. apple-touch-icon.png (180x180)
  await sharp(standardBuffer).resize(180, 180).png().toFile(path.join(publicIconsDir, 'apple-touch-icon.png'));
  console.log('✓ apple-touch-icon.png');

  // 6. favicon-32x32.png
  await sharp(standardBuffer).resize(32, 32).png().toFile(path.join(publicIconsDir, 'favicon-32x32.png'));
  console.log('✓ favicon-32x32.png');

  // Save SVG source as well
  fs.writeFileSync(path.join(publicIconsDir, 'icon.svg'), standardSvg(512));
  fs.writeFileSync(path.resolve('public', 'favicon.svg'), standardSvg(512));
  console.log('✓ SVG icons created');

  console.log('All PWA icons generated successfully!');
}

generate().catch(err => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
