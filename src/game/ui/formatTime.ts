/** Formats seconds as mm:ss. */
export function formatTime(seconds: number): string {
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  return `${pad(minutes)}:${pad(wholeSeconds % 60)}`;
}

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}
