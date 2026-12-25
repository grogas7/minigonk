// Only what has to be waited for. Everything else is in the style sheets.
const PICK_DURATION = 340; // Milliseconds.
export const FADE_OUT: KeyframeAnimationOptions = {
  duration: 180, // Milliseconds.
  easing: 'ease-out',
  fill: 'forwards',
};

/** Lets a chosen card pop and flash while its siblings step back, before `onDone`. */
export function playPick(card: HTMLElement, onDone: () => void): void {
  for (const sibling of card.parentElement?.children ?? []) {
    if (sibling !== card) {
      sibling.animate([{}, { opacity: 0, transform: 'scale(0.88)' }], {
        duration: PICK_DURATION / 2,
        easing: 'ease-out',
        fill: 'forwards',
      });
    }
  }
  card.animate(
    [
      {},
      { transform: 'scale(0.94)', offset: 0.18 },
      { transform: 'scale(1.1)', offset: 0.55 },
      { transform: 'scale(1.04)' },
    ],
    { duration: PICK_DURATION, easing: 'ease-out', fill: 'forwards' },
  ).onfinish = onDone;
  playFlash(card);
}

/** Lights up a card for a moment. */
export function playFlash(card: HTMLElement): void {
  const flash = document.createElement('span');
  flash.className = 'card__flash';
  card.append(flash);
  flash.animate([{ opacity: 0 }, { opacity: 0.75, offset: 0.25 }, { opacity: 0 }], {
    duration: PICK_DURATION,
    easing: 'ease-out',
  }).onfinish = () => flash.remove();
}

/** Without `onDone` if the animation is canceled. The element takes no input meanwhile. */
export function fadeOut(element: HTMLElement, onDone: () => void): Animation {
  element.inert = true;
  const animation = element.animate([{}, { opacity: 0 }], FADE_OUT);
  animation.onfinish = onDone;
  return animation;
}
