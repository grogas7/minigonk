/** `share` is from 0 to 1. Moves the fill instead of resizing it, which would cost a layout. */
export function fillBar(fill: HTMLElement, share: number): void {
  fill.style.transform = `translateX(${(share - 1) * 100}%)`;
}
