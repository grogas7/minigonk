/** Converts a color such as 0xff9933 to '#ff9933'. */
export function toCssColor(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
