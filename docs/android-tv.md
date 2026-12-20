# ynoTV on Android TV

The `android-tv` branch builds one APK for both 32-bit (`armeabi-v7a`) and
64-bit (`arm64-v8a`) ARM TVs. Android picks the right libraries itself.

Video plays through ExoPlayer (`ExoPlayerPlugin.kt`) instead of mpv. The Rust
module `mpv_core_android.rs` keeps the same `mpv_*` commands and `mpv-*`
events, so the interface is shared with Windows. The player port comes from
[cmathur086/ynotv@d487850f](https://github.com/cmathur086/ynotv/commit/d487850fff7a8554467306b91d85a60acb41381d).
The separate account and TMDB commit `0695fc3f` was left out.

## Tools

These versions build the APK:

| Tool | Version |
| --- | --- |
| Node.js | 20 or later (26.13 used locally) |
| pnpm | 9.1.0 |
| JDK | 17 (Temurin 17.0.21 used locally) |
| Android SDK platform | 36 (`android-36`) |
| Android build tools | 36.0.0 |
| Android NDK | 28.2.13676358 |
| Rust | stable (1.100 used locally) with targets `aarch64-linux-android` and `armv7-linux-androideabi` |
| Gradle | 8.14.3 through the checked-in wrapper |

Set `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME`. The minimum Android version is
7.0 (API 24).

## Build a test APK

From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @ynotv/app tauri android build --debug --apk --target aarch64 armv7
```

The APK is
`packages/app/src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk`.

Keep `packages/app/src-tauri/gen/android`. It holds the ExoPlayer plugin, the
TV banner and the Gradle wrapper. Never run `tauri android init` over it.

**On Windows**, Tauri links each built library into the Android project with a
symbolic link, which Windows allows only in Developer Mode. Turn it on in
*Settings → Update & Security → For developers*. Without it, the build stops
with "Creation symbolic link is not allowed". As a fallback, build each target,
copy the libraries and run Gradle yourself:

```sh
pnpm --filter @ynotv/app tauri android build --debug --apk --target aarch64   # stops at the link step
pnpm --filter @ynotv/app tauri android build --debug --apk --target armv7     # stops at the link step
cd packages/app/src-tauri
cp target/aarch64-linux-android/debug/libpackagesapp_lib.so gen/android/app/src/main/jniLibs/arm64-v8a/
cp target/armv7-linux-androideabi/debug/libpackagesapp_lib.so gen/android/app/src/main/jniLibs/armeabi-v7a/
cd gen/android
./gradlew assembleUniversalDebug -PabiList=arm64-v8a,armeabi-v7a -ParchList=arm64,arm \
  -PtargetList=aarch64,armv7 -x rustBuildArm64Debug -x rustBuildArmDebug -x rustBuildUniversalDebug
```

The Tauri CLI rewrites `Cargo.toml` line endings during the build. Run
`git checkout -- packages/app/src-tauri/Cargo.toml` if Git reports it changed.

## Check an APK

```sh
aapt2 dump badging app.apk | grep -E "package:|leanback-launchable|not-required|banner"
unzip -l app.apk | grep "lib/.*\.so"
apksigner verify --print-certs app.apk
sha256sum app.apk
```

Expect `package: name='com.ynotv.app'`, a `leanback-launchable-activity`,
touchscreen not required, and `libpackagesapp_lib.so` under both
`lib/arm64-v8a` and `lib/armeabi-v7a`.

## GitHub Actions

The [Android TV APK workflow](../.github/workflows/android-tv.yml) runs on
pushes and pull requests to `android-tv`. It checks the UI and builds an
unsigned debug APK. Download it from the run's **Artifacts** section. The run
summary lists the commit, file name, SHA-256 and library folders.

To build a signed release, open the workflow, choose **Run workflow**, enter
the commit or tag in **ref** and tick **release**. Releases run in the
`android-release` environment. Add a required reviewer to that environment so
nothing can use the key without approval. Its secrets are

| Secret | Contents |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | The release keystore, base64 encoded |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias |
| `ANDROID_KEY_PASSWORD` | Key password |

Create the key once and keep a private backup. Every update must be signed by
this same key, or Android refuses to install it over the existing app.

```sh
keytool -genkeypair -v -keystore ynotv-release.jks -alias ynotv -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 ynotv-release.jks   # paste the output into ANDROID_KEYSTORE_BASE64
```

Never commit the keystore or passwords. A release build without these secrets
fails. It is never signed with a debug key.

Each release gets version code 10000000 plus the run number, and a version name
such as `2.5.7-tv.42`. Both rise with every run, so a newer release always
installs as an update. Keep the application ID `com.ynotv.app` and the signing
key unchanged for the life of the app.

## Install on a TV

1. On the TV, open *Settings → System → About* and select *Android TV OS
   build* seven times to enable developer options. Then turn on *USB
   debugging* or *Network debugging* in *Developer options*. On some TVs,
   *Install unknown apps* must also be allowed for the app used to sideload.
2. From the PC, connect and install:

   ```sh
   adb connect <tv-ip-address>
   adb install -r app-universal-release.apk
   ```

   Alternatively, copy the APK to a USB drive and open it with a file manager
   on the TV.
3. ynoTV appears in the TV's apps row with its banner.

To **update**, install the newer release over the old one with `adb install -r`
and **do not uninstall first**. Playlists and settings stay in the app's data.
A debug build and a release build are signed by different keys. Switching
between them means uninstalling, which erases the app's data.

## Using the remote

* Arrow keys move the highlight and OK selects.
* The top bar has the menu (Stremio, Nuvio, Calendar, Settings, Close),
  Search, Home, Movies, Series, Live TV, Sports and News. News opens the
  guide on the playlist's news category for the TV's region.
* Home shows Recent (movies stopped part way and the next episode of each
  series being watched), your favourite series, and the top 25 trending
  series and movies that the playlist carries. Up from the top row of cards
  goes to the top bar.
* Movie and series cards show the copy's language under the title (from the
  playlist's "ES - ", "|DE| " tags). A details page lists the other language
  copies as buttons; OK on one opens it. Trailer comes first, then
  Favourite. Trailers open in the TV's YouTube app; Back returns to ynoTV.
  Cast names are left out of the remote's path.
* The guide opens silent: anything playing stops, and the top of the guide
  shows what is on the highlighted channel. OK on a channel previews it, a
  second OK watches it full screen, and an arrow press or Back ends the
  preview. Back from full-screen live TV returns to the guide.
* Holding OK on a guide channel adds it to Favorites or removes it.
* In the Live TV category list, Left first closes the open group the
  highlight is in (a folder, then its playlist) and moves to its heading.
  Once it's closed, Left leaves the list.
* Movies and Series search runs when the search is sent (OK, or the
  keyboard's Go/Search key), not while typing. Down then goes to the results;
  OK on a result opens it, and holding OK adds it to Favorites or removes it.
* Stop ends what's playing, live or on demand.
* Back closes the frontmost dialog or menu first, then returns to the previous
  screen. During a movie or episode, Back stops it and returns to its details
  page. On the top screen, Back asks for a second press before leaving the
  app.
* Play/Pause, Fast-forward, Rewind and Channel up/down work during playback
  where the remote has those keys.
* Leaving the app (Home, Back or standby) pauses playback. Returning resumes
  it, and live channels jump back to live.

## Differences from Windows

The full list is in [platform-features.md](platform-features.md).

* **Not available:** DVR recording and scheduling, catchup downloads, the
  embedded Jellyfin web client and multiview. Their buttons, menu items and
  settings are hidden on Android.
* **Player:** ExoPlayer plays HLS, DASH and MPEG-TS. Custom mpv parameters other
  than user agent, referrer and HTTP headers are ignored. The volume boost
  above 100% and the subtitle delay are not supported. Supported video formats
  depend on each TV's hardware decoders. Test H.264 and HEVC on each TV.
* **Clock:** uses Android's light system font (Roboto Light) because Segoe UI
  Light is a Windows font.
* **Settings are per device.** Each TV keeps its own playlists and preferences.
  Subtitles start off on a new install.
* There is no self-updater. Install new releases as described above.
