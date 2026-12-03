// The World In One Day — a front page for Thursday, 3 December 2026.
// Entry for the make.fun bounty "news-image-20261203" (Node 22, standard
// library only, no network, no image files): this program draws the whole
// newspaper itself, pixel by pixel, and writes it to entry.png.
//
// The day it sums up, as reported on 3 December 2026:
//   - Russia's drone and missile strikes kill at least 25 across Ukraine
//     and damage the German embassy in Kyiv; Rubio warns NATO in Brussels
//     that the war risks spreading.
//   - The US Congress passes the bill forcing release of more Epstein
//     files (Senate unanimous); it heads to the president's desk.
//   - Nepal nearly doubles its August flood death toll to 5,366 as
//     thousands of the missing are declared dead.
//   - November 2026 was the first month on record more than 2 degrees C
//     above pre-industrial levels (Copernicus data, reported today).
//   - Doctors in Congo begin testing a vaccine against the Ebola strain
//     that has killed more than 6,000 people.
//   - Kim Jong Un, on a state visit to Beijing, meets Xi Jinping and
//     pledges closer ties; Nvidia's Jensen Huang faces Congress over
//     chips reaching China.
//   - Also: Houthi missile debris injures four in Riyadh; a record storm
//     floods Southern California; more than 100 are feared dead on a
//     migrant boat off Mauritania; South Korea's top court finalises a
//     five-year sentence for former first lady Kim Keon-hee.
//
// Layout: a classic front page. Masthead, a dark date bar that names the
// day, one lead story with a drawn scene, six panels with one bold icon
// each, and an "also today" strip along the bottom. All lettering comes
// from the hand-made 5x7 bitmap font in this file, so no text can smear.

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- canvas

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type Rgb = [number, number, number];
const PAPER: Rgb = [246, 241, 229];
const INK: Rgb = [26, 26, 32];
const RED: Rgb = [172, 32, 40];
const NAVY: Rgb = [24, 52, 96];
const GOLD: Rgb = [214, 158, 44];
const SKY: Rgb = [16, 24, 52];
const SMOKE: Rgb = [88, 92, 110];
const FIRE: Rgb = [240, 120, 40];
const WHITE: Rgb = [252, 250, 244];
const PALE: Rgb = [232, 224, 205];
const BLUE: Rgb = [44, 96, 168];
const WATER: Rgb = [58, 124, 193];
const GREEN: Rgb = [38, 122, 74];
const TEAL: Rgb = [20, 110, 110];

function put(x: number, y: number, c: Rgb): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const at = (y * W + x) * 3;
  px[at] = c[0]; px[at + 1] = c[1]; px[at + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: Rgb): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, c);
}

function frame(x: number, y: number, w: number, h: number, t: number, c: Rgb): void {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}

function disc(cx: number, cy: number, r: number, c: Rgb): void {
  for (let j = cy - r; j <= cy + r; j++) {
    const dx = Math.floor(Math.sqrt(r * r - (j - cy) * (j - cy)));
    for (let i = cx - dx; i <= cx + dx; i++) put(i, j, c);
  }
}

function ring(cx: number, cy: number, r: number, t: number, c: Rgb): void {
  for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
    const d = Math.sqrt((i - cx) * (i - cx) + (j - cy) * (j - cy));
    if (d <= r && d > r - t) put(i, j, c);
  }
}

// A straight thick line, drawn as a chain of discs along its length.
function line(x0: number, y0: number, x1: number, y1: number, t: number, c: Rgb): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) {
    disc(Math.round(x0 + (x1 - x0) * s / steps), Math.round(y0 + (y1 - y0) * s / steps), Math.floor(t / 2), c);
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: Rgb): void {
  const minx = Math.min(x0, x1, x2), maxx = Math.max(x0, x1, x2);
  const miny = Math.min(y0, y1, y2), maxy = Math.max(y0, y1, y2);
  const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  for (let j = miny; j <= maxy; j++) for (let i = minx; i <= maxx; i++) {
    const a = ((x1 - i) * (y2 - j) - (y1 - j) * (x2 - i)) / area;
    const b = ((x2 - i) * (y0 - j) - (y2 - j) * (x0 - i)) / area;
    const d = 1 - a - b;
    if (a >= 0 && b >= 0 && d >= 0) put(i, j, c);
  }
}

// ------------------------------------------------------------- png writer

const crcTable: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable.push(c >>> 0);
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(kind: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(kind, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4);
  head[8] = 8; head[9] = 2; // 8-bit truecolour
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let j = 0; j < H; j++) {
    raw[j * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, j * W * 3, W * 3).copy(raw, j * (1 + W * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------ font
// A hand-made 5x7 bitmap font. Each glyph is seven rows of five pixels;
// '#' is ink, '.' is empty. Text is drawn uppercase only.

const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '....#', '....#', '....#', '....#', '#...#', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '#####'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  "'": ['..#..', '..#..', '..#..', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#..##', '#..##'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '....#', '....#', '....#', '..#..', '.#...'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '·': ['.....', '.....', '.....', '.##..', '.##..', '.....', '.....'],
  '°': ['.##..', '#..#.', '.##..', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

// Width of a string at a scale: 5 px of glyph plus 1 px of tracking.
function textWidth(s: string, scale: number): number {
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: Rgb): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const glyph = FONT[ch] ?? FONT[' '];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[r][col] === '#') rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function drawCentered(cx: number, y: number, s: string, scale: number, c: Rgb): void {
  drawText(Math.round(cx - textWidth(s, scale) / 2), y, s, scale, c);
}

// Greedy word wrap to a pixel width; returns the lines.
function wrap(s: string, scale: number, maxWidth: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxWidth || cur === '') cur = trial;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// Draws wrapped text; returns the y just below the last line.
function drawWrapped(x: number, y: number, s: string, scale: number, c: Rgb, maxWidth: number, lineGap: number): number {
  let cy = y;
  for (const ln of wrap(s, scale, maxWidth)) {
    drawText(x, cy, ln, scale, c);
    cy += 7 * scale + lineGap;
  }
  return cy;
}

// ------------------------------------------------------------- the scenes

// The lead picture: Kyiv at night under drone and missile strikes.
function kyivScene(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  // a few stars
  const stars: Array<[number, number]> = [[30, 26], [90, 14], [150, 34], [210, 18], [268, 30], [330, 12], [52, 58], [300, 60]];
  for (const [sx, sy] of stars) if (sx < w - 4 && sy < h - 120) rect(x + sx, y + sy, 3, 3, WHITE);
  disc(x + w - 52, y + 34, 16, PALE); // moon
  disc(x + w - 60, y + 28, 14, SKY); // moon shadow bite
  const ground = y + h - 74;
  // skyline: dark blocks with lit windows, drawn from the ground line up
  const blocks: Array<[number, number, number]> = [[6, 120, 46], [58, 88, 40], [104, 140, 52], [162, 96, 36], [204, 128, 48], [258, 84, 38], [300, 110, 34]];
  for (const [bx, bh, bw] of blocks) {
    rect(x + bx, ground - bh, bw, bh, [10, 12, 22]);
    for (let wy = ground - bh + 10; wy < ground - 10; wy += 16) {
      for (let wx = bx + 7; wx < bx + bw - 7; wx += 13) {
        if ((wx * 7 + wy * 13) % 5 !== 0) rect(x + wx, y + (wy - y), 5, 7, GOLD);
      }
    }
  }
  rect(x, ground, w, h - (ground - y), [8, 10, 18]); // street band
  // two explosion bursts over the rooftops
  burst(x + 128, y + 96, 30);
  burst(x + 300, y + 70, 22);
  // smoke columns
  for (let i = 0; i < 5; i++) disc(x + 122 + i * 7, y + 66 - i * 10, 11 - i, [118, 122, 138]);
  for (let i = 0; i < 4; i++) disc(x + 296 + i * 6, y + 44 - i * 9, 8 - i, [118, 122, 138]);
  // a drone silhouette, top left
  const dx = x + 58, dy = y + 44;
  rect(dx - 16, dy - 3, 32, 6, [200, 204, 214]);
  rect(dx - 3, dy - 10, 6, 20, [200, 204, 214]);
  disc(dx - 18, dy - 8, 4, [200, 204, 214]); disc(dx + 18, dy - 8, 4, [200, 204, 214]);
  disc(dx - 18, dy + 8, 4, [200, 204, 214]); disc(dx + 18, dy + 8, 4, [200, 204, 214]);
  disc(dx, dy + 14, 3, RED);
}

function burst(cx: number, cy: number, r: number): void {
  for (let k = 0; k < 8; k++) {
    const a = (Math.PI / 4) * k;
    line(cx, cy, cx + Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r), 5, FIRE);
  }
  disc(cx, cy, Math.floor(r / 2), GOLD);
  disc(cx, cy, Math.floor(r / 4), [255, 220, 130]);
}

// ------------------------------------------------------------ panel icons
// Each icon fills a 56x56 box whose top-left corner is (x, y).

function iconCapitol(x: number, y: number): void {
  rect(x, y, 56, 56, NAVY);
  disc(x + 28, y + 24, 13, WHITE); // dome
  rect(x + 15, y + 24, 26, 5, WHITE); // dome base
  rect(x + 26, y + 6, 4, 8, WHITE); // spire
  for (let i = 0; i < 4; i++) rect(x + 12 + i * 9, y + 33, 4, 12, WHITE); // columns
  rect(x + 8, y + 46, 40, 4, WHITE); // steps
}

function iconVial(x: number, y: number): void {
  rect(x, y, 56, 56, TEAL);
  rect(x + 20, y + 6, 16, 6, WHITE); // cap
  rect(x + 17, y + 12, 22, 36, WHITE); // vial body
  rect(x + 17, y + 30, 22, 18, RED); // liquid
  disc(x + 40, y + 40, 10, WHITE);
  rect(x + 38, y + 34, 4, 12, RED); // cross
  rect(x + 34, y + 38, 12, 4, RED);
}

function iconPeaks(x: number, y: number): void {
  rect(x, y, 56, 56, BLUE);
  tri(x + 2, y + 42, x + 20, y + 10, x + 38, y + 42, WHITE);
  tri(x + 16, y + 42, x + 34, y + 16, x + 54, y + 42, PALE);
  tri(x + 15, y + 17, x + 20, y + 10, x + 25, y + 17, WHITE); // snow cap shade line
  for (let r = 0; r < 3; r++) { // flood water
    for (let i = 0; i < 5; i++) {
      const wx = x + 4 + i * 11 + (r % 2) * 5;
      line(wx, y + 46 + r * 4, wx + 6, y + 46 + r * 4, 2, [170, 210, 250]);
    }
  }
}

function iconThermo(x: number, y: number): void {
  rect(x, y, 56, 56, GOLD);
  rect(x + 24, y + 4, 8, 34, WHITE); // tube
  rect(x + 26, y + 8, 4, 28, RED); // mercury, high
  disc(x + 28, y + 42, 9, RED); // bulb
  ring(x + 28, y + 42, 10, 3, WHITE);
  for (let i = 0; i < 3; i++) rect(x + 36, y + 10 + i * 9, 6, 2, INK); // ticks
  disc(x + 47, y + 10, 5, [255, 240, 190]); // small sun
}

function iconFlags(x: number, y: number): void {
  rect(x, y, 56, 56, [120, 18, 26]);
  rect(x + 10, y + 6, 3, 44, WHITE); // pole one
  rect(x + 34, y + 6, 3, 44, WHITE); // pole two
  rect(x + 13, y + 7, 17, 12, [222, 41, 46]); // china flag
  disc(x + 17, y + 11, 2, GOLD);
  disc(x + 21, y + 9, 1, GOLD); disc(x + 22, y + 12, 1, GOLD); disc(x + 21, y + 15, 1, GOLD);
  rect(x + 37, y + 7, 17, 12, WHITE); // korea flag base
  rect(x + 37, y + 8, 17, 4, [4, 66, 150]);
  rect(x + 37, y + 13, 17, 5, [222, 41, 46]);
  rect(x + 37, y + 7, 17, 1, [222, 41, 46]);
}

function iconChip(x: number, y: number): void {
  rect(x, y, 56, 56, INK);
  for (let i = 0; i < 4; i++) { // pins
    rect(x + 10 + i * 10, y + 4, 4, 8, GOLD);
    rect(x + 10 + i * 10, y + 44, 4, 8, GOLD);
    rect(x + 4, y + 10 + i * 10, 8, 4, GOLD);
    rect(x + 44, y + 10 + i * 10, 8, 4, GOLD);
  }
  rect(x + 16, y + 16, 24, 24, [52, 56, 68]);
  frame(x + 16, y + 16, 24, 24, 2, GOLD);
  disc(x + 28, y + 28, 4, GOLD);
}

// ------------------------------------------------------------ page layout

function panel(x: number, y: number, w: number, h: number,
  icon: (ix: number, iy: number) => void, kicker: string, kickerColor: Rgb,
  headline: string, sub: string): void {
  rect(x, y, w, h, WHITE);
  frame(x, y, w, h, 2, INK);
  icon(x + 14, y + 14);
  drawWrapped(x + 84, y + 22, kicker, 2, kickerColor, w - 98, 5);
  drawWrapped(x + 14, y + 84, headline, 3, INK, w - 28, 7);
  drawWrapped(x + 14, y + h - 44, sub, 2, [70, 70, 78], w - 28, 4);
}

function buildPage(): void {
  rect(0, 0, W, H, PAPER);
  frame(14, 14, W - 28, H - 28, 3, INK);
  frame(22, 22, W - 44, H - 44, 1, INK);

  // masthead
  drawCentered(W / 2, 40, 'THE WORLD IN ONE DAY', 8, INK);
  rect(44, 104, W - 88, 3, INK);
  drawCentered(W / 2, 114, 'ALL THE NEWS OF ONE DAY · ON ONE PAGE', 2, [90, 88, 80]);

  // date bar: names the day, big and unmissable
  rect(44, 140, W - 88, 48, NAVY);
  drawCentered(W / 2, 150, 'THURSDAY · DECEMBER 3 · 2026', 5, WHITE);

  // lead story
  const lx = 44, ly = 204, lw = W - 88, lh = 252;
  frame(lx, ly, lw, lh, 2, INK);
  rect(lx + 2, ly + 2, lw - 4, lh - 4, WHITE);
  kyivScene(lx + 16, ly + 16, 340, lh - 32);
  frame(lx + 16, ly + 16, 340, lh - 32, 2, INK);
  const tx = lx + 372;
  drawText(tx, ly + 22, 'KYIV · WAR IN EUROPE', 3, RED);
  drawWrapped(tx, ly + 58, 'RUSSIA POUNDS UKRAINE: 25 DEAD, GERMAN EMBASSY HIT', 5, INK, lw - 396, 10);
  drawWrapped(tx, ly + 198, 'DRONE AND MISSILE STRIKES ACROSS THE COUNTRY. RUBIO WARNS NATO THE WAR RISKS SPREADING.', 2, [70, 70, 78], lw - 396, 5);

  // six panels, two rows of three
  const pw = 301, ph = 208, gap = 17;
  const x0 = 44, y1 = 472, y2 = 472 + ph + gap;
  panel(x0, y1, pw, ph, iconCapitol, 'WASHINGTON · POLITICS', NAVY,
    'CONGRESS VOTES TO UNLOCK THE EPSTEIN FILES', "BILL HEADS TO THE PRESIDENT'S DESK");
  panel(x0 + pw + gap, y1, pw, ph, iconVial, 'CONGO · HEALTH', TEAL,
    'EBOLA VACCINE TRIAL BEGINS IN CONGO', 'THE STRAIN HAS KILLED OVER 6,000 PEOPLE');
  panel(x0 + 2 * (pw + gap), y1, pw, ph, iconPeaks, 'KATHMANDU · DISASTER', BLUE,
    'FLOOD TOLL NEARLY DOUBLES TO 5,366 DEAD', 'THE MISSING OF AUGUST ARE DECLARED DEAD');
  panel(x0, y2, pw, ph, iconThermo, 'CLIMATE · SCIENCE', [150, 96, 10],
    'WORLD WARMS PAST 2° MARK IN NOVEMBER', 'A FIRST IN RECORDED HISTORY');
  panel(x0 + pw + gap, y2, pw, ph, iconFlags, 'BEIJING · DIPLOMACY', RED,
    'KIM MEETS XI, VOWS CLOSER TIES IN BEIJING', "A STATE VISIT BY NORTH KOREA'S LEADER");
  panel(x0 + 2 * (pw + gap), y2, pw, ph, iconChip, 'TECH · BUSINESS', [52, 56, 68],
    'NVIDIA CHIEF GRILLED OVER CHINA CHIPS', 'HUANG FACES CONGRESS ON AI CHIP SALES');

  // also today strip
  const fy = y2 + ph + 16;
  rect(44, fy, W - 88, 2, INK);
  drawText(44, fy + 10, 'ALSO TODAY', 2, RED);
  drawWrapped(44, fy + 32, 'RIYADH: MISSILE DEBRIS INJURES 4 · RECORD STORM FLOODS SOUTHERN CALIFORNIA · BOAT OFF MAURITANIA: 100 FEARED DEAD · SEOUL JAILS EX-FIRST LADY', 2, INK, W - 88, 4);
}

// ------------------------------------------------------------------- main

buildPage();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePng();
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`entry.png written: ${png.length} bytes, ${W}x${H}`);
