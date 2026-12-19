import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dispatchSpatialNav = vi.fn();
vi.mock('../spatialNavigation', () => ({ dispatchSpatialNav, isHeldTextField: () => false }));
vi.mock('../controllerTextInput', () => ({ setNavSource: vi.fn() }));
const addToast = vi.fn();
vi.mock('../../stores/toastStore', () => ({ useToastStore: { getState: () => ({ addToast }) } }));
vi.mock('../../i18n', () => ({ default: { t: (k: string) => k } }));

type Handler = (e: unknown) => void;

function key(name: string, repeat = false) {
  return {
    key: name,
    repeat,
    defaultPrevented: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    preventDefault: vi.fn(),
    stopImmediatePropagation: vi.fn(),
  };
}

async function install(userAgent: string) {
  const fakeWindow: Record<string, unknown> = {
    addEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
  };
  vi.stubGlobal('navigator', { userAgent });
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('document', { activeElement: null });
  vi.resetModules();
  const { installTvRemote } = await import('../tvRemote');
  installTvRemote();
  const addListener = fakeWindow.addEventListener as ReturnType<typeof vi.fn>;
  const onKeyDown = addListener.mock.calls.find(([type]) => type === 'keydown')?.[1] as Handler | undefined;
  const onKeyUp = addListener.mock.calls.find(([type]) => type === 'keyup')?.[1] as Handler | undefined;
  return { fakeWindow, onKeyDown, onKeyUp, dispatched: fakeWindow.dispatchEvent as ReturnType<typeof vi.fn> };
}

describe('tvRemote', () => {
  beforeEach(() => {
    dispatchSpatialNav.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does nothing off Android', async () => {
    const { fakeWindow, onKeyDown } = await install('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
    expect(onKeyDown).toBeUndefined();
    expect(fakeWindow.__ynotvTvBack).toBeUndefined();
  });

  it('sends channel keys once per press', async () => {
    const { onKeyDown, dispatched } = await install('Mozilla/5.0 (Linux; Android 12; BRAVIA)');
    onKeyDown!(key('ChannelUp'));
    onKeyDown!(key('ChannelUp', true));
    expect(dispatched).toHaveBeenCalledTimes(1);
    const event = dispatched.mock.calls[0][0] as CustomEvent;
    expect(event.type).toBe('ynotv:gamepad-channel-step');
    expect(event.detail).toEqual({ step: 1 });
  });

  it('maps rewind to a backward seek', async () => {
    const { onKeyDown, dispatched } = await install('Android');
    onKeyDown!(key('MediaRewind'));
    expect((dispatched.mock.calls[0][0] as CustomEvent).detail).toEqual({ delta: -10 });
  });

  it('selects once when OK is held', async () => {
    dispatchSpatialNav.mockReturnValue(true);
    const { onKeyDown } = await install('Android');
    const held = key('Enter', true);
    onKeyDown!(key('Enter'));
    onKeyDown!(held);
    expect(dispatchSpatialNav).toHaveBeenCalledTimes(1);
    expect(dispatchSpatialNav).toHaveBeenCalledWith('select');
    expect(held.preventDefault).toHaveBeenCalled();
  });

  it('lets Back leave the app only when navigation did not handle it', async () => {
    const { fakeWindow } = await install('Android');
    const back = fakeWindow.__ynotvTvBack as () => boolean;
    dispatchSpatialNav.mockReturnValueOnce(true).mockReturnValueOnce(false);
    expect(back()).toBe(true);
    expect(back()).toBe(false);
    expect(dispatchSpatialNav).toHaveBeenCalledWith('back');
  });

  it('stars a channel when OK is held, and selects on a short press', async () => {
    vi.useFakeTimers();
    try {
      const click = vi.fn();
      const star = { classList: { contains: () => false }, click };
      const row = { querySelector: () => star };
      const channel = { closest: () => row };
      const { onKeyDown, onKeyUp } = await install('Mozilla/5.0 (Linux; Android 12; BRAVIA)');
      vi.stubGlobal('document', { activeElement: channel });
      vi.stubGlobal('HTMLTextAreaElement', class {});
      vi.stubGlobal('HTMLInputElement', class {});

      onKeyDown!(key('Enter'));
      vi.advanceTimersByTime(600);
      onKeyUp!(key('Enter'));
      expect(click).toHaveBeenCalledTimes(1);
      expect(dispatchSpatialNav).not.toHaveBeenCalled();
      expect(addToast).toHaveBeenCalledWith('tvAddedToFavorites', 'success');

      onKeyDown!(key('Enter'));
      vi.advanceTimersByTime(100);
      onKeyUp!(key('Enter'));
      expect(click).toHaveBeenCalledTimes(1);
      expect(dispatchSpatialNav).toHaveBeenCalledWith('select');
    } finally {
      vi.useRealTimers();
    }
  });

  it('lets the app run a held OK and hand over Stop', async () => {
    const click = vi.fn();
    const star = { classList: { contains: () => true }, click };
    const { fakeWindow, dispatched } = await install('Mozilla/5.0 (Linux; Android 12; BRAVIA)');
    const hold = fakeWindow.__ynotvTvHold as () => boolean;
    const media = fakeWindow.__ynotvTvMedia as (k: string) => void;

    // Nothing to hold: the app sends the press on as a normal OK.
    vi.stubGlobal('document', { activeElement: { closest: () => null } });
    expect(hold()).toBe(false);

    vi.stubGlobal('document', { activeElement: { closest: () => ({ querySelector: () => star }) } });
    expect(hold()).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
    expect(addToast).toHaveBeenCalledWith('tvRemovedFromFavorites', 'success');

    media('MediaStop');
    expect(dispatched.mock.calls[dispatched.mock.calls.length - 1][0].type).toBe('ynotv:gamepad-stop');
  });
});
