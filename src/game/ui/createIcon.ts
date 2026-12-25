import { EMBLEM_OFFSET, ICON_COLORS, ICON_OUTLINE_COLOR, ICONS } from '../data/icons';
import type { IconDefinition, IconId } from '../data/icons';
import { createElement } from './createElement';
import { drawPixels } from './drawPixels';
import { toCssColor } from './toCssColor';

type Picture = { readonly url: string; readonly columns: number; readonly rows: number };

/** Every icon is drawn once, when it is first needed. */
const pictures = new Map<IconId, Picture>();

/**
 * Decorative: whatever it means has to be written next to it. `theme.css` makes its pixels as
 * large as those of the letters, or `--zoom` times that.
 */
export function createIcon(id: IconId): HTMLImageElement {
  let picture = pictures.get(id);
  if (!picture) {
    picture = draw(ICONS[id]);
    pictures.set(id, picture);
  }
  const image = createElement('img', 'icon');
  image.alt = '';
  image.draggable = false;
  // Or its place would stay empty for a moment.
  image.decoding = 'sync';
  image.src = picture.url;
  image.style.setProperty('--columns', `${picture.columns}`);
  image.style.setProperty('--rows', `${picture.rows}`);
  return image;
}

/** In a square with a frame, in which all icons have the same size. */
export function createIconBox(id: IconId): HTMLSpanElement {
  return createElement('span', 'icon-box', createIcon(id));
}

/** The outline takes one more pixel on every side. */
function draw({ rows, emblem = [], colors = {} }: IconDefinition): Picture {
  const colorAt = (x: number, y: number): number | undefined => {
    const inEmblem = emblem[y - EMBLEM_OFFSET.y]?.[x - EMBLEM_OFFSET.x] ?? '.';
    const character = inEmblem === '.' ? (rows[y]?.[x] ?? '.') : inEmblem;
    return colors[character] ?? ICON_COLORS[character];
  };
  const isBesideColor = (x: number, y: number): boolean =>
    [colorAt(x - 1, y), colorAt(x + 1, y), colorAt(x, y - 1), colorAt(x, y + 1)].some(
      (color) => color !== undefined,
    );
  const width = (rows[0]?.length ?? 0) + 2;
  const height = rows.length + 2;
  const url = drawPixels(width, height, (column, row) => {
    const x = column - 1;
    const y = row - 1;
    const color = colorAt(x, y) ?? (isBesideColor(x, y) ? ICON_OUTLINE_COLOR : undefined);
    return color === undefined ? undefined : toCssColor(color);
  });
  return { url, columns: width, rows: height };
}
