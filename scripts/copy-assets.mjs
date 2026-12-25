import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const fontsDir = path.join(root, 'www', 'assets', 'fonts');
fs.mkdirSync(fontsDir, { recursive: true });

const copies = [
  [
    path.join(root, 'node_modules', '@fontsource', 'inter', 'files', 'inter-latin-400-normal.woff2'),
    path.join(fontsDir, 'inter-latin-400-normal.woff2'),
  ],
  [
    path.join(root, 'node_modules', '@fontsource', 'inter', 'files', 'inter-latin-500-normal.woff2'),
    path.join(fontsDir, 'inter-latin-500-normal.woff2'),
  ],
  [
    path.join(root, 'node_modules', '@fontsource', 'inter', 'files', 'inter-latin-700-normal.woff2'),
    path.join(fontsDir, 'inter-latin-700-normal.woff2'),
  ],
  [
    path.join(root, 'node_modules', 'material-symbols', 'material-symbols-outlined.woff2'),
    path.join(fontsDir, 'material-symbols-outlined.woff2'),
  ],
];

for (const [src, dest] of copies) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing font asset: ${src}`);
  }
  fs.copyFileSync(src, dest);
}

// Copy Capacitor core + plugin UMD/ESM bundles for offline WebView without a bundler
const vendorDir = path.join(root, 'www', 'assets', 'vendor');
fs.mkdirSync(vendorDir, { recursive: true });

const capFiles = [
  [
    path.join(root, 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js'),
    path.join(vendorDir, 'capacitor.js'),
  ],
];

for (const [src, dest] of capFiles) {
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
  }
}

console.log('Copied local font and vendor assets.');
