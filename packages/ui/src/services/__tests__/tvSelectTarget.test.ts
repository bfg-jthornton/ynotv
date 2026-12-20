import { describe, expect, it } from 'vitest';
import { resolveSelectTarget } from '../tvSelectTarget';

type FakeEl = HTMLElement & { selectors: string[] };

/** An element whose querySelector returns `inner` for any selector, and records what it was asked. */
function el(tagName: string, classes: string[], inner: HTMLElement | null = null): FakeEl {
  const selectors: string[] = [];
  return {
    tagName,
    selectors,
    classList: { contains: (c: string) => classes.includes(c) },
    querySelector: (sel: string) => {
      selectors.push(sel);
      return inner;
    },
  } as unknown as FakeEl;
}

describe('resolveSelectTarget', () => {
  it('opens a movie or series card, not its hidden favourite button', () => {
    const favButton = el('BUTTON', ['media-card__fav-btn']);
    const card = el('DIV', ['media-card', 'tv-card'], favButton);
    expect(resolveSelectTarget(card)).toBe(card);
  });

  it('resolves a sidebar wrapper to its inner button', () => {
    const button = el('BUTTON', ['category-item']);
    const wrapper = el('DIV', ['sortable-sidebar-item'], button);
    expect(resolveSelectTarget(wrapper)).toBe(button);
  });

  it('never looks for a favourite button inside a wrapper', () => {
    const wrapper = el('DIV', ['some-row'], el('BUTTON', []));
    resolveSelectTarget(wrapper);
    const lookup = wrapper.selectors[wrapper.selectors.length - 1];
    expect(lookup).toContain(':not(.media-card__fav-btn)');
    expect(lookup).toContain(':not(.favorite-btn)');
  });

  it('clicks buttons themselves', () => {
    const button = el('BUTTON', []);
    expect(resolveSelectTarget(button)).toBe(button);
  });
});
