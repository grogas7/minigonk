import { drawPixels } from './drawPixels';

/** From top to bottom, with one character per pixel; "." is transparent. */
type Drawing = readonly string[];
/** CSS colors, by the characters that stand for them. */
type Colors = Readonly<Record<string, string>>;

const INK = '#0b0d0c';

// Pictures for `border-image`: the corners keep their size, and the single row and column in the
// middle are stretched. The light comes from above and from the left.

const FRAME_COLORS: Colors = {
  k: INK,
  w: '#f7f3e1',
  e: '#d3cdb7',
  E: '#9b9581',
  d: '#5c584c',
  s: '#75685f',
};

/** Two lines with a stud in every corner. The corners are 9 pixels wide, and the lines 5. */
const FRAME: Drawing = [
  '.kkkkkkkkkkkkkkkkk.',
  'kwwwwwwekwkwwwwwwek',
  'kwEEEEEdkkkwEEEEEdk',
  'kwEkekEdkskwEkekEdk',
  'kwEeweEdkkkwEeweEdk',
  'kwEkekEdk.kwEkekEdk',
  'kwEEEEEdk.kwEEEEEdk',
  'keddddddk.keddddddk',
  'kkkkkkkk...kkkkkkkk',
  'kekdk.........kdkEk',
  'kkkkkkkk...kkkkkkkk',
  'kwwwwwwek.kwwwwwwek',
  'kwEEEEEdk.kwEEEEEdk',
  'kwEkekEdk.kwEkekEdk',
  'kwEeweEdkkkwEeweEdk',
  'kwEkekEdkskwEkekEdk',
  'kwEEEEEdkkkwEEEEEdk',
  'keddddddkEkeddddddk',
  '.kkkkkkkkkkkkkkkkk.',
];

const [LINES = ''] = FRAME.slice(9);
/** Hangs below another frame, whose lower side is its upper one. */
const LOWER_FRAME: Drawing = [...Array.from({ length: 9 }, () => LINES), ...FRAME.slice(9)];

/** Corners of 7 pixels, and lines of 4. */
const SMALL_FRAME: Drawing = [
  '.kkkkkkkkkkkkk.',
  'kwwwwekwkwwwwek',
  'kwEEEdkskwEEEdk',
  'kwEwEdkkkwEwEdk',
  'kwEEEdk.kwEEEdk',
  'keddddk.keddddk',
  'kkkkkk...kkkkkk',
  'kesk.......ksEk',
  'kkkkkk...kkkkkk',
  'kwwwwek.kwwwwek',
  'kwEEEdk.kwEEEdk',
  'kwEwEdkkkwEwEdk',
  'kwEEEdkskwEEEdk',
  'keddddkEkeddddk',
  '.kkkkkkkkkkkkk.',
];

/** Around whatever would be chosen. The corners are 8 pixels wide, with nothing in between. */
const BRACKETS: Drawing = [
  'kkkkkkkk.kkkkkkkk',
  'kwwwwwwk.kwwwwwwk',
  'kwwwwwwk.kwwwwwwk',
  'kwwkkkkk.kkkkkwwk',
  'kwwk.........kwwk',
  'kwwk.........kwwk',
  'kwwk.........kwwk',
  'kkkk.........kkkk',
  '.................',
  'kkkk.........kkkk',
  'kwwk.........kwwk',
  'kwwk.........kwwk',
  'kwwk.........kwwk',
  'kwwkkkkk.kkkkkwwk',
  'kwwwwwwk.kwwwwwwk',
  'kwwwwwwk.kwwwwwwk',
  'kkkkkkkk.kkkkkkkk',
];

/** Corners of 4 pixels, but 6 at the lower side, where the button has its height. */
const BUTTON: Drawing = [
  '..kkkkk..',
  '.khhhhhk.',
  'khcccccxk',
  'khcccccxk',
  'khcccccxk',
  'khcccccxk',
  'kxxxxxxxk',
  'kDDDDDDDk',
  'kDDDDDDDk',
  '.kDDDDDk.',
  '..kkkkk..',
];

/** `theme.css` moves it down by the two rows that are missing here. */
const PRESSED_BUTTON: Drawing = [
  '..kkkkk..',
  '.kxxxxxk.',
  'kxccccchk',
  'kxccccchk',
  'kxccccchk',
  'kxccccchk',
  'kchhhhhhk',
  '.kDDDDDk.',
  '..kkkkk..',
  '.........',
  '.........',
];

/** The light, the face, its shade and the side below it. */
const BUTTON_COLORS = {
  gray: { h: '#aab8b1', c: '#5f6d67', x: '#4a5651', D: '#2b3330' },
  red: { h: '#ff9c86', c: '#d5402f', x: '#a82b26', D: '#6b1719' },
  green: { h: '#86ee9c', c: '#33a350', x: '#26803d', D: '#144d26' },
  blue: { h: '#93d2ff', c: '#397dd7', x: '#2a5eab', D: '#17386d' },
  gold: { h: '#fff1a8', c: '#e8ae2e', x: '#bd831f', D: '#71470f' },
} as const;

/** The wall behind the menus. It repeats in both directions. */
const WALL: Drawing = [
  'hhhhhhhhhhhhhhhm',
  'hbbbbbbbbbbbbbdm',
  'hbbbbbbbbbbbbbdm',
  'hbbbbbbbbbbbhbdm',
  'hbbbbbbbbbbbbbdm',
  'hbbdbbbbbbbbbbdm',
  'hddddddddddddddm',
  'mmmmmmmmmmmmmmmm',
  'hhhhhhhmhhhhhhhh',
  'bbbbbbdmhbbbbbbb',
  'bbbbbbdmhbbbbbbb',
  'bbbbbbdmhbbdbbbb',
  'bbhbbbdmhbbbbbbb',
  'bbbbbbdmhbbbbbbb',
  'dddddddmhddddddd',
  'mmmmmmmmmmmmmmmm',
];
const WALL_COLORS: Colors = { m: '#0c100f', d: '#121816', b: '#171e1b', h: '#1e2723' };

/** The light behind the icons. */
const GLOW_SIZE = 18; // Pixels.
/** From the middle outward: up to which share of the way to the edge, and how bright. */
const GLOW_RINGS: readonly (readonly [end: number, opacity: number])[] = [
  [0.3, 0.42],
  [0.6, 0.28],
  [0.9, 0.16],
  [Infinity, 0.06],
];

/**
 * Draws the frames that `theme.css` uses, and hands them over as variables. Not as files, so that
 * they can be changed like the rest of the code.
 */
export function installFrames(): void {
  setPicture('frame', drawRows(FRAME, FRAME_COLORS));
  setPicture('frame-lower', drawRows(LOWER_FRAME, FRAME_COLORS));
  setPicture('frame-small', drawRows(SMALL_FRAME, FRAME_COLORS));
  setPicture('brackets', drawRows(BRACKETS, FRAME_COLORS));
  setPicture('wall', drawRows(WALL, WALL_COLORS));
  setPicture('glow', drawPixels(GLOW_SIZE, GLOW_SIZE, glowAt));
  for (const [name, colors] of Object.entries(BUTTON_COLORS)) {
    setPicture(`button-${name}`, drawRows(BUTTON, { ...colors, k: INK }));
    setPicture(`button-${name}-pressed`, drawRows(PRESSED_BUTTON, { ...colors, k: INK }));
  }
}

function setPicture(name: string, url: string): void {
  document.documentElement.style.setProperty(`--${name}`, `url(${url})`);
}

function drawRows(rows: Drawing, colors: Colors): string {
  return drawPixels(rows[0]?.length ?? 0, rows.length, (x, y) => colors[rows[y]?.[x] ?? '.']);
}

function glowAt(x: number, y: number): string {
  const middle = (GLOW_SIZE - 1) / 2;
  const distance = Math.hypot(x - middle, y - middle) / middle;
  const [, opacity = 0] = GLOW_RINGS.find(([end]) => distance < end) ?? [];
  return `rgb(255 255 255 / ${opacity})`;
}
