# ThunderAI - Claude Code Guide

## Project Overview
ThunderAI is a **Thunderbird WebExtension (Manifest V2)** that integrates multiple AI providers (ChatGPT Web, OpenAI API, Google Gemini, Claude/Anthropic, Ollama, and OpenAI-compatible APIs) directly into the Thunderbird email client.

- **Extension ID:** `thunderai@micz.it`
- **Min Thunderbird:** 140.0+
- **Language:** Plain ES6+ JavaScript modules — no build tools, no transpilation; npm only for development tooling (the test suite), never for shipped code
- **License:** GPLv3

## Key Rules

1. **Localization:** Modify ONLY `_locales/en/messages.json`. All other locale files are managed via Weblate — never touch them. The one exception: when the maintainer explicitly asks for it, the `translate-locales` skill (`.claude/skills/translate-locales/`) translates the locales listed in `LANG_AUTO.md`, writing them only through its script (see "Automatic Translation" in `claude-spec/06-localization.md`).
2. **`LANG.md` is the release packaging allowlist, not a locale inventory.** It lists only the translations complete enough to ship, and is therefore a *deliberately partial* subset of `_locales/` — locales below the release bar are omitted on purpose. It is maintained by hand: add a locale when its translation is approved for release. Do not "fix" it to match `_locales/`.
3. **No build system:** There is no bundler or compiler. All JS files are plain ES6 modules loaded directly by the browser engine. **npm is allowed for development tooling only** (today, all pinned in the root `package.json`: jsdom for upstream's DOM tests, fake-indexeddb, the in-memory IndexedDB of every test context, and this fork's Vitest, `@vitest/coverage-v8` and happy-dom). It is never used for shipped code, and **no runtime code may import anything from `node_modules`**. Adding a dev dependency is a deliberate decision: pin it to an exact version and commit `package-lock.json`.
4. **Module imports:** Use relative paths with `.js` extension (e.g., `import { foo } from '../js/mzta-utils.js'`). When importing more than one name from the same file, put each name on its own line (4-space indent, no trailing comma) instead of listing them on a single line:
   ```js
   import {
       buildSendIcon,
       buildStopIcon,
   } from './svgIcons.js';
   ```
5. **Placeholder format:** Placeholders in prompt text use the `{%placeholder_id%}` syntax (e.g., `{%mail_text_body_or_selected%}`).
6. **Tests:** ThunderAI has an automated suite in `tests/` (Node's built-in runner). Today it covers the enterprise managed configuration, the static consistency of the locales and the preferences, the prompt and placeholder systems, the API integrations, the one-time storage migrations run at startup, the settings pages with no policy (the options page, the six feature settings pages, the three prompt management pages, the storage management page, the setup wizard, the welcome page and the popup), the API chat window with its diff picker, what the add-on reads from a mail and writes into it with the message-display panels, and what the background does on its own (special commands, the automatic processing of incoming mail, batches and their cancellation, the per-message storage, the preference snapshot and the menus), and ChatGPT Web (the page loader, the pre-script the background injects, the model verification and its extended check option); it is designed to extend to the whole of ThunderAI, one area at a time: a generic core (`tests/helpers/core/`: loader, browser mock, DOM harness, known-issue mechanism) that never names an area, and per area its own files — level-1 tests in `tests/<area>/`, DOM tests in the shared `tests/dom/<page>/` with the area as a file-name prefix, fixtures in `tests/fixtures/<area>/`, a plugin in `tests/helpers/plugins/<area>.mjs` (its modules, background state and background answers), known issues in `tests/helpers/known-issues/<area>.mjs` — so an area never edits shared files. Two levels: **level 1** (`*.test.mjs`, the modules, Node 22+) runs with `node --test "tests/**/*.test.mjs"` and never loads a page (nothing it imports may reach jsdom); the **DOM tests** (`tests/dom/<page>/*.dom.mjs`) load the pages in jsdom. Both need `npm ci` (fake-indexeddb for level 1, jsdom too for the DOM tests), and `npm test` runs both. Run from the repo root, and extend it when changing anything an area covers — today `claude-spec/08-managed-configuration.md` and its topic files `08a`–`08c` (see `tests/README.md` and `tests/managed/README.md`), and `claude-spec/05-options.md` / `06-localization.md` through the `static` area, which scans the tree and so covers new code by itself (see `tests/static/README.md`), and `claude-spec/02-prompts.md` / `03-placeholders.md` through the `prompts` area (see `tests/prompts/README.md`), and `claude-spec/04-api-integrations.md` through the `api` area (see `tests/api/README.md`), and the page sections of `claude-spec/05-options.md` (with the prompt management pages and the popup of `02-prompts.md` / `03-placeholders.md`) through the `ui` area (DOM files `tests/dom/<page>/ui-*.dom.mjs`, see `tests/ui/README.md`), and the API chat window of `claude-spec/01-architecture.md` / `04-api-integrations.md` with the diff picker of `07-diff-picker.md` through the `webchat` area (DOM files `tests/dom/webchat/webchat-*.dom.mjs`, see `tests/webchat/README.md`), and the storage migrations of `claude-spec/05-options.md` / `01-architecture.md` (with their steps in `02-prompts.md` / `04-api-integrations.md`) through the `migration` area, which runs the startup sequence cut out of `mzta-background.js` (see `tests/migration/README.md`), and what the add-on reads from a mail and writes into it (the compose and body extractions, the newline contracts and the insertion of `01-architecture.md` / `03-placeholders.md` / `07-diff-picker.md`) with the message-display panels and their sanitizer through the `compose` area (DOM files `tests/dom/compose/compose-*.dom.mjs`, documents opened with `openDocument()`, see `tests/compose/README.md`), and what the background does with no page open (the data flows, "In-flight jobs", "Batch cancellation", "Background Preference Snapshot and Menu Invalidation" and "Per-Message Data Storage" of `claude-spec/01-architecture.md`, the menus of `02-prompts.md`, the special commands of `04-api-integrations.md`) through the `background` area, level 1 only, which runs the background's own code cut out of `mzta-background.js` (see `tests/background/README.md`), and the ChatGPT Web loader and the "Model verification" (`checkGPTModel()`, with the pre-script that carries its option) of `claude-spec/04-api-integrations.md` with that option in `05-options.md` through the `chatgptweb` area (level 1 for the loader and the pre-script cut out of `mzta-background.js`, DOM files `tests/dom/<page>/chatgptweb-*.dom.mjs`, the ChatGPT page in `tests/dom/chatgpt/` run in jsdom on a controlled clock, see `tests/chatgptweb/README.md`). Everything else is still tested manually in Thunderbird, and so is how the UI looks. **Manual testing in this fork happens only in a throwaway Thunderbird profile, never the maintainer's real one:** removing a temporary add-on (about:debugging → Remove) is an uninstall of `thunderai@micz.it`, and Thunderbird then deletes all of its storage.local and storage.sync data (settings, API keys, custom prompts) even when an installed copy sits underneath — reproduced 2026-11-01 (it wiped the maintainer's setup). Never instruct the maintainer to load a temporary add-on, or install a dev build, on their real profile; prefer an automated headless run in a profile under the scratch folder (`thunderbird --headless --new-instance --profile <dir>`, Marionette with `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`). Tests are written from the spec: a failing test is a potential bug to report, never a reason to bend the source. Until it is fixed it runs as a node:test TODO with its reason in the area's `tests/helpers/known-issues/<area>.mjs` (through `knownTest()`), and fails the run once it passes: then remove the entry. Never modify shipped source just to make it testable. `tests/`, `package.json`, `package-lock.json` and `node_modules/` are excluded from the XPI by the packaging script (`create_xpi_from_folder.bat`, outside this repository).
   **This fork's own suite** sits beside it: a Vitest harness for the fork's features (prompt-injection guard, structured outputs, `{%mail_raw_source%}`, `dont_send_body`, the panel sanitizer cases, safe alert HTML, the spam badge layout, the API clients' request bodies with `fetch` mocked) — files in `test/`, config in `vitest.config.mjs`, DOM-level tests opt into happy-dom per file. Commands: `npm test` runs both suites (upstream's first, then the fork's); `npm run test:upstream` / `npm run test:fork` run one; `npm run coverage` is the fork suite with coverage. Upstream's suite runs with the fork's defaults on (prompt-injection guard, structured outputs) and is edited to the fork's expectations where a fork feature intentionally changes what it asserts; every such edit is minimal and marked `fork:` (`grep -rn 'fork:' tests/`), and guard-aware prompt assertions go through `tests/helpers/fork-guard.mjs` so upstream's fixture files stay untouched. A failing upstream test is first treated as a possible fork bug; only an intended divergence becomes a `fork:` edit. On an upstream sync, keep upstream's change and re-apply the marked fork line. See DECISIONS.md. In this fork the XPI is built by `package.py` / `package.ps1` (see Packaging below), which exclude `test/`, `tests/`, `node_modules/` and the package manifests.
7. **Settings defaults:** All new preferences must be added to `options/mzta-options-default.js` in `prefs_default`. Every one becomes policy-settable; if its type does not express its domain (a select's values, a number range other than non-negative integer, a format), give it an entry in `PREF_ENUMS` / `PREF_NUMBER_RANGES` or a rule in `prefValueProblem()` (`js/mzta-managed.js`). A new per-provider field in `integration_options_config` becomes policy-settable automatically, both as a global preference and as a field of the `_special_prompts_connection` policy key (the per-feature connection). What still has to be checked by hand:
   - a content rule in `connectionFieldProblem()` (`js/mzta-managed.js`) if its type alone does not make a value usable (URL, number in a string, JSON, enumeration);
   - the `*_api_key` name for a secret;
   - the `${modelId_prefix}${integration}_${key}` input id in the connection panel.

   See "Adding a policy-settable preference" in `claude-spec/08-managed-configuration.md`.
8. **Keep spec files up to date:** When making code changes that affect a subsystem described in claude-spec/, update the relevant spec file to reflect the new behavior. Read the spec before modifying, update it after.
9. **Never show the full diff in chat.** When finishing a task, do not paste the complete diff (or whole rewritten files) into the final message. Summarize what changed — files touched with clickable links, and a short description per change — and let the maintainer inspect the actual diff in the editor or via git. Short snippets are fine only when needed to explain a specific decision.

## Data flow

User triggers a prompt → `popup/mzta-popup.js` → `browser.runtime.sendMessage` → `mzta-background.js` → `openChatGPT()` dispatches to one of two paths:
1. **Interactive path** (all API types except ChatGPT Web): opens `api_webchat/index.html` as a popup window; `controller.js` spins up the matching Web Worker from `js/workers/`; the webchat sends the result back via `browser.tabs.sendMessage`.
2. **ChatGPT Web path**: opens chatgpt.com as a popup window and injects `js/mzta-chatgpt.js` via `browser.tabs.executeScript`.

**Background-only API calls** (auto-tag, spam filter, summarize): `mzta_specialCommand` (`js/mzta-special-commands.js`) spins up a Worker directly in the background page — no popup window.

## Directory Map

```
/
├── mzta-background.js      # Background script (main entry point)
├── mzta-background.html    # Loads the background script
├── manifest.json           # Extension manifest
├── js/                     # Core modules
│   ├── api/                # AI API integration modules
│   ├── workers/            # Web Workers (one per API provider)
│   ├── lib/                # Third-party and shared code: diff.js (classic, third-party), mzta-html-lines.js (classic: the rich-text layer's DOM projection), idb.js (ES module, third-party: the IndexedDB wrapper of mzta-storage.js)
│   └── mzta-*.js           # Core utilities, menus, prompts, placeholders
├── options/                # Settings UI
│   ├── mzta-options.html/.js/.css
│   ├── mzta-options-default.js   # ALL default preference values
│   └── mzta-release-notes.html
├── pages/                  # Feature-specific settings pages
│   ├── addtags/
│   ├── customprompts/
│   ├── customdataplaceholders/
│   ├── get-calendar-event/
│   ├── get-task/
│   ├── menu_order/         # Drag-and-drop reorder + visibility for popup/context menus
│   ├── spamfilter/
│   ├── storage/            # Storage management: saved spam reports, summaries, translations (overview, retention rules, deletions, orphan scan)
│   ├── summarize/
│   ├── translate/
│   ├── onboarding/
│   ├── setup-wizard/       # First-run guided connection setup
│   └── _lib/               # Shared libraries used by pages
├── popup/                  # Popup menu (shown on toolbar click)
│   └── mzta-popup.html/.js/.css
├── _locales/               # Localization
│   ├── en/messages.json    # ← ONLY THIS FILE is edited directly
│   └── [all other languages managed by Weblate — see `_locales/` for the current set]
├── images/                 # Icons and graphical assets
├── api_webchat/            # Web chat API interface
├── test/                   # This fork's Vitest suite (fork features; see rule 6)
├── tests/                  # Upstream's test suite (node:test), never packaged, one area at a time (see tests/README.md)
│   ├── helpers/core/       # Generic harness (loader, mock, DOM harness: openPage(), openDocument()); areas plug in via helpers/plugins/<area>.mjs
│   ├── helpers/known-issues/  # One file per area: its known issues (TODO tests)
│   ├── <area>/             # managed, static, prompts, api, ui, webchat, migration, compose, background, chatgptweb: README, level-1 tests, helpers
│   ├── fixtures/<area>/    # An area's fixtures (the managed ones sit at the top of fixtures/)
│   └── dom/<page>/         # DOM tests in jsdom, shared by every area: <area>-NN-<scenario>.dom.mjs
└── package.json            # Dev tooling only (jsdom, fake-indexeddb, npm test), never packaged
```

## Fork & branch model

This is a fork: `origin` = `ggrace519/ThunderAI`, `upstream` = `micz/ThunderAI` (push disabled locally).

- `develop` is the integration branch and the PR target; `main` only receives promotion PRs from `develop`.
- `.github/workflows/promote.yml` (caller of the shared `ggrace519/.github` promote workflow, pinned to a release SHA) opens and refreshes the `develop` → `main` promotion PR after `CI` (`.github/workflows/test.yml`) passes on a `develop` push. An open promotion PR is not approval: merge it only when the maintainer says so, as a merge commit, never a squash.
- Upstream syncs land as a merge (never a rebase) of `upstream/main` on a `chore/merge-upstream-<version>` branch, PR'd into `develop`.
- Upstream's `CLAUDE.md` carries maintainer rules that do not apply here (never commit, never run the full test suite, edit only `options/mzta-release-notes.html`); they are dropped from this file on purpose — drop them again if an upstream sync brings them back.
- Fork changes are logged in `FORK_CHANGELOG.md`. `CHANGELOG.md` is upstream's release notes and is left untouched.
- Releases are named `<upstream version>-fork.<n>` (e.g. `5.1.1-fork.1`, tag `v5.1.1-fork.1`) and ship with manifest version `<upstream version>.<n>` (`5.1.1.1`); a plain 3-part manifest version means no fork release is prepared. Release flow, all automated (`.github/scripts/fork-release.mjs`, unit-tested in `test/fork-release.test.js`): whenever CI passes on a `develop` push and `[Unreleased]` has entries, **prepare-release** rolls them into the next fork version, sets the manifest version, and opens or refreshes the `docs/release-<version>` PR into `develop` → the maintainer merges it when a release is wanted, then the promotion PR → **release.yml** tags `main` and publishes the GitHub release with `thunderai-<version>.xpi`, its `.sha256` and `updates.json`. A promotion without a prepared version releases nothing. Don't roll the changelog or tag by hand, and never ask the maintainer to run a command for a release: every step is a PR merge in GitHub.
- **Own update channel:** `manifest.json` sets `browser_specific_settings.gecko.update_url` to `https://github.com/ggrace519/ThunderAI/releases/latest/download/updates.json`, which takes fork installs off the Thunderbird add-on site's update channel (same add-on ID as upstream). Never remove it. On an upstream sync that conflicts on `"version"`, take upstream's 3-part version; the next prepare-release sets the fork part. See DECISIONS.md "Fork release channel".

## Packaging

`package.ps1` (Windows) or `package.py` zips the sources into `thunderai.xpi`; `manifest.json` must sit at the ZIP root. See `PACKAGING.md`. The release workflow builds the published XPI with `package.py`.

## Spec Files

For detailed documentation see [`claude-spec/`](claude-spec/):

- [01-architecture.md](claude-spec/01-architecture.md) — Module structure and data flow
- [02-prompts.md](claude-spec/02-prompts.md) — Prompt system (types, actions, properties)
- [03-placeholders.md](claude-spec/03-placeholders.md) — Placeholder system
- [04-api-integrations.md](claude-spec/04-api-integrations.md) — AI provider integrations
- [05-options.md](claude-spec/05-options.md) — Settings and preferences system
- [06-localization.md](claude-spec/06-localization.md) — i18n rules and workflow
- [07-diff-picker.md](claude-spec/07-diff-picker.md) — Interactive change picker for proofreading (hunk model, compose invariant)
- [08-managed-configuration.md](claude-spec/08-managed-configuration.md) — Enterprise policy: resolution order, write guard, hydration, validation, lock convention, testing
  - [08a-managed-prompts.md](claude-spec/08a-managed-prompts.md) — restrictions, org prompts, enforced special prompt texts
  - [08b-managed-connections.md](claude-spec/08b-managed-connections.md) — policy values on the connection panels, enforced per-feature connections, account lists
  - [08c-managed-ui.md](claude-spec/08c-managed-ui.md) — how the settings pages present the policy (`pages/_lib/managed-ui.js`)
- [09-ai-processing.md](claude-spec/09-ai-processing.md) — Async companion hook contract and lifecycle
- [99-thunderbird-team-spec.md](claude-spec/99-thunderbird-team-spec.md) — Thunderbird WebExtensions development guidelines (API usage, experiments, review requirements)
