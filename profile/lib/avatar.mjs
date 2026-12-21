// Read the profile photo and turn it into a 40x40 luminance mosaic.
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * @returns {Promise<number[][]>} 40 rows of 40 values: -1 = background/empty,
 * 0..6 = ink strength (0 light, 6 darkest).
 */
export async function readPhotoGrid(root, config) {
  const configured = config.avatar || 'profile/assets/avatar.jpg';
  const path = configured.startsWith('profile/') ? join(root, configured) : join(root, 'profile', 'assets', 'avatar.jpg');
  if (!existsSync(path)) throw new Error(`Profile photo not found at ${path}. Put your photo there or update config.avatar.`);

  const size = 40;
  const { data, info } = await sharp(path)
    .rotate()
    .flatten({ background: '#F6F1EA' })
    .resize(size, size, { fit: 'cover', position: 'centre' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels;
  const lumAt = (x, y) => {
    const i = (y * size + x) * channels;
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const corners = [lumAt(0, 0), lumAt(size - 1, 0), lumAt(0, size - 1), lumAt(size - 1, size - 1)];
  const bgLum = corners.reduce((a, b) => a + b, 0) / corners.length;

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const lum = lumAt(x, y);
      // Plain bright background becomes empty squares; darker pixels map to ink.
      const ink = Math.max(0, Math.min(1, (bgLum - lum - 0.04) / Math.max(0.2, bgLum - 0.12)));
      row.push(ink < 0.12 ? -1 : Math.min(6, Math.floor(ink * 7)));
    }
    grid.push(row);
  }
  return grid;
}
