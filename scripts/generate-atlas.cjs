const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

// Stardew Valley-inspired 24x32 pixel-art grids, scaled 32x -> 768x1024 per cell (2304x1024 atlas)
const GRID_W = 24;
const GRID_H = 32;
const SCALE = 32;
const CELL_W = GRID_W * SCALE; // 768
const H = GRID_H * SCALE;      // 1024
const W = CELL_W * 3;          // 2304

const PALETTE = {
  '.': null,
  // Outlines: warm deep plum-ink + softer inner seam
  'O': [38, 24, 46, 255],
  'o': [62, 44, 72, 255],
  // Hair: rich Stardew chestnut brown
  'L': [196, 132, 82, 255],  // sunlit highlight
  'H': [148, 88, 54, 255],   // base hair
  'h': [102, 56, 36, 255],   // deep hair shadow
  // Sport headband & lime accents
  'G': [163, 230, 53, 255],
  'g': [101, 163, 13, 255],
  // Skin: Stardew warm peach
  'W': [255, 224, 196, 255], // highlight
  'S': [246, 196, 160, 255], // base skin
  's': [218, 154, 118, 255], // shadow
  'C': [244, 136, 132, 255], // rosy cheek
  // Stardew 2px tall eyes
  'E': [34, 24, 46, 255],    // iris/pupil
  'e': [252, 252, 255, 255], // sclera/catchlight
  // Sporty hoodie / jacket (slate-teal + cream collar)
  'K': [106, 152, 196, 255], // shoulder highlight
  'J': [70, 110, 154, 255],  // jacket base
  'j': [48, 78, 116, 255],   // jacket shadow
  'T': [242, 246, 250, 255], // cream collar / trim
  't': [196, 210, 226, 255], // trim shadow
  // Joggers / pants
  'Q': [84, 96, 130, 255],   // highlight
  'P': [58, 68, 96, 255],    // base
  'p': [38, 46, 68, 255],    // shadow
  // Sneakers
  'B': [246, 248, 252, 255],
  'b': [188, 200, 218, 255],
  'M': [163, 230, 53, 255]
};

// Cell 0: 窄长轮廓 (slim, lean athletic frame)
const SLIM = [
  '.........OOOOOO.........',
  '.......OOLLHHHHOO.......',
  '......OLHHHHHHHHhO......',
  '.....OHHGGGGGGGGHhO.....',
  '.....OHHgLLLLLLgHhO.....',
  '.....OhHSWSSSSWSHhO.....',
  '.....OhSSESSSSESShO.....',
  '......OSSESSSSESSO......',
  '......OSCSSSSSCSsO......',
  '.......OOssssssOO.......',
  '......OOKJJTTJJjOO......',
  '.....OKKJJJttJJJjJO.....',
  '....OOKJJJJJJJJJJjOO....',
  '....OKJoJJJGGJJJoJjO....',
  '....OJJoJJJJJJJJoJjO....',
  '....OjjoojjJJjjoojjO....',
  '....OSSOoPPPPPPoOSSO....',
  '.....OO.OPQPPQPO.OO.....',
  '........OPPPPPPO........',
  '.......OQPPOOPPPO.......',
  '.......OPPO..OPPO.......',
  '.......OPPO..OPPO.......',
  '.......OpPO..OpPO.......',
  '.......OpPO..OpPO.......',
  '.......OpPO..OpPO.......',
  '.......OpPO..OpPO.......',
  '........OO....OO........',
  '.......OBBO..OBBO.......',
  '......OBBBbOOBBBbO......',
  '......OMMMMOOMMMMO......',
  '.......OOOO..OOOO.......',
  '........................'
];

// Cell 1: 中等轮廓 (regular, balanced Stardew frame)
const REGULAR = [
  '........OOOOOOOO........',
  '......OOLLHHHHHhOO......',
  '.....OLHHHHHHHHHHhO.....',
  '....OHHHGGGGGGGGHHhO....',
  '....OHHgLLLLLLLLgHhO....',
  '....OhHSWWSSSSWWSHhO....',
  '....OhSSSESSSSESSshO....',
  '.....OSSSESSSSESSSO.....',
  '.....OSSCSSSSSCSSsO.....',
  '......OOOssssssOOO......',
  '.....OOKKJJTTJJjKOO.....',
  '....OKKKJJJttJJJjJKO....',
  '...OOKKJJJJJJJJJJjJKO...',
  '...OKKJoJJGGGGJJoJjJO...',
  '...OJJJoJJJJJJJJoJjJO...',
  '...OjjjoojjJJJjjoojjO...',
  '...OSSOoPPPPPPPPOoSSO...',
  '....OO.OPQQPPQQPPO.OO...',
  '.......OPPPPPPPPPO......',
  '......OQPPPOOPPPQO......',
  '......OPPPO..OPPPO......',
  '......OPPPO..OPPPO......',
  '......OpPPO..OpPPO......',
  '......OpPPO..OpPPO......',
  '......OpPPO..OpPPO......',
  '......OpPPO..OpPPO......',
  '.......OOO....OOO.......',
  '......OBBBO..OBBBO......',
  '.....OBBBBbOOBBBBbO.....',
  '.....OMMMMMOOMMMMMO.....',
  '......OOOOO..OOOOO......',
  '........................'
];

// Cell 2: 圆润轮廓 (rounded, warm sturdy Stardew frame)
const ROUNDED = [
  '........OOOOOOOO........',
  '......OOLLHHHHHhOO......',
  '.....OLHHHHHHHHHHhO.....',
  '....OHHHGGGGGGGGHHhO....',
  '....OHHgLLLLLLLLgHhO....',
  '....OhHSWWSSSSWWSHhO....',
  '....OhSSSESSSSESSshO....',
  '.....OSSSESSSSESSSO.....',
  '.....OSSCSSSSSCSSsO.....',
  '.....OOOOssssssOOOO.....',
  '....OOKKKJJTTJJjKKOO....',
  '...OKKKKJJJttJJJjJKKO...',
  '..OOKKKJJJJJJJJJJjJKKO..',
  '..OKKKJoJJGGGGJJoJjJJO..',
  '..OJJJJoJJJJJJJJoJjJJO..',
  '..OjjjjoojjJJJjjoojjjO..',
  '..OSSOoPPPPPPPPPPoOSSO..',
  '...OO.OPQQPPPPQQPPO.OO..',
  '......OPPPPPPPPPPPO.....',
  '.....OQPPPPOOPPPPQO.....',
  '.....OPPPPO..OPPPPO.....',
  '.....OPPPPO..OPPPPO.....',
  '.....OpPPPO..OpPPPO.....',
  '.....OpPPPO..OpPPPO.....',
  '.....OpPPPO..OpPPPO.....',
  '.....OpPPPO..OpPPPO.....',
  '......OOOO....OOOO......',
  '.....OBBBBO..OBBBBO.....',
  '....OBBBBBbOOBBBBBbO....',
  '....OMMMMMMOOMMMMMMO....',
  '.....OOOOOO..OOOOOO.....',
  '........................'
];

const CELLS = [SLIM, REGULAR, ROUNDED];
const buf = Buffer.alloc(W * H * 4, 0);

CELLS.forEach((grid, cellIdx) => {
  if (grid.length !== GRID_H) {
    throw new Error(`Cell ${cellIdx} height ${grid.length} !== ${GRID_H}`);
  }
  const offsetX = cellIdx * CELL_W;
  for (let gy = 0; gy < GRID_H; gy++) {
    const row = grid[gy];
    if (row.length !== GRID_W) {
      throw new Error(`Cell ${cellIdx} row ${gy} width ${row.length} !== ${GRID_W}`);
    }
    for (let gx = 0; gx < GRID_W; gx++) {
      const ch = row[gx];
      const rgba = PALETTE[ch];
      if (!rgba) continue;
      for (let py = 0; py < SCALE; py++) {
        const y = gy * SCALE + py;
        for (let px = 0; px < SCALE; px++) {
          const x = offsetX + gx * SCALE + px;
          const idx = (y * W + x) * 4;
          buf[idx] = rgba[0];
          buf[idx + 1] = rgba[1];
          buf[idx + 2] = rgba[2];
          buf[idx + 3] = rgba[3];
        }
      }
    }
  }
});

// Encode RGBA buffer as PNG
function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c ^= data[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) {
  const rowStart = y * (W * 4 + 1);
  raw[rowStart] = 0;
  buf.copy(raw, rowStart + 1, y * W * 4, (y + 1) * W * 4);
}
const idat = zlib.deflateSync(raw, { level: 9 });

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0))
]);

const outPath = path.resolve(__dirname, '../miniprogram/assets/partner-midnight-atlas.png');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, png);
console.log(`Generated Stardew-style pixel atlas ${outPath} (${W}x${H}, ${png.length} bytes)`);
