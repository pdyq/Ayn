# Third-party notices

> **Project disclosure:** KaiTube is completely vibe-coded with AI assistance. Review the source, behavior, and third-party licensing before relying on it for production use.

KaiTube is an independent YouTube client for KaiOS. The MIT license in `LICENSE` applies to the app source only. The following materials remain subject to their own terms and licenses.

## Content and network services

- KaiTube fetches video metadata and streams at runtime from a [KaiTube bridge](https://github.com/pdyq/kaitube-bridge) or from a public [Invidious](https://invidious.io) instance. No Invidious instance is preset; you enter your own in Settings.
- No YouTube content, metadata dataset, or media is bundled or relicensed by KaiTube.
- The bridge and any individual instance may be slow, rate-limited, or offline at any time. KaiTube falls back between the bridge and your configured instance.

## UI kit

- `pdyq-kaios-ui`: `https://github.com/pdyq/pdyq-kaios-ui` (MIT)
- The kit is included as a git submodule pinned at v1.1.3.

## KaiTube bridge (optional, server-side)

The optional bridge is a separate project: `https://github.com/pdyq/kaitube-bridge` (included here as a pinned submodule, not packaged into the app). Its dependencies and terms are listed in that repository's `THIRD_PARTY_NOTICES.md`.

## Trademarks and endorsement

KaiOS and YouTube are trademarks of their respective owners. Invidious and the individual Invidious instances are not affiliated with and do not endorse this project.
