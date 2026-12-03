# Argus – Design Scanner

*Formerly SiteScanner. Updating from SiteScanner keeps your scans, reports, settings and site sign-ins; saved AI keys need entering again once.*

A desktop app for Mac and Windows. Paste any website address, drop in your own web files (a `.zip` of a site or `.html` files), or drop **images and PDFs** (posts, banners, posters, slides, brochures), and get:

1. **Design mistakes**, found by a real browser at **Desktop 1440**, **iPad 820** and **Phone 390**. Each mistake is marked on the live page. You can preview a fix, then resolve it, ignore it, or ask the AI for a better fix.
2. **UX/UI redesign advice**: a prioritised review with quick wins, redesign ideas per section, accessibility notes and conversion insights. It also includes a **regulation check** showing which requirements (WCAG 2.2, EN 301 549, Section 508 and anything else you add) the page fails, puts at risk or passes. Every recommendation names the knowledge source it comes from.

---

## Install and build

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install      # downloads Electron and the libraries
npm start        # runs the app
npm run dist     # builds the installers into dist/
```

`npm run dist` builds what your computer can make:

| You run it on | You get |
|---|---|
| macOS | Mac `.dmg` (Apple Silicon and Intel) **and** the Windows installer (`.exe`) |
| Windows | Windows installer (`.exe`). Apple only allows a Mac `.dmg` to be built on a Mac. |
| Linux | Windows installer and a Linux AppImage |

**Both installers from any machine:** push the repository to GitHub and run the **Build installers** workflow (Actions tab, or push a tag like `v1.0.0`). It builds the `.dmg` on a GitHub Mac runner (Intel, which still builds for Apple Silicon too) and the `.exe` on a Windows runner, and attaches both to the run. When you start it by hand you can pick all, mac or windows.

Building Windows on a Mac usually works out of the box. If electron-builder asks for Wine, install it (`brew install --cask wine-stable`) or use the GitHub workflow.

**Unsigned builds.** The installers are not code-signed, so the first time you open them:
- **Mac:** the app has a basic (ad-hoc) signature but no Apple Developer ID. The first time, open it, then go to System Settings → Privacy & Security and press **Open Anyway**. If macOS says the app "is damaged", run `xattr -cr /Applications/Argus.app` in Terminal and open it again. To sign and notarise properly, set `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID`, remove `"identity": "-"` from package.json and run `npm run dist` ([electron-builder docs](https://www.electron.build/code-signing)).
- **Windows:** SmartScreen shows "Windows protected your PC" → More info → Run anyway.

### Releases and in-app updates

To publish a release, set the new version in package.json and push it, then either:
- run **Actions → Build installers** with **Publish a GitHub Release** ticked (it creates the tag `v` + version), or
- push a tag yourself: `git tag v1.2.0 && git push origin v1.2.0`.

The **Build installers** workflow builds both installers and publishes them as a GitHub Release on this repository. The app checks that release when it starts (Settings → Updates → "Check for updates when the app opens") or when you press **Check now**. On **Download and install** it saves the right installer for the computer to Downloads, then:
- **Windows** runs the new installer silently into the same folder and starts the new version;
- **Mac** unpacks the new app from the release's `.zip`, swaps it in place once Argus has quit and opens it again (from 1.1.2 on). This needs Argus to be in a folder you can write to, such as Applications; otherwise it shows the new app in Finder to drag in.

The updater only works while the repository is public, because it reads releases without a GitHub key.

`npm test` runs the checks for scoring, exports, knowledge passages and local-file handling.

---

## Using it

**Welcome screen.** The first time Argus opens it shows what each feature does: Websites, Design files and Ask Argus, plus brand guidelines, optional AI and the research the checks are based on. Click the Argus logo at the top of the sidebar to see it again.

**Tutorials.** Each feature has a 5-step tour that highlights the real buttons: Getting around, Check a website, Check images and PDFs, Ask Argus and Use your brand guidelines. Start one with **How it works** at the top of a screen, or from **Settings → Tutorials and help**. After an update, a short **What's new** appears. Switch off **Show tips and tutorials** to hide the How it works buttons and the What's new window; the tours stay available in Settings.

**Brand guidelines.** In **Knowledge sources**, press **Upload a file** to add your brand guide or any design rules (PDF, .txt or .md), or add a link. Switch on **Brand guidelines** for the sources your designs must follow. Every AI check then gets those first and reports what doesn't follow them as **Off-brand**, citing the guideline. Ask Argus understands requests like "does this follow our brand guidelines?".

**Home** is a dashboard: choose what to scan (a website or design files), see a scan's progress, your average design score, open and fixed mistakes, your latest website scans and design file checks, which mistake groups need attention, and the status of the AI key, knowledge sources and updates.

**Ask Argus** (its own sidebar item, and a chat on Home, Websites and Design files) runs a focused scan. Use the **+** button in the message box to attach a link, images or PDFs, or website files, then say what you want checked. Say what you want checked in plain words, for example "only typos and words left alone on the last line" or "are all the images sharp?". Argus answers with a plan: the automatic checks it keeps and what the AI will look for. Everything else is left out of the results. With an AI key, Claude writes the plan and checks things the automatic checks can't measure (typos, spacing, alignment, capitalisation, image quality); typos on websites are marked on the exact words. Without a key, keyword rules pick the automatic checks.

**Websites** (second button in the sidebar). Paste a URL and press **Scan site**, or drop a `.zip` / `.html` files, images or PDFs onto the box (or press **Choose files**). Choose the screen sizes and how many same-site pages to crawl (default 20). While a scan runs, a bar shows how far it has got as a percentage; **Show details** opens the step-by-step log.

**Design files** (second button in the sidebar) is for images and PDFs, kept apart from website scans. Drop PNG, JPEG, WebP, GIF, AVIF, BMP or SVG files, PDFs, or a `.zip` of them. Each image and each PDF page is checked and shown with numbered marks, like a web page. TIFF, HEIC, PSD, Figma and Sketch files aren't read directly; export them as PNG, JPEG or PDF first.

**Sites that need a login** (staging, dashboards): Settings → Browser sign-ins → **Sign in to a site**. A window opens. Sign in, then close it. The scanner keeps that session for later scans and for the live preview. **Clear saved sign-ins** signs out of everything.

**Scan results.** Switch between **This page** and **All pages**: All pages lists every page with its mistakes; click a page or a mistake to go straight there. The page list in the preview shows each page's open count, and ‹ › (or the arrow keys) step through pages. Filter the mistakes by search, group, type, who found them and order.

**Scan results.** Score cards along the top: click one to filter by group. On the left is the list of mistakes, filtered to Open, Resolved, Ignored or All. On the right is the page, either live or as a screenshot, with numbered marks. Click a mistake to:
- **Preview fix**: the CSS is injected into the live page with `webContents.insertCSS`, so you see the result straight away. You can edit the CSS first.
- **Resolve**: keeps the fix, and your edit, for the CSS export.
- **Ignore**: hides it and stops it counting against the score.
- **Ask AI**: sends that one mistake, a screenshot crop and the element's markup to Claude for a better fix.

Your decisions are saved per site and carry over to the next scan of that site.

**AI review.** Pick the page and press **Run review**. Claude gets the desktop and phone screenshots, the scan findings, the page outline (headings, navigation, calls to action, forms) and the most relevant passages from your knowledge sources. The answer comes back as structured cards: score, top priorities with impact, effort, source and fix, a regulation check, redesign ideas, accessibility notes and conversion insights.

**Knowledge sources.** The app starts with the 12 links you provided (EN 301 549 v3.2.1 and v4.1.1, WCAG 2.2, AccessibleEU, WCAG 2.2 made easy, two Section 508 guides, three ISO 9241-210 documents, the UI/UX design library repo and the Fabric Eleven ebook list). These 12 are **built in**: they always stay in the list and can't be removed. On first start the app fetches them in the background. You can add your own web pages, PDFs or GitHub repos, and remove those any time:
- web pages are opened in a hidden browser and stripped of menus, footers and cookie banners;
- PDFs are read to text;
- GitHub repos use their README.

The text is cached in the app's data folder. For each review, only the passages that match the page's problems are sent, which keeps cost down.

**Settings.** Besides the AI provider, scan defaults and browser sign-ins:
- **General:** open Argus when you log in, a system notification when a scan finishes, and whether the app opens on Home or your last scan;
- **Appearance:** Light, Dark, or System (follows your Mac or Windows setting);
- **Updates:** see above;
- **Data and storage:** how much space scans, imported files, knowledge sources and reports use, plus Open folder, Delete scans older than 30 days, Clear imported files and Clear cached sources (your API keys and fix decisions are never touched);
- **About:** version, links to this repository, release notes and reporting a problem.

**Reports.** Export the open scan as:
- **CSS**: your resolved fixes, with screen-size-specific ones wrapped in media queries;
- **Markdown**: findings, scores, and the AI review with its regulation check;
- **HTML**: a self-contained report with screenshots, numbered marks and the review, ready to email.

---

## AI sign-in options

Settings → AI provider. Pick one, and change the model for each provider whenever you like. The default is `claude-sonnet-5-5`.

| Option | What you need | Notes |
|---|---|---|
| **Anthropic API key** | A key from [console.anthropic.com](https://console.anthropic.com/settings/keys) | Simplest. Billed by Anthropic per use. |
| **Amazon Bedrock** | AWS region, plus an access key and secret (or leave them empty to use your AWS profile / SSO) | Model ID default `global.anthropic.claude-sonnet-5-5`. Check the exact ID in your Bedrock console. |
| **Google Cloud Vertex AI** | Project ID, region (default `global`), and a service-account JSON key, or nothing if you've run `gcloud auth application-default login` | Claude must be enabled in Vertex AI Model Garden for the project. |
| **Microsoft Foundry** | Your Foundry resource name (or full endpoint URL) and API key | The model field is your **deployment name** (by default the same as the model ID). |
| **Copy report to Claude** | Nothing | Builds the full prompt and screenshots. The prompt goes to your clipboard and a folder of images opens. Paste into a Claude chat and drag the images in. No key and no API cost. |

There is no "Sign in with Claude account". Anthropic doesn't allow other apps to use Claude.ai logins or plan credentials, so the app uses an API key, your cloud account, or the copy option.

All keys and credentials are encrypted with Electron `safeStorage`: Keychain on Mac, DPAPI on Windows. Settings only ever shows a masked hint. **Test connection** makes a tiny call to check that everything works.

---

## Costs

Scanning is free: it runs locally in the app's own Chromium. Only the AI features cost money, and only with the four API providers.

At Anthropic API list prices for **Claude Sonnet 5.5** (US$2 per million input tokens, US$10 per million output tokens):

| Action | Roughly sent / returned | Approximate cost |
|---|---|---|
| AI review of one page | 15–25k tokens in (screenshots, findings, outline, knowledge passages), 2–4k tokens out | **about 5–10 US cents** |
| Ask AI for one fix | 2–4k in, under 1k out | **under 1 cent** |
| AI design check of one image or PDF page | 3–6k in, under 1.5k out | **about 2–4 US cents** |
| Test connection | a few tokens | negligible |

**Claude Opus 5.5** costs about twice as much ($4 / $20). **Claude Haiku 5.5** costs a fraction of that. Bedrock, Vertex AI and Foundry bill through your cloud account at their own rates, so check your provider's pricing page. Each review shows the tokens it used. Prices change, so see [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) for current rates.

---

## What the scanner checks

The engine is in `src/engine/checks.js` and runs inside each page. It has no site-specific selectors. The hero is the first large block at the top of the main content (the one holding the `h1`). Closed menus, drawers, off-canvas panels and collapsed sections are skipped because they're hidden, whatever their class names.

| Group | Checks |
|---|---|
| Layout | page wider than the screen, text off-screen, text clipped by its box, text against the screen edge (phone/iPad), overlapping text, content stuck faded mid-screen, empty boxes |
| Text | low contrast (WCAG AA 4.5:1 / 3:1), tiny text (under 11px), long reading lines (over about 95 characters), a lone word on a heading's last line, hero paragraph over 2 lines on desktop |
| Touch | tap targets under about 44px on phone and iPad (links inside running text excepted) |
| Images and links | broken images, stretched images, missing alt text, broken same-site links (checked with your signed-in session) |
| Icons | off-centre in their badge, artwork off-centre, not level with their text, size or position mismatch within a set |

**Images and PDFs** (`src/engine/files.js`, in the scanner's hidden window; PDFs are read with the pdf.js that comes with pdf-parse):

| File | Checks |
|---|---|
| Images | content that comes close to the edge without touching it (on plain backgrounds), resolution under 1080 px on the long side, files over 5 MB |
| PDF pages | low-contrast text (measured from the rendered page against WCAG 4.5:1 / 3:1), text under 6.5 pt, text within 5 mm of the page edge, overlapping text, very long lines, images placed below 150 dpi, pages that differ in size from page 1 |
| AI design check (optional) | alignment, spacing, visual hierarchy, spelling and typos, inconsistent styles, cut-off or blurry elements. Each finding has a box on the picture, a fix and a source. Runs on up to 20 pages per scan with your AI provider; turn it off or change the limit in Settings → Scan defaults |

Each page gets a score from 100 down, weighted by how much each mistake hurts. The overall score is the average across pages. Resolved and ignored mistakes don't count.

---

## Where things are saved

Everything stays on your computer, in the app's data folder:
- Mac: `~/Library/Application Support/Argus/`
- Windows: `%APPDATA%\Argus\`

```
settings.json          provider, models, scan defaults
secrets.json           encrypted keys
sites/<site>/          scans, screenshots, AI reviews, your fix decisions (fixes.json)
reports/<site>/        CSS, Markdown and HTML exports
knowledge/             cached text of your knowledge sources
local/<id>/            web files you imported for scanning
```

## Project layout

```
src/engine/checks.js     the scan engine (runs in the page)
src/engine/files.js      checks for images and PDF pages
src/main/files.js        scanning images and PDFs, AI design check
src/main/main.js         app window, IPC, dslocal:// and ds:// protocols
src/main/scanner.js      crawl, device emulation, screenshots, link checks
src/main/local.js        importing .zip / .html files, images and PDFs
src/main/issues.js       merging findings, decisions, scores
src/main/knowledge.js    fetching sources, picking passages
src/main/ai.js           Anthropic API, Bedrock, Vertex AI, Foundry, copy-to-Claude
src/main/exporter.js     CSS, Markdown, HTML
src/main/secrets.js      safeStorage
src/main/updater.js      update checks and downloads from GitHub Releases
src/main/storage.js      data usage and clearing
src/renderer/            the screens (plain HTML/CSS/JS, no build step)
```

## Open-source licences

Argus is built on [Electron](https://www.electronjs.org) (MIT, includes Chromium), and uses [pdf-parse](https://www.npmjs.com/package/pdf-parse) (MIT), [adm-zip](https://www.npmjs.com/package/adm-zip) (MIT), the [AWS SDK for JavaScript](https://github.com/aws/aws-sdk-js-v3) (Apache-2.0) and [google-auth-library](https://github.com/googleapis/google-auth-library-nodejs) (Apache-2.0). The settings icon is from [Feather Icons](https://feathericons.com) (MIT). The knowledge sources belong to their publishers. The app only caches their text on your computer.

The regulation check and AI advice are a guide for your design and development team. They are not a legal accessibility audit.
