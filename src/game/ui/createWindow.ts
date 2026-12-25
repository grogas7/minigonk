import { createElement } from './createElement';

export type WindowParts = {
  readonly title: string;
  /** Opposite the title. */
  readonly aside?: Node;
  readonly body: readonly Node[];
  /** Usually buttons. */
  readonly footer?: readonly Node[];
};

/** The panel that every screen is made of, see `theme.css`. */
export function createWindow(
  className: string,
  { title, aside, body, footer }: WindowParts,
): HTMLDivElement {
  const header = createElement(
    'header',
    'window__header',
    createElement('h1', 'window__title', title),
  );
  if (aside) {
    header.append(aside);
  }
  const element = createElement(
    'div',
    `window ${className}`,
    header,
    createElement('div', 'window__body', ...body),
  );
  if (footer) {
    element.append(createElement('footer', 'window__footer', ...footer));
  }
  return element;
}
