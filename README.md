# Copilot UI Improver
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Enhances https://copilot.microsoft.com with wider chat layout modes, adjustable typography, spacing tweaks, and productivity shortcuts—without heavy frameworks.

## Features
- Chat width mode cycling
- Adjustable base font size (increase / decrease / reset)
- Refined typography & spacing
- Persistent settings (chrome.storage)
- Zero framework, fast ESBuild bundle
- Dual manifest loading: root or /build transformed variant

## Keyboard Shortcuts
| Action | Default (Edge/Chrome) |
| ------ | --------------------- |
| Increase font size | Ctrl+Shift+K |
| Decrease font size | Ctrl+Shift+J |
| Reset font size | Ctrl+Shift+R |
| Cycle chat width mode | Ctrl+Shift+W |

(Users may remap / enable in browser extension shortcut settings.)

## Installation (Development)
1. `npm install`
2. `npm run build`
3. Edge (or Chromium-based):
   - Navigate to `edge://extensions` (or `chrome://extensions`)
   - Enable Developer Mode
   - Load unpacked: choose repository root (original manifest) OR `build/` (transformed manifest)
4. For continuous development: `npm run watch` (auto rebuild + static copy)

## Project Layout
```
manifest.json            # Source manifest
build.mjs                # esbuild orchestration + manifest path rewrite
background/serviceWorker.ts
src/content/contentScript.ts
src/popup/               # Popup UI assets (html/css/ts)
src/options/             # Options page assets
src/styles/overrides.css # Injected CSS overrides
shared/                  # schema, messaging, storage helpers
build/                   # Generated output (JS, CSS, HTML, transformed manifest)
```

### Manifest Transform
During build, paths like `build/popup.html` are rewritten in `build/manifest.json` to `popup.html` so the `build/` folder can be loaded directly.

## Development Notes
- ESBuild target: ES2022, ESM format
- Source maps emitted
- Watch mode uses `chokidar`
- Compile-time defines:
  - `__BUILD_TIME__`
  - `__VERSION__` (from package.json)

## Privacy & Security
- No external network requests added
- Stores settings locally via `chrome.storage`
- No analytics or tracking

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md) for workflow and guidelines.

## Roadmap (Initial)
- Additional layout presets
- Theme customization
- Per-site overrides

## Releasing
1. Run `npm run build`
2. Zip either:
   - Root (excluding `node_modules`, dev files) OR
   - `build/` directory (transformed manifest)
3. Submit to Edge Add-ons / Chrome Web Store

## Disclaimer
Not affiliated with or endorsed by Microsoft. “Copilot” is a Microsoft product/trademark; this project is an independent UI enhancement.

## License
MIT (see [LICENSE](LICENSE)).
