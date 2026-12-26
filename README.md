# Tilt Charades

[Open Tilt Charades](https://peterkuo.github.io/tilt-charades/) · [App directory](https://peterkuo.github.io/webApps/)

> **Status: `v002 · Beta`** — playable release with hold-to-arm tilt safety, non-repeating session pools, compact mobile setup, and relay scoreboard.

An offline-first forehead tilt guessing game built like a minimalist split-flap card machine. Zero ads, zero sign-up, zero external runtime CDNs, and 100% client-side. Hold your phone horizontally against your forehead, nod forward to score, tilt back to skip — or switch to dual-zone touch mode for bumpy rides and sensorless devices.

## Features

- **3-second quick start**: Pick a word pack, acting mode, and round timer (`60s` or `90s`), followed by a crisp `3-2-1` countdown.
- **Gimbal-safe motion tilt**: Uses the screen normal vertical projection (`cos(β) × cos(γ)`) so forward nod (screen down = **Correct**) and backward tilt (screen up = **Skip**) behave consistently in landscape-left, landscape-right, and portrait orientations. Includes a one-tap iOS motion permission button, neutral-zone hysteresis to prevent double triggers, and synthesized WebAudio feedback (gong chime / downward slide) with subtle vibration.
- **Dual-zone touch fallback**: Native Left = Skip / Right = Correct touch mode (plus automatic fallback if no gyroscope readings arrive). Keyboard shortcuts work on desktop (`→`/`↓`/`Enter` = Correct, `←`/`↑`/`Space` = Skip, `Esc` = End).
- **4 acting modes**: Explain, Silent Mime, Sound Only, and Dialect / Taboo (displays forbidden keyword chips below the prompt).
- **180+ cross-generational prompts per language**: 6 curated packs × 30 prompts (`180` in Traditional Chinese and `180` in English) — Food & Night Market, Animals & Actions, Movies & Songs, Everyday Objects, Work & Campus, and Idioms & Phrases — plus **All Mixed** shuffle.
- **Custom deck import (inside `?`)**: Paste one prompt per line with optional taboo words after `/` or `,` (stored locally on your device only).
- **Round recap & highlight**: Lists every played card with proportional duration bars and calls out the **Longest Card of the Round** for group laughs, plus one-tap Share Recap.

## Languages

Automatic mode follows the browser's primary preferred language (falling back to English when unsupported). The UI shell, install/update guides, version history, and public directory labels support all **18 languages** (including Arabic RTL layout). Built-in word packs ship in **English (`en`)** and **Traditional Chinese (`zh-TW` / `zh-CN`)**; other locales use English built-in prompts and accept custom words in any language inside **?**.

## Privacy & page views

- All gameplay runs locally in your browser with no accounts, servers, or uploads.
- Only language preference, setup choices, sound toggle, and your optional custom word deck are stored in `localStorage`.
- On the official site (`https://peterkuo.github.io/tilt-charades/`), [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page views under the fixed path `/tilt-charades/` with a fixed title and random cache buster. URL parameters, custom words, and game actions are never sent. Local previews, offline launches, and downloaded HTML files never trigger counting.

## Updates and offline use

- **Browser tabs** check for updates automatically when opened online.
- **Installed Home Screen apps** stay pinned until you tap **? → Check for updates and install**. Active rounds block automatic reloads.
- **Offline HTML (`Ctrl+S` / `⌘S` or ? → Download offline HTML)** stays fixed on that version even when online.
- **iPhone / iPad**: Open in Safari → Share → Add to Home Screen → Add.
- **Android**: Open in Chrome → ⋮ menu → Install or Add to Home screen.

## Version history

Open **? → Version history** while online to open or download older releases. Archived copies run in isolated storage and never touch your current data.

## Development

Requires Node.js 22.15+ (tested on Node 24) and Git.

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Preview runs at [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Publish from a clean `main` branch via `node tools/publish.mjs`.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)
