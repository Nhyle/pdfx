import sharp from 'sharp';
import { join } from 'path';

async function exportAssets() {
  const root = process.cwd();
  const storeDir = join(root, 'public', 'store');

  const iconSvg = join(storeDir, 'icon.svg');
  const featureSvg = join(storeDir, 'feature-graphic.svg');

  // Export 512x512 icon PNG
  await sharp(iconSvg, { density: 300 })
    .resize(512, 512)
    .png({ quality: 100 })
    .toFile(join(storeDir, 'icon-512.png'));

  // Export 1024x500 feature graphic PNG
  await sharp(featureSvg, { density: 300 })
    .resize(1024, 500)
    .png({ quality: 100 })
    .toFile(join(storeDir, 'feature-graphic-1024x500.png'));

  // Optional JPG for feature graphic
  await sharp(featureSvg, { density: 300 })
    .resize(1024, 500)
    .jpeg({ quality: 90 })
    .toFile(join(storeDir, 'feature-graphic-1024x500.jpg'));

  console.log('Store assets exported:\n - public/store/icon-512.png\n - public/store/feature-graphic-1024x500.png\n - public/store/feature-graphic-1024x500.jpg');
}

exportAssets().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});