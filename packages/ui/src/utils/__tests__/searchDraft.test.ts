import { describe, expect, it } from 'vitest';
import { queryWhileTyping } from '../searchDraft';

describe('queryWhileTyping', () => {
  it('searches as you type off the TV', () => {
    expect(queryWhileTyping('bre', false)).toBe('bre');
    expect(queryWhileTyping('', false)).toBe('');
  });

  it('waits for the search to be sent on the TV', () => {
    expect(queryWhileTyping('b', true)).toBeNull();
    expect(queryWhileTyping('breaking bad', true)).toBeNull();
  });

  it('clears at once on the TV when the box is emptied', () => {
    expect(queryWhileTyping('', true)).toBe('');
    expect(queryWhileTyping('  ', true)).toBe('  ');
  });
});
