// Builds the pixel fonts in `public/fonts/` from the drawings in `glyphs.txt`: `npm run font`.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const FAMILY = 'Bonk Pixel';
const COPYRIGHT = 'Made for Megabonk Clone, without any third-party material.';

/** A font size of 16 pixels shows every pixel of the drawings as one pixel. */
const EM = 16;
const ASCENT = 12;
const DESCENT = 4;
const CAP_HEIGHT = 9;
const X_HEIGHT = 6;
/** Font units per pixel. Small enough that every step of an outline fits into a byte. */
const UNIT = 16;
/** Between the letters. */
const GAP = 1;
const SPACE_WIDTH = 4;
/** Between a letter and the mark above it. */
const MARK_GAP = 1;

/**
 * A glyph is a list of its rows from top to bottom. `below` counts those under the baseline.
 * @typedef {{ rows: string[], below: number }} Glyph
 */

const source = await readFile(new URL('glyphs.txt', import.meta.url), 'utf8');
const { regular, bold } = parse(source);
const folder = new URL('../public/fonts/', import.meta.url);
await mkdir(folder, { recursive: true });
await writeFile(new URL('bonk-regular.ttf', folder), createFont(regular, false));
await writeFile(new URL('bonk-bold.ttf', folder), createFont(bold, true));
console.log(`${regular.size} characters in two weights`);

/** @returns {{ regular: Map<string, Glyph>, bold: Map<string, Glyph> }} */
function parse(text) {
  const drawings = { '=': new Map(), '=bold': new Map(), '=mark': new Map(), '=boldmark': new Map() };
  const combinations = [];
  for (const block of text.split(/\r?\n\s*\r?\n/)) {
    const lines = block.split(/\r?\n/).filter((line) => line.trim() !== '');
    const [command, ...names] = lines[0]?.trim().split(/\s+/) ?? [];
    if (command === '+') {
      combinations.push(...lines.map((line) => line.trim().split(/\s+/).slice(1)));
    } else if (command in drawings) {
      const glyphs = readGlyphs(names, lines.slice(1));
      names.forEach((name, i) => drawings[command].set(name, glyphs[i]));
    }
  }
  const regular = drawings['='];
  regular.set(' ', { rows: ['.'.repeat(SPACE_WIDTH - GAP)], below: 0 });
  const bold = embolden(regular, drawings['=bold']);
  const boldMarks = embolden(drawings['=mark'], drawings['=boldmark']);
  for (const [name, base, mark] of combinations) {
    regular.set(name, addMark(expect(regular, base), expect(drawings['=mark'], mark)));
    bold.set(name, addMark(expect(bold, base), expect(boldMarks, mark)));
  }
  return { regular, bold };
}

/** Repeats every pixel once more to its right, except for those that have a bold drawing. */
function embolden(glyphs, drawings) {
  return new Map(
    [...glyphs].map(([name, glyph]) => [
      name,
      drawings.get(name) ?? {
        ...glyph,
        rows: glyph.rows.map((row) => `${row}.`.replace(/#+\./g, (run) => '#'.repeat(run.length))),
      },
    ]),
  );
}

/** @returns {Glyph[]} */
function readGlyphs(names, lines) {
  const baseline = lines.findIndex((line) => line.trim() === '---');
  const rows = lines.filter((_, i) => i !== baseline).map((line) => line.trim().split(/\s+/));
  return names.map((name, column) => {
    const cells = rows.map((cellsOfRow) => cellsOfRow[column] ?? '');
    if (cells.some((cell) => cell.length !== cells[0].length || /[^.#]/.test(cell))) {
      throw new Error(`The rows of "${name}" do not match`);
    }
    return { rows: cells, below: baseline === -1 ? 0 : rows.length - baseline };
  });
}

/** Above the letter, or below it if the mark is drawn there. @returns {Glyph} */
function addMark(base, mark) {
  const isAbove = mark.below === 0;
  const height = topOf(base) + (isAbove ? MARK_GAP + mark.rows.length : 0);
  const below = Math.max(base.below, mark.below);
  const width = Math.max(base.rows[0].length, mark.rows[0].length);
  const grid = Array.from({ length: height + below }, () => Array(width).fill('.'));
  const draw = ({ rows }, top) => {
    const left = Math.floor((width - rows[0].length) / 2);
    rows.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        if (pixel === '#') {
          grid[top + y][left + x] = '#';
        }
      }),
    );
  };
  draw({ rows: base.rows.slice(-topOf(base) - base.below) }, height - topOf(base));
  draw(mark, isAbove ? 0 : height);
  return { rows: grid.map((row) => row.join('')), below };
}

/** Rows above the baseline up to the highest pixel. */
function topOf({ rows, below }) {
  return rows.length - below - rows.findIndex((row) => row.includes('#'));
}

function expect(map, name) {
  const value = map.get(name);
  if (!value) {
    throw new Error(`"${name}" is not drawn`);
  }
  return value;
}

/**
 * Follows the edges of the pixels around the filled areas, with the inside on the right. Areas
 * instead of single squares, or thin gaps would show between them at uneven sizes.
 * @returns {[x: number, y: number][][]}
 */
function trace({ rows, below }) {
  const height = rows.length - below;
  const isFilled = (x, y) => rows[height - 1 - y]?.[x] === '#';
  /** @type {Map<string, [number, number][]>} */
  const edges = new Map();
  const addEdge = (from, to) => {
    const key = from.join();
    edges.set(key, [...(edges.get(key) ?? []), to]);
  };
  for (let y = -below; y < height; y++) {
    for (let x = 0; x < rows[0].length; x++) {
      if (!isFilled(x, y)) {
        continue;
      }
      if (!isFilled(x - 1, y)) addEdge([x, y], [x, y + 1]);
      if (!isFilled(x, y + 1)) addEdge([x, y + 1], [x + 1, y + 1]);
      if (!isFilled(x + 1, y)) addEdge([x + 1, y + 1], [x + 1, y]);
      if (!isFilled(x, y - 1)) addEdge([x + 1, y], [x, y]);
    }
  }

  const contours = [];
  while (edges.size > 0) {
    const [start] = edges.keys();
    const contour = [];
    let point = start.split(',').map(Number);
    do {
      const key = point.join();
      const [next, ...others] = edges.get(key);
      if (others.length > 0) {
        edges.set(key, others);
      } else {
        edges.delete(key);
      }
      contour.push(point);
      point = next;
    } while (point.join() !== start);
    contours.push(withoutStraightPoints(contour));
  }
  return contours;
}

function withoutStraightPoints(contour) {
  return contour.filter(([x, y], i) => {
    const [previousX, previousY] = contour.at(i - 1);
    const [nextX, nextY] = contour[(i + 1) % contour.length];
    return !((previousX === x && x === nextX) || (previousY === y && y === nextY));
  });
}

/** @param {Map<string, Glyph>} glyphs */
function createFont(glyphs, isBold) {
  const missing = { rows: Array(CAP_HEIGHT).fill('#####'), below: 0 };
  const characters = [...glyphs.keys()].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
  const drawn = [missing, ...characters.map((character) => glyphs.get(character))].map((glyph) => ({
    contours: trace(glyph),
    advance: (glyph.rows[0].length + GAP) * UNIT,
  }));
  const points = drawn.flatMap(({ contours }) => contours.flat());
  const bounds = boundsOf(points);
  const outlines = drawn.map(({ contours }) => encodeOutline(contours));

  const offsets = [0];
  for (const outline of outlines) {
    offsets.push(offsets.at(-1) + outline.length);
  }
  const codes = characters.map((character) => character.codePointAt(0));
  const advanceMax = Math.max(...drawn.map(({ advance }) => advance));
  const weight = isBold ? 'Bold' : 'Regular';

  return assemble({
    'OS/2': concat(
      u16(4),
      i16(Math.round(drawn.reduce((sum, { advance }) => sum + advance, 0) / drawn.length)),
      u16(isBold ? 700 : 400, 5, 0),
      // Sub- and superscripts, and the line through a struck out text.
      i16(8 * UNIT, 8 * UNIT, 0, 2 * UNIT, 8 * UNIT, 8 * UNIT, 0, 5 * UNIT, UNIT, 4 * UNIT, 0),
      new Uint8Array(10),
      // Latin, Latin-1, Latin Extended-A, punctuation and arrows.
      u32(0b111, 0b100001, 0, 0),
      text('BONK'),
      u16(isBold ? 0xa0 : 0xc0, codes[0], codes.at(-1)),
      i16(ASCENT * UNIT, -DESCENT * UNIT, 0),
      u16(ASCENT * UNIT, DESCENT * UNIT),
      // Western and Turkish.
      u32(0b10001, 0),
      i16(X_HEIGHT * UNIT, CAP_HEIGHT * UNIT),
      u16(0, 32, 1),
    ),
    cmap: encodeCharacterMap(codes),
    glyf: concat(...outlines),
    head: concat(
      u32(0x00010000, 0x00010000, 0, 0x5f0f3cf5),
      u16(0b1011, EM * UNIT),
      // Created and modified: fixed, so that the same drawings make the same file.
      new Uint8Array(16),
      i16(...bounds),
      u16(isBold ? 1 : 0, EM),
      i16(2, 1, 0),
    ),
    hhea: concat(
      u32(0x00010000),
      i16(ASCENT * UNIT, -DESCENT * UNIT, 0),
      u16(advanceMax),
      i16(0, 0, bounds[2], 1, 0, 0, 0, 0, 0, 0, 0),
      u16(drawn.length),
    ),
    hmtx: concat(
      ...drawn.map(({ contours, advance }) =>
        concat(u16(advance), i16(boundsOf(contours.flat())[0])),
      ),
    ),
    loca: u32(...offsets),
    maxp: concat(
      u32(0x00010000),
      u16(
        drawn.length,
        Math.max(...drawn.map(({ contours }) => contours.flat().length)),
        Math.max(...drawn.map(({ contours }) => contours.length)),
        // No composite glyphs and no instructions.
        0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0,
      ),
    ),
    name: encodeNames({
      0: COPYRIGHT,
      1: FAMILY,
      2: weight,
      3: `${FAMILY} ${weight}`,
      4: `${FAMILY} ${weight}`,
      5: 'Version 1.0',
      6: `${FAMILY.replaceAll(' ', '')}-${weight}`,
    }),
    post: concat(u32(0x00030000, 0), i16(-2 * UNIT, UNIT), u32(0, 0, 0, 0, 0)),
  });
}

/** In font units: the smallest x and y, and the largest ones. */
function boundsOf(points) {
  if (points.length === 0) {
    return [0, 0, 0, 0];
  }
  const xs = points.map(([x]) => x * UNIT);
  const ys = points.map(([, y]) => y * UNIT);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** One entry of the `glyf` table. */
function encodeOutline(contours) {
  if (contours.length === 0) {
    return new Uint8Array(0);
  }
  const flags = [];
  const steps = { x: [], y: [] };
  let previous = [0, 0];
  for (const point of contours.flat()) {
    let flag = 1; // On the curve.
    ['x', 'y'].forEach((axis, i) => {
      const step = (point[i] - previous[i]) * UNIT;
      if (step === 0) {
        flag |= 0x10 << i;
      } else {
        flag |= (0x02 << i) | (step > 0 ? 0x10 << i : 0);
        steps[axis].push(Math.abs(step));
      }
    });
    flags.push(flag);
    previous = point;
  }
  let end = -1;
  const outline = concat(
    i16(contours.length, ...boundsOf(contours.flat())),
    u16(...contours.map((contour) => (end += contour.length)), 0),
    Uint8Array.from([...flags, ...steps.x, ...steps.y]),
  );
  return pad(outline);
}

/** A `cmap` table of format 4, with one segment per run of characters. */
function encodeCharacterMap(codes) {
  const segments = [];
  codes.forEach((code, i) => {
    const last = segments.at(-1);
    if (last && last.end === code - 1) {
      last.end = code;
    } else {
      // The first glyph is the one for missing characters.
      segments.push({ start: code, end: code, delta: i + 1 - code });
    }
  });
  segments.push({ start: 0xffff, end: 0xffff, delta: 1 });
  const count = segments.length;
  const power = 2 ** Math.floor(Math.log2(count));
  const body = concat(
    u16(count * 2, power * 2, Math.log2(power), (count - power) * 2),
    u16(...segments.map(({ end }) => end), 0),
    u16(...segments.map(({ start }) => start)),
    i16(...segments.map(({ delta }) => delta)),
    u16(...segments.map(() => 0)),
  );
  return concat(
    u16(0, 2, 0, 3),
    u32(20),
    u16(3, 1),
    u32(20),
    u16(4, body.length + 6, 0),
    body,
  );
}

function encodeNames(names) {
  const entries = Object.entries(names).map(([id, value]) => ({
    id: Number(id),
    // UTF-16, with the high byte first.
    bytes: concat(...[...value].map((character) => u16(character.charCodeAt(0)))),
  }));
  let offset = 0;
  const records = entries.map(({ id, bytes }) => {
    const record = u16(3, 1, 0x409, id, bytes.length, offset);
    offset += bytes.length;
    return record;
  });
  return concat(
    u16(0, entries.length, 6 + entries.length * 12),
    ...records,
    ...entries.map(({ bytes }) => bytes),
  );
}

/** Puts the tables into one file, with their directory and checksums. */
function assemble(tables) {
  const names = Object.keys(tables).sort();
  const power = 2 ** Math.floor(Math.log2(names.length));
  let offset = 12 + names.length * 16;
  const records = names.map((name) => {
    const table = tables[name];
    const record = concat(text(name.padEnd(4)), u32(checksum(table), offset, table.length));
    offset += pad(table).length;
    return record;
  });
  const file = concat(
    u32(0x00010000),
    u16(names.length, power * 16, Math.log2(power), (names.length - power) * 16),
    ...records,
    ...names.map((name) => pad(tables[name])),
  );
  const headOffset = 12 + names.length * 16 + names
    .slice(0, names.indexOf('head'))
    .reduce((sum, name) => sum + pad(tables[name]).length, 0);
  file.set(u32((0xb1b0afba - checksum(file)) >>> 0), headOffset + 8);
  return file;
}

function checksum(bytes) {
  const padded = pad(bytes);
  const view = new DataView(padded.buffer, padded.byteOffset, padded.length);
  let sum = 0;
  for (let i = 0; i < padded.length; i += 4) {
    sum = (sum + view.getUint32(i)) >>> 0;
  }
  return sum;
}

/** Up to a multiple of 4 bytes. */
function pad(bytes) {
  return concat(bytes, new Uint8Array((4 - (bytes.length % 4)) % 4));
}

function concat(...parts) {
  return Uint8Array.from(Buffer.concat(parts));
}

function text(value) {
  return Uint8Array.from(Buffer.from(value, 'latin1'));
}

function u16(...values) {
  return encode(values, 2, 'setUint16');
}

function i16(...values) {
  return encode(values, 2, 'setInt16');
}

function u32(...values) {
  return encode(values, 4, 'setUint32');
}

/** With the high byte first, as everywhere in a font. */
function encode(values, size, method) {
  const view = new DataView(new ArrayBuffer(values.length * size));
  values.forEach((value, i) => view[method](i * size, value));
  return new Uint8Array(view.buffer);
}
