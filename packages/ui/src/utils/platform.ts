/**
 * Platform capabilities.
 *
 * The Android TV build plays through ExoPlayer and has no ffmpeg, libmpv or
 * child webviews, so the features that depend on them are hidden there rather
 * than offered and left to fail.
 */

export const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/** DVR recording, scheduling and catchup downloads need the ffmpeg sidecar. */
export const supportsDvr = !isAndroid;

/** The Jellyfin tab embeds the Jellyfin web client as a child webview. */
export const supportsJellyfinEmbed = !isAndroid;

/** Multiview layouts run extra players (libmpv canvas or several HLS videos). */
export const supportsMultiview = !isAndroid;
