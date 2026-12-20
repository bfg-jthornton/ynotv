# Features on Windows and Android TV

ynoTV ships for two platforms. The custom Windows build lives on the
`local/ynotv-with-my-updates` branch, and the TV build on `android-tv`.

**Features stay in sync. Look and feel does not.** A feature means something the
viewer can do, such as play a channel, favourite it, search, set up subtitles or
resume an episode. It works the same on both platforms unless the table below
says otherwise. Look and feel covers highlight styles, fonts, text sizes, layout
and which icons show. It is designed separately for a mouse on a desktop and for
a remote across the room, so it is never copied from one platform to the other.

When something changes, ask which kind of change it is.

* **A feature** needs the same change on the other branch, or a row in the
  table below that explains why it differs. See [platform-sync.md](platform-sync.md).
* **A look-and-feel change** stays on its own platform. On a TV it goes in
  `packages/ui/src/styles/AndroidTv.css`, which applies only under
  `html.platform-android`, or in a TV-only component such as
  `TvTopBar.tsx`. Its file pair is recorded in
  `.github/platform-differences.json` as an intentional difference.

Feature gates are in `packages/ui/src/utils/platform.ts`.

## Feature list

| Feature | Windows | Android TV | Why they differ |
| --- | :---: | :---: | --- |
| Live TV, guide, categories, search (channels and guide) | ✅ | ✅ | |
| Home screen: Recent (movies stopped part way, next episode of series), Favourite Series, Series and Movies Trending | ❌ not yet | ✅ | Started on the TV. Windows opens on live video instead; adding these rows there is open (#24) |
| News shortcut (opens the guide on the playlist's news category) | ❌ | ✅ | One remote press on a TV; desktop uses the category list |
| Regions found in each playlist (Settings > Sources, recounted after a sync) | ✅ | ✅ | |
| Favourite channels | ✅ star button | ✅ hold OK on a channel | Same feature, different control |
| Movies and Series browsing and playback | ✅ | ✅ | The TV loads long lists a page at a time |
| Language of each movie and series copy, and buttons to switch between the copies on its details page | ✅ | ✅ | The TV also writes the language under each card's title |
| Trailers | ✅ in the player (mpv with yt-dlp) | ✅ in the YouTube app | The TV's player can't open YouTube pages |
| Add to playlist (movie and episode queues) | ✅ | ❌ | A TV keeps to favourites |
| Resume, watch history, episode autoplay | ✅ | ✅ | |
| Subtitles and audio tracks | ✅ | ✅ | The TV has no subtitle delay |
| Stremio and Nuvio | ✅ | ✅ | |
| Sports hub | ✅ | ✅ | |
| Trakt and Simkl scrobbling | ✅ | ✅ | |
| TMDB artwork and suggestions | ✅ | ✅ | |
| Player clock | ✅ | ✅ | |
| Automatic reconnect | ✅ | ✅ | |
| Stop, Play/Pause, Seek, Channel up/down from the remote or keyboard | ✅ | ✅ | |
| DVR recording, scheduling, catchup downloads | ✅ | ❌ | Needs ffmpeg |
| Downloading movies and episodes | ✅ | ❌ | No file access on the TV |
| Copy stream URL | ✅ | ❌ | No clipboard use on a TV |
| Edit title details (metadata) | ✅ | ❌ | A keyboard-and-mouse form |
| Multiview | ✅ | ❌ | Needs extra players |
| Embedded Jellyfin | ✅ | ❌ | Needs a child webview |
| Popout and external player | ✅ | ❌ | No windows on a TV |
| Picture-in-picture | ✅ | ❌ | No windows on a TV |
| Discord status | ✅ | ❌ | Needs the Discord desktop app |
| Shortcut editor | ✅ | ❌ | The remote's keys are fixed |
| mpv tuning (engine, decoding, profiles, HDR, audio filters) | ✅ | ❌ | The TV plays through ExoPlayer |
| Stream details (resolution, fps, bitrate) and the resolution filter | ✅ | ❌ | Needs libmpv or ffmpeg |
| Guide editing tools (Manage Channels, EPG Shift, EPG Editor, Playlist Editor, Failover Group, Stream Probe) | ✅ | ❌ | Desktop editing tools |
| Automatic backup of settings and personal data | ✅ dated files, kept per setting | ✅ one file in the app's folder, replaced each time | The TV backup is for restoring settings, not a history; it waits 10 minutes after a launch |
| Folder access (local library, choosing a backup folder, logs) | ✅ | ❌ | No file access on the TV |
| In-app updater | ✅ | ❌ | Install a new APK instead |
| Google Cast button | ✅ | ❌ | The TV is the screen |
| Send to TV (planned, #23) | ✅ sender | ✅ receiver | |

## TV-only look and feel (not copied to Windows)

* A white underline under the highlighted item and a blue one under the chosen
  item. Sidebars and lists show a bar on the left instead. Nothing fills,
  grows or animates.
* Movie and series cards are wide 16:9 tiles with the title written over the
  bottom of the picture (playlist tags such as "EN -" and the year left off),
  and a white frame around the highlighted one. Holding OK on a card adds or
  removes it from Favorites.
* Roboto Condensed Light in larger sizes, with tab names but no tab icons.
* A TV home-screen top bar: a menu button, Search, then one icon per section
  (Home, Movies, Series, Live TV, Sports, News) and the app name on the right.
  The highlighted icon turns into a white tile with its name underneath; the
  open section has a blue line. Stremio, Nuvio, Calendar, Settings and Close
  are in the menu. It replaces the desktop's text tabs, search box, gear and
  window buttons.
* No on-screen Back buttons, carousel arrows or dots, poster-size slider,
  volume slider, mute button, or guide close and hide buttons. The remote does
  those jobs.
* Details pages open with Play highlighted.
