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

/** Discord Rich Presence talks to the Discord desktop client. */
export const supportsDiscord = !isAndroid;

/** Rebinding keys needs a keyboard; the remote's keys are fixed. */
export const supportsShortcutEditor = !isAndroid;

/** Popout windows and handing a stream to an external player app. */
export const supportsPopout = !isAndroid;

/** Picture-in-picture shrinks the desktop window and keeps it on top. */
export const supportsWindowPip = !isAndroid;

/**
 * libmpv tuning: engine, hardware decoding, mpv options, quality profiles,
 * HDR tone mapping, audio filters and devices, aspect override, stats and
 * the timeshift cache. ExoPlayer ignores all of these.
 */
export const supportsMpvTuning = !isAndroid;

/** Stream details (resolution, fps, bitrate) need libmpv or ffmpeg. */
export const supportsStreamMetadata = !isAndroid;

/** Choosing or opening folders (Local library, backup folder, logs). */
export const supportsFolderAccess = !isAndroid;

/** The in-app updater, app icon switcher and yt-dlp updates. */
export const supportsSelfUpdate = !isAndroid;

/** Controls only a mouse can use (hover cards, scroll-wheel seeking). */
export const supportsMouseOnlyControls = !isAndroid;
/** Saving movies and episodes to a folder (the TV has no file access). */
export const supportsDownloads = !isAndroid;
/** Copying a stream link to the clipboard for another app. */
export const supportsCopyLinks = !isAndroid;
/** Editing a title's poster, name and details (a form for keyboard and mouse). */
export const supportsMetadataEditing = !isAndroid;

/**
 * Playlists of movies and episodes (Add to playlist). A TV keeps to its
 * favourites; the queue-building modal is for a desktop.
 */
export const supportsVodPlaylists = !isAndroid;

/** Cast names open the person's page; a remote skips over them on a TV. */
export const supportsCastLinks = !isAndroid;
