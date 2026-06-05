const fs = require('fs');
const path = require('path');

const size = 256;
const pixelData = Buffer.alloc(size * size * 4);

function setPixel(x, y, r, g, b, a = 255) {
  const row = size - 1 - y;
  const index = (row * size + x) * 4;
  pixelData[index] = b;
  pixelData[index + 1] = g;
  pixelData[index + 2] = r;
  pixelData[index + 3] = a;
}

function roundedRect(x, y, w, h, radius, color) {
  for (let py = y; py < y + h; py += 1) {
    for (let px = x; px < x + w; px += 1) {
      const dx = Math.max(x - px, 0, px - (x + w - 1));
      const dy = Math.max(y - py, 0, py - (y + h - 1));
      const cornerX = px < x + radius ? x + radius : px >= x + w - radius ? x + w - radius - 1 : px;
      const cornerY = py < y + radius ? y + radius : py >= y + h - radius ? y + h - radius - 1 : py;
      const distance = Math.hypot(px - cornerX, py - cornerY);
      if ((dx === 0 && dy === 0) || distance <= radius) setPixel(px, py, ...color);
    }
  }
}

function line(x1, y1, x2, y2, width, color) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  for (let i = 0; i <= steps; i += 1) {
    const t = steps === 0 ? 0 : i / steps;
    const x = Math.round(x1 + (x2 - x1) * t);
    const y = Math.round(y1 + (y2 - y1) * t);
    roundedRect(x - width / 2, y - width / 2, width, width, width / 2, color);
  }
}

function circle(cx, cy, radius, color) {
  for (let y = cy - radius; y <= cy + radius; y += 1) {
    for (let x = cx - radius; x <= cx + radius; x += 1) {
      if (x < 0 || x >= size || y < 0 || y >= size) continue;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) setPixel(x, y, ...color);
    }
  }
}

roundedRect(14, 14, 228, 228, 42, [17, 23, 36, 255]);
roundedRect(25, 25, 206, 206, 34, [26, 38, 56, 255]);
roundedRect(35, 35, 186, 186, 28, [14, 21, 33, 255]);

line(83, 72, 83, 184, 18, [72, 216, 196, 255]);
line(90, 128, 166, 72, 18, [72, 216, 196, 255]);
line(92, 128, 174, 184, 18, [244, 184, 96, 255]);
circle(174, 184, 16, [244, 184, 96, 255]);

const iconDir = path.join(__dirname, '..', 'build');
fs.mkdirSync(iconDir, { recursive: true });

const bitmapInfoHeader = Buffer.alloc(40);
bitmapInfoHeader.writeUInt32LE(40, 0);
bitmapInfoHeader.writeInt32LE(size, 4);
bitmapInfoHeader.writeInt32LE(size * 2, 8);
bitmapInfoHeader.writeUInt16LE(1, 12);
bitmapInfoHeader.writeUInt16LE(32, 14);
bitmapInfoHeader.writeUInt32LE(0, 16);
bitmapInfoHeader.writeUInt32LE(pixelData.length, 20);

const xorMask = pixelData;
const andMask = Buffer.alloc(Math.ceil(size / 32) * 4 * size);
const imageData = Buffer.concat([bitmapInfoHeader, xorMask, andMask]);

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);

const directory = Buffer.alloc(16);
directory.writeUInt8(0, 0);
directory.writeUInt8(0, 1);
directory.writeUInt8(0, 2);
directory.writeUInt8(0, 3);
directory.writeUInt16LE(1, 4);
directory.writeUInt16LE(32, 6);
directory.writeUInt32LE(imageData.length, 8);
directory.writeUInt32LE(header.length + directory.length, 12);

fs.writeFileSync(path.join(iconDir, 'icon.ico'), Buffer.concat([header, directory, imageData]));
