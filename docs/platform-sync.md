# Keeping Windows and Android TV in sync

The custom Windows branch is `local/ynotv-with-my-updates`. The TV branch is
`android-tv`. Each worktree has its own editable files. Commit and push your
changes to run the [sync check](https://github.com/bfg-jthornton/ynotv/actions/workflows/platform-sync.yml).
It compares the latest pushed versions of packages, scripts, root package files
and TypeScript configuration. It never merges or deploys code.

To run the same check locally from the repository root, use

```sh
git fetch origin
python scripts/platform-sync.py
```

When a check fails, review the listed files. For example, to inspect a clock change, run

```sh
git diff origin/local/ynotv-with-my-updates origin/android-tv -- packages/ui/src/components/PlayerClock.tsx
```

Features always stay in sync; look and feel does not. The list of features on
each platform, and the rule for telling the two apart, is in
[platform-features.md](platform-features.md). Viewer-facing features such as the player
clock, episode autoplay and subtitle defaults behave the same on both
platforms. Share code wherever it works well on both, fencing platform
details with `utils/platform.ts` or Rust `cfg` attributes. Keep code
different only where a platform needs its own, such as the Android project
in `packages/app/src-tauri/gen/android` and the `*_android.rs` modules.

* For a shared feature, bring the relevant commits to the other branch, test
  both versions and push. Prefer a shared implementation where practical.
* For an intentional difference, such as the Android video player, check that
  each platform still provides the intended behavior. Add only the reviewed
  entries from the report to `.github/platform-differences.json` on
  `android-tv`. Explain the decision in the commit or issue. Each entry
  covers one exact pair of file versions. Editing either file triggers review
  again. Remove obsolete entries when files converge.

Read the latest run. Older failures remain in the history. A passing comparison
cannot establish that playback, remote input or subtitles work on a real TV.
