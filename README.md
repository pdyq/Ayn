# KaiTube

<img src="icons/icon-1024.png" width="128" height="128" alt="KaiTube logo">

A minimal YouTube client for KaiOS 3.1: search, watch, listen, follow channels, and pick up where you left off — through an optional self-hosted bridge or a public Invidious instance, with no account.

> **Ethical disclosure:** KaiTube is completely vibe-coded with AI assistance. Review the source, behavior, and third-party licensing before relying on it for production use.

## Features

- Search with the KaiOS text input, with paginated results for videos and channels, an All/Videos/Channels type filter (SoftLeft cycles), and the last 10 searches offered as a recent-searches list.
- Video playback through muxed MP4/3GP streams with a quality preference (144p/240p/360p/Audio only; closest available stream is used) and a playback speed setting (1x/1.25x/1.5x/2x). Fullscreen landscape playback and an audio-only mode.
- Followed creators list (newest first) with an edit mode to reorder or unfollow; opening a creator lists their latest videos.
- Local history with resume positions, per-item removal, and a clear-all action.
- Watch page hub: Up/Down moves between the video, the creator, and a Comments entry; OK plays, opens the creator's channel, or opens comments.
- Read-only comments: top or newest first, paged with "More comments", and long comments expand in place.
- Theme and accent color options, presented as fullscreen in-app submenus.
- Default Page setting chooses which tab (Follow, Search, or History) opens on launch.
- Instance rotation and a custom server override, with a Test connection action in Settings.
- Optional personal bridge backend: deploy the included bridge (see `bridge/README.md`) once — a residential host with Tailscale Funnel is the recommended setup — for NewPipe-style reliability: search, video data, and streams come directly from YouTube's own API with PO tokens minted server-side. Invidious can be used as the fallback when an instance is configured.
- Settings → Mode picks the backend: **Bridge (Recommended)**, with **Endpoints** (Default public deployment or a Custom advanced URL) nested inside the Mode submenu, or **Invidious**, where you enter your own instance.
- NewPipe-style local follows: follow creators without an account; the Follow tab lists them newest-first, with an edit mode to reorder or unfollow and per-creator video lists.

## Install

The GitHub release provides an **unsigned** `KaiTube-1.3.0b.zip`. KaiOS requires the package to be signed before installation; use your own KaiOS 3.1 signing/sideload tooling. No official signed package is published, and the repository's local development signature is not included.

This project is not affiliated with KaiOS Technologies, YouTube, Invidious, or any instance operator.

## Controls

| Screen | Left softkey | OK / Center | Right softkey | Back |
| --- | --- | --- | --- | --- |
| Main · Follow | Edit / Done | open / Done | Settings (Remove in edit) | leave edit, otherwise exit |
| Main · Follow (edit) | Done | Done | Remove (confirm) | leave edit |
| Main · Search | Videos / Channels / All (cycle type); Clear when recent searches are shown | type / run search / open | Settings | clear results (keyword kept); again exits |
| Main · History | Edit / Done | open (remove in edit, confirm) | Settings (Remove in edit) | exit |
| Channel videos | Follow / Unfollow | open | Settings | previous screen |
| Watch | Follow / Unfollow | play · open channel · open comments | play fullscreen | main |
| Comments | Top / Newest | expand comment · load more | — | watch |
| Player | Audio only / Video | play/pause (Replay) | fullscreen (video only) | watch |
| Settings | Back | select | — | one level up |

D-pad: Left/Right switch tabs on the main screen; Up/Down move in lists and between the three Watch targets; 0–9 jump in lists. In the player, Left/Right seek ±10 s (Up/Down are idle — KaiOS exposes no brightness API).

## Network and offline behavior

- KaiTube speaks to the [Invidious](https://invidious.io) JSON API (`/api/v1/*`) at runtime. No YouTube content is bundled.
- Settings → Mode selects the primary backend:
  - **Bridge (Recommended)** — talks to a [KaiTube bridge](https://github.com/pdyq/kaitube-bridge). **Endpoints** offers the Default public deployment (`https://mac.taildfe6c0.ts.net`, a self-hosted, residential-hosted bridge with best-effort availability) or a Custom URL (advanced). Bridge failures are reported clearly and can fall back to Invidious when an instance is configured.
  - **Invidious** — talks only to an Invidious instance you enter in Settings. No instances are preset; the app never points at servers you do not own.
- The app rotates across configured Invidious instances when more than one is available and reports unreachable ones.
- Follow feeds are cached per channel for one hour, so a stale feed still renders offline.
- History is stored locally in `localStorage` (last 50 videos), and the last 10 search queries are stored locally for the recent-searches list.
- Top-level comments are fetched on demand from the active backend; only the pages you open are transferred, and nothing is stored on the device.
- Playback URLs may point at the bridge, the instance's proxy, or directly at Google's CDN; all are played as plain media sources.

## Structure

- `css/` — component styles: shell, chrome, lists, watch/player, comments, settings.
- `js/` — classic IIFE modules with a central app orchestrator and focused controllers, loaded in dependency order by `index.html`:
  - `js/theme.js` — theme/accent persistence, applied before app boot.
  - `js/storage.js` — settings, follows, and history persistence.
  - `js/instances.js` — bridge/instance selection, rotation, and health checks.
  - `js/invidious-api.js` — typed API client with error classification and defensive normalizers.
  - `js/softkeys.js` — softkey bar state.
  - `js/list-ui.js` — shared row builders and focus helpers.
  - `js/dialog-controller.js` — alert/confirm dialog.
  - `js/subscriptions.js` — followed-creator list, edit mode, and reordering.
  - `js/channel-view.js` — a creator's latest videos, follow toggle.
  - `js/search-view.js` — search input, type filter, recent searches, and paginated results.
  - `js/history-view.js` — local history list, edit mode, per-item removal, and clear-all.
  - `js/watch-view.js` — video detail hub: video/creator/comments focus, follow toggle, play/fullscreen.
  - `js/comments-view.js` — paged comments, sort toggle, expand-on-demand.
  - `js/player.js` — video/audio playback, audio-only toggle, fullscreen, seek, speed, history resume.
  - `js/settings-controller.js` — fullscreen settings submenus and apply-on-select.
  - `js/app.js` — app orchestration, screen switching, and key routing.
- `icons/` — generated KaiOS launcher assets.
- `scripts/` — flat-2D icon generator.
- `bridge/` — the bridge backend, a pinned submodule of [`pdyq/kaitube-bridge`](https://github.com/pdyq/kaitube-bridge) (not packaged into the app). See its README for the deploy guide.
- `vendor/kaios-ui/` — pinned `pdyq-kaios-ui` v1.1.3 submodule.

## Development

The app is static HTML/CSS/JS and has two submodules (the UI kit and the bridge), so clone with:

```sh
git clone --recurse-submodules https://github.com/pdyq/KaiTube.git
cd KaiTube
python3 -m http.server 8000
```

Open `http://localhost:8000/index.html` at a 240×320 viewport. The app runs directly from the repository; no build step is required.

Packaging and signing scripts are kept under `local/`; the release ZIP is the supported package.

## Design assets

Launcher icons are generated from one flat-2D master design (rounded play button, purple award frame, gold pull tab):

```sh
python3 scripts/generate_icons.py
```

Outputs `icons/logo.svg`, `icons/icon-56.png`, `icons/icon-112.png`, and `icons/icon-1024.png`. The 56×56 and 112×112 sizes follow the KaiOS launcher icon guide: flat 2D, solid fills, no gradients or textures, artwork inside the launcher safe area. Only Pillow is required. See [`scripts/README.md`](scripts/README.md).

## Credits and license

- UI kit: [`pdyq-kaios-ui`](https://github.com/pdyq/pdyq-kaios-ui) (MIT), pinned at v1.1.3.
- Content API: public [Invidious](https://invidious.io) instances.
- See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for third-party terms.
- App source: [`LICENSE`](LICENSE) (MIT).
