import { createElement } from './createElement';

/**
 * Draws a picture and returns it as a data URL. `colorAt` returns the CSS color of a pixel, or
 * undefined if it is transparent.
 */
export function drawPixels(
  width: number,
  height: number,
  colorAt: (x: number, y: number) => string | undefined,
): string {
  const canvas = createElement('canvas', '');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    return '';
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = colorAt(x, y);
      if (color) {
        context.fillStyle = color;
        context.fillRect(x, y, 1, 1);
      }
    }
  }
  return canvas.toDataURL();
}
