// Only what has to be waited for. Everything else is in the style sheets. All of it moves in
// steps, like the rest of the interface.
const PICK_DURATION = 360; // Milliseconds.
const LEAVE_DURATION = 140; // Milliseconds.
const BANISH_DURATION = 420; // Milliseconds.
export const FADE_OUT: KeyframeAnimationOptions = {
  duration: 150, // Milliseconds.
  easing: 'steps(4)',
  fill: 'forwards',
};

/** Lets a chosen card blink while its siblings step back, before `onDone`. */
export function playPick(card: HTMLElement, onDone: () => void): void {
  for (const sibling of card.parentElement?.children ?? []) {
    if (sibling !== card && sibling.classList.contains('card')) {
      sibling.animate([{}, { opacity: 0, transform: 'scale(0.94)' }], {
        duration: PICK_DURATION / 3,
        easing: 'steps(4)',
        fill: 'forwards',
      });
    }
  }
  card.animate([{}, { transform: 'scale(1.06)', offset: 0.2 }, { transform: 'scale(1.03)' }], {
    duration: PICK_DURATION,
    easing: 'steps(8)',
    fill: 'forwards',
  }).onfinish = onDone;
  playFlash(card);
}

/** Lights up a card twice, like the choice in an old game. */
export function playFlash(card: HTMLElement): void {
  flash(card, 'card__flash');
}

/** Shakes a card and lets it collapse, before `onDone`. */
export function playBanish(card: HTMLElement, onDone: () => void): void {
  card.animate(
    [
      {},
      { transform: 'translateX(-2%)', offset: 0.12 },
      { transform: 'translateX(2%)', offset: 0.24 },
      { transform: 'translateX(-2%)', offset: 0.36 },
      { transform: 'translateX(2%)', offset: 0.48 },
      { transform: 'none', opacity: 1, offset: 0.6 },
      { transform: 'scaleY(0)', opacity: 0 },
    ],
    { duration: BANISH_DURATION, easing: 'steps(18)', fill: 'forwards' },
  ).onfinish = onDone;
  flash(card, 'card__flash card__flash--red');
}

/** Pushes all cards out to the side, before `onDone`. */
export function playLeave(cards: HTMLElement, onDone: () => void): void {
  const animations = [...cards.children].map((card) =>
    card.animate([{}, { opacity: 0, transform: 'translateX(6%)' }], {
      duration: LEAVE_DURATION,
      easing: 'steps(4)',
      fill: 'forwards',
    }),
  );
  const last = animations.at(-1);
  if (last) {
    last.onfinish = onDone;
  } else {
    onDone();
  }
}

/** Without `onDone` if the animation is canceled. The element takes no input meanwhile. */
export function fadeOut(element: HTMLElement, onDone: () => void): Animation {
  element.inert = true;
  const animation = element.animate([{}, { opacity: 0 }], FADE_OUT);
  animation.onfinish = onDone;
  return animation;
}

function flash(card: HTMLElement, className: string): void {
  const light = document.createElement('span');
  light.className = className;
  card.append(light);
  light.animate(
    [
      { opacity: 0.85, easing: 'step-end' },
      { opacity: 0, offset: 0.25, easing: 'step-end' },
      { opacity: 0.6, offset: 0.5, easing: 'step-end' },
      { opacity: 0, offset: 0.75 },
      { opacity: 0 },
    ],
    { duration: PICK_DURATION },
  ).onfinish = () => light.remove();
}
