import sharp from 'sharp';
import fs from 'fs';

export async function preprocessVariants(inputPath) {
  const buf = fs.readFileSync(inputPath);
  const variants = [];

  const tasks = [
    sharp(buf).grayscale().toBuffer(),
    sharp(buf).normalise().toBuffer(),
    sharp(buf).resize({ width: 1600, withoutEnlargement: true }).toBuffer(),
    sharp(buf).threshold(140).toBuffer(),
    sharp(buf).linear(1.2, -10).toBuffer() // contrast-ish
  ];
  const outs = await Promise.allSettled(tasks);
  outs.forEach((r, i) => {
    if (r.status === 'fulfilled') variants.push({ name: `v${i+1}`, buffer: r.value });
  });
  // include original last
  variants.push({ name: 'orig', buffer: buf });
  return variants;
}
