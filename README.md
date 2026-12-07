# Ayn

<img src="icons/Ayn.svg" width="128" height="128" alt="Ayn logo">

A minimal YouTube client for KaiOS 3.1: search, watch, listen, follow channels, and pick up where you left off, through an optional self-hosted bridge or a public Invidious instance, with no account.

> **Ethical disclosure:** Ayn is completely vibe-coded with AI assistance. Review the source, behavior, and third-party licensing before relying on it for production use.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/search.png" width="240" alt="Search results for Yasser Ad-Dawsary" /><br /><sub>Search</sub></td>
    <td align="center"><img src="docs/screenshots/watch.png" width="240" alt="Watch view for a recitation video" /><br /><sub>Watch</sub></td>
    <td align="center"><img src="docs/screenshots/comments.png" width="240" alt="Comments page for a recitation video" /><br /><sub>Comments</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/follow.png" width="240" alt="Followed channels" /><br /><sub>Follow</sub></td>
    <td align="center"><img src="docs/screenshots/history.png" width="240" alt="Watch history" /><br /><sub>History</sub></td>
    <td align="center"><img src="docs/screenshots/settings.png" width="240" alt="Settings menu" /><br /><sub>Settings</sub></td>
  </tr>
</table>

## Features

- Search keeps a bar on the Search tab that shows the current query; OK opens a fullscreen search page with the text box focused, a decorative separator, and the last 10 searches below it. Running a search returns to the tab, which keeps the bar and lists the paginated results; the All/Videos/Channels filter cycles with SoftLeft only while typing.
- Video playback through muxed MP4/3GP streams with a quality preference (144p/240p/360p/Audio only; closest available stream is used) and a playback speed setting (0.5x/0.75x/1x/1.5x/2x/3x), adjustable in Settings or with Up/Down in the player. Fullscreen landscape playback and an audio-only mode, plus a Flip Control in Fullscreen setting that swaps the D-pad in fullscreen.
- Followed creators list (newest first) with an edit mode to reorder or unfollow (SoftLeft removes, SoftRight or Back finishes); opening a creator lists their latest videos.
- Local history with resume positions, per-item removal, and a clear-all row, edited with the same Remove/Done softkeys.
- Watch has a Player/Comments tab bar and two pages: video details (Player) and comments (Comments), switched with Left/Right. Only the video is focusable on the Player page; OK plays it.
- Read-only comments: top or newest first, paged with "More comments", and long comments expand in place.
- Theme and accent color options, presented as fullscreen in-app submenus.
- Default Page setting chooses which tab (Follow, Search, or History) opens on launch.
- Instance rotation and a custom server override, with a Test connection action in Settings.
- Optional personal bridge backend: deploy the included bridge (see `bridge/README.md`) once, on a residential host behind Cloudflare Tunnel for the recommended setup, for NewPipe-style reliability: search, video data, and streams come directly from YouTube's own API with PO tokens minted server-side. Invidious can be used as the fallback when an instance is configured.
- Settings → Mode picks the backend: **Bridge (Recommended)**, with **Endpoints** (Default public deployment or a Custom advanced URL) nested inside the Mode submenu, or **Invidious**, where you enter your own instance.
- NewPipe-style local follows: follow creators without an account; the Follow tab lists them newest-first, with an edit mode to reorder or unfollow and per-creator video lists.

## Install

The GitHub release provides an **unsigned** `Ayn-1.3.1.zip`. KaiOS requires the package to be signed before installation; use your own KaiOS 3.1 signing/sideload tooling. No official signed package is published, and the repository's local development signature is not included.

This project is not affiliated with KaiOS Technologies, YouTube, Invidious, or any instance operator.

## Controls

| Screen | Left softkey | OK / Center | Right softkey | Back |
| --- | --- | --- | --- | --- |
| Main · Follow | Edit / Remove | open / Done | Settings / Done | leave edit, otherwise exit |
| Main · History | Edit / Remove | open / remove (confirm) | Settings / Done | leave edit, otherwise exit |
| Main · Search | - | open search page / open result | Settings | clear results, otherwise exit |
| Search page | Videos / Channels / All (typing) · Clear (recents) | run search / open recent | Settings | back to the tab |
| Channel videos | Follow / Unfollow | open | Settings | previous screen |
| Watch · player page | Follow / Unfollow | play | fullscreen | main |
| Watch · comments page | Top / Newest | expand comment · load more | - | player page |
| Player | Audio only / Video | play/pause (Replay) | fullscreen (video only) | watch |
| Settings | Back | select | - | one level up |

D-pad: Left/Right switch tabs on the main screen and page between the Watch Player and Comments pages (Right is inert on Comments); Up/Down move in lists, and on the Watch Player page only the video is focusable; 0–9 jump in lists. In the player, Left/Right seek ±10 s and Up/Down change playback speed; with Flip Control in Fullscreen on (the default), fullscreen uses Right/Left for faster/slower and Up/Down for back/forward 10 s.

## Network and offline behavior

- Ayn speaks to the [Invidious](https://invidious.io) JSON API (`/api/v1/*`) at runtime. No YouTube content is bundled.
- Settings → Mode selects the primary backend:
  - **Bridge (Recommended)**: talks to an [Ayn bridge](https://github.com/pdyq/ayn-bridge). **Endpoints** offers the Default public deployment (`https://ayn-bridge.pdyq.fyi`, a self-hosted, residential-hosted bridge behind Cloudflare Tunnel, best-effort availability) or a Custom URL (advanced). Bridge failures are reported clearly and can fall back to Invidious when an instance is configured.
  - **Invidious**: talks only to an Invidious instance you enter in Settings. No instances are preset; the app never points at servers you do not own.
- The app rotates across configured Invidious instances when more than one is available and reports unreachable ones.
- Follow feeds are cached per channel for one hour, so a stale feed still renders offline.
- History is stored locally in `localStorage` (last 50 videos), and the last 10 search queries are stored locally for the recent-searches list.
- Top-level comments are fetched on demand from the active backend; only the pages you open are transferred, and nothing is stored on the device.
- Playback URLs may point at the bridge, the instance's proxy, or directly at Google's CDN; all are played as plain media sources.

## Structure

- `css/`: component styles: shell, chrome, lists, watch/player, comments, settings.
- `js/`: classic IIFE modules with a central app orchestrator and focused controllers, loaded in dependency order by `index.html`:
  - `js/theme.js`: theme/accent persistence, applied before app boot.
  - `js/storage.js`: settings, follows, and history persistence.
  - `js/instances.js`: bridge/instance selection, rotation, and health checks.
  - `js/invidious-api.js`: typed API client with error classification and defensive normalizers.
  - `js/softkeys.js`: softkey bar state.
  - `js/list-ui.js`: shared row builders and focus helpers.
  - `js/dialog-controller.js`: alert/confirm dialog.
  - `js/subscriptions.js`: followed-creator list, edit mode, and reordering.
  - `js/channel-view.js`: a creator's latest videos, follow toggle.
  - `js/search-view.js`: search bar, fullscreen query page, type filter, recent searches, and paginated results.
  - `js/history-view.js`: local history list, edit mode, per-item removal, and clear-all.
  - `js/watch-view.js`: two-page Watch hub with Player/Comments tabs: video focus and comments paging, follow toggle, play/fullscreen.
  - `js/comments-view.js`: the Watch comments page: paged comments, sort toggle, expand-on-demand.
  - `js/player.js`: video/audio playback, audio-only toggle, fullscreen, seek, speed, history resume.
  - `js/settings-controller.js`: fullscreen settings submenus and apply-on-select.
  - `js/app.js`: app orchestration, screen switching, and key routing.
- `icons/`: the SVG master plus generated KaiOS launcher and store PNGs.
- `scripts/`: flat-2D icon generator.
- `bridge/`: the bridge backend, a pinned submodule of [`pdyq/ayn-bridge`](https://github.com/pdyq/ayn-bridge) (not packaged into the app). See its README for the deploy guide.
- `vendor/kaios-ui/`: pinned `pdyq-kaios-ui` v1.1.3 submodule.

## Development

The app is static HTML/CSS/JS and has two submodules (the UI kit and the bridge), so clone with:

```sh
git clone --recurse-submodules https://github.com/pdyq/Ayn.git
cd Ayn
python3 -m http.server 8000
```

Open `http://localhost:8000/index.html` at a 240×320 viewport. The app runs directly from the repository; no build step is required.

Packaging and signing scripts are kept under `local/`; the release ZIP is the supported package.

## Design assets

Launcher icons are generated from the SVG master art in `icons/Ayn.svg`:

```sh
python3 scripts/generate_icons.py
```

Outputs `icons/icon-56.png`, `icons/icon-112.png`, and `icons/icon-1024.png`. Only the 56×56 and 112×112 sizes are bundled in the app package; the 1024×1024 size exists for the store listing and larger placements. The 56×56 and 112×112 sizes follow the KaiOS launcher icon guide: flat 2D, solid fills, no gradients or textures, artwork inside the launcher safe area. The script needs Pillow plus one SVG rasterizer (cairosvg, Chrome/Chromium, rsvg-convert, or Inkscape). See [`scripts/README.md`](scripts/README.md).

## Credits and license

- UI kit: [`pdyq-kaios-ui`](https://github.com/pdyq/pdyq-kaios-ui) (MIT), pinned at v1.1.3.
- Content API: public [Invidious](https://invidious.io) instances.
- See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for third-party terms.
- App source: [`LICENSE`](LICENSE) (MIT).
