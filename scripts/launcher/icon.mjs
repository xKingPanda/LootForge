import { crc32, deflateSync } from 'node:zlib';

// Rasterize the shield from public/favicon.svg at each Windows shell size.
function chunk(type, data) {
  const bytes = Buffer.alloc(data.length + 12);
  bytes.writeUInt32BE(data.length, 0);
  bytes.write(type, 4);
  data.copy(bytes, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}

function pixel(x, y) {
  x = Math.abs(x - 40);
  if (
    (y >= 27 && y <= 46 && x <= ((46 - y) * 22) / 19) ||
    (y >= 46 && x <= 4 && y <= 60 - x * 0.75)
  )
    return y >= 32 && x <= 42 - y ? 0x641f20 : 0xffe2a2;
  const inside = (w, top, bottom) =>
    x <= w &&
    y >= top + x * 0.35 &&
    y <= 42 + (bottom - 42) * Math.sqrt(1 - x / w);
  if (inside(27, 11, 76)) return 0x641f20;
  if (inside(33, 5, 83)) return 0x20191a;
  return inside(37, 1, 87) ? 0xd9b475 : 0;
}

function png(size) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header.set([8, 6], 8);
  const rgba = Buffer.alloc(size * (size * 4 + 1));
  let offset = 0;
  for (let y = 0; y < size; y++) {
    offset++;
    for (let x = 0; x < size; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let i = 0; i < 16; i++) {
        const color = pixel(
          ((x + ((i % 4) + 0.5) / 4) * 88) / size - 4,
          ((y + ((i >> 2) + 0.5) / 4) * 88) / size,
        );
        if (!color) continue;
        r += color >> 16;
        g += (color >> 8) & 255;
        b += color & 255;
        a++;
      }
      if (a) rgba.set([r / a, g / a, b / a, (255 * a) / 16], offset);
      offset += 4;
    }
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rgba)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function icon() {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  const images = sizes.map((size, i) => {
    const data = png(size);
    const at = 6 + i * 16;
    header[at] = header[at + 1] = size % 256;
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
    return data;
  });
  return Buffer.concat([header, ...images]);
}
