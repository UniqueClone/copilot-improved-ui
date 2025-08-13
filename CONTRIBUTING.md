# Contributing

## Setup
1. Fork and clone the repository
2. Install dependencies: `npm install`
3. Start iterative development: `npm run watch`
4. Load / reload the extension in Edge/Chrome (root or `build/`)

## Build Commands
- `npm run build` – one-off build (outputs to `build/`)
- `npm run watch` – rebuild on file changes + copy static assets
- `npm run clean` – remove build artifacts

## Code Style & Guidelines
- Language: TypeScript (ES2022 target, ESM)
- Keep bundles lean: avoid adding large dependencies
- Reuse shared utilities under `shared/` for messaging, storage, schema
- Content script: minimize DOM operations; batch mutations where possible
- Prefer small, pure helper functions
- Use descriptive names; avoid abbreviations except obvious ones (e.g. `ctx`, `el`)

## Project Structure (key areas)
```
background/serviceWorker.ts     # Lifecycle / shortcut handling
src/content/contentScript.ts    # In-page UI adjustments
src/options/                    # Options page
src/popup/                      # Popup UI
src/styles/overrides.css        # Injected styling
shared/                         # Messaging, schema, storage helpers
build.mjs                       # esbuild + manifest transform
```

## Pull Request Checklist
- [ ] `npm run build` completes without errors
- [ ] No unused variables / dead code
- [ ] Version bump in `manifest.json` & `package.json` if user-facing change
- [ ] README updated if adding/removing shortcuts or features
- [ ] Tested manually (see below)
- [ ] No large dependency introduced without justification

## Commit Messages (Conventional Recommended)
Examples:
- `feat: add new layout preset`
- `fix: correct font size reset logic`
- `chore: bump esbuild version`
- `docs: update installation steps`
- `refactor: simplify storage helper`

## Manual Testing Guide
1. Run `npm run watch`
2. Reload extension (root or `build/`)
3. Validate:
   - Shortcut actions (increase/decrease/reset font, cycle width)
   - Settings persist after page reload
   - No errors in:
     - DevTools console (content page)
     - Service worker logs
     - Popup / options page consoles
4. Inspect network panel (should not introduce new external requests)

## Adding a Feature
1. Open an issue (optional but preferred) describing motivation
2. Ensure feature is narrowly scoped
3. Update schema/types in `shared/` if new settings are required
4. Add UI affordances to options/popup only if needed (avoid clutter)
5. Document in README (Features / Shortcuts table)

## Performance Considerations
- Avoid polling; prefer event-driven patterns
- Batch style changes (toggle classes rather than inline style floods)
- Keep content script initialization lightweight

## Security & Privacy
- Do not add analytics / tracking
- Avoid remote code or dynamic script injection
- Limit permissions; justify any new permission in PR description

## Issue Reporting Template
When opening an issue, include:
- Description
- Steps to reproduce
- Expected vs actual behavior
- Browser + version
- Extension version (from manifest / popup)

## Dependency Policy
- Justify any new dependency (size / benefit tradeoff)
- Prefer build-time utilities over runtime libs

## Release Process (Maintainer Reference)
1. Update version in `package.json` & `manifest.json`
2. `npm run build`
3. Verify transformed `build/manifest.json`
4. Package (zip root excluding dev artifacts OR zip `build/`)
5. Publish to store(s)

## Communication
No formal Code of Conduct included (per project owner choice); be respectful and constructive.

---
Thanks for contributing!
