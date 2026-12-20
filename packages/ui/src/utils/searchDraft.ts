/**
 * When a search box's text becomes the search.
 *
 * On the TV the search waits until it is sent (OK, or the on-screen
 * keyboard's Go/Search key): typing with a remote is slow, and searching after
 * every letter makes it slower still. Elsewhere the search follows the typing.
 */

/** The query to run for this text now, or null to wait until it is sent. */
export function queryWhileTyping(text: string, submitOnly: boolean): string | null {
  // Emptying the box clears the search at once, sent or not.
  if (!submitOnly || !text.trim()) return text;
  return null;
}
