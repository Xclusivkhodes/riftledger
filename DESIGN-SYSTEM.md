# Riftledger Design System

Riftledger is designed as an architectural **League of Legends coaching desk**—a hairline-ruled draft ledger inspired by precision tools (Linear, Vercel) and broadcast draft tables rather than generic SaaS card dashboards.

## 1. Color Tokens (`src/styles/tokens.css`)

Strict neutral canvases in both light and dark modes with zero brand-tinted backgrounds, zero default SaaS blue, and zero decorative patterns.

| Token | Light Mode | Dark Mode | Role |
| --- | --- | --- | --- |
| `--bg-canvas` | `#ffffff` | `#0a0a0a` | Primary page canvas |
| `--bg-subtle` | `#f7f7f6` | `#111111` | Recessed ban/pick slots, table row hover |
| `--bg-surface` | `#f2f2f0` | `#161616` | Bar tracks, avatar frames, skeletons |
| `--border` | `#e5e5e2` | `#222222` | Primary 1px structural hairlines |
| `--border-subtle` | `#ededeb` | `#1a1a1a` | Row dividers and secondary column rules |
| `--text-primary` | `#111110` | `#f4f4f2` | Primary ink, wordmark, headings |
| `--text-secondary` | `#52524e` | `#a1a19b` | Supporting copy, champion names, summaries |
| `--text-muted` | `#7c7c76` | `#6e6e68` | Metadata, column headers, empty labels |
| `--ink` | `#111110` | `#f4f4f2` | High-contrast monochrome primary CTA & chart bars |

### Restrained Domain Semantics (Thin Rules, Dots & Text Only)
- **Blue Side (`--blue-side`):** `#1d5c9e` / `#679fd9` — 2px column header rule, active B1–B5 pick indicator, Blue WR.
- **Red Side (`--red-side`):** `#b6362e` / `#dc6d66` — 2px column header rule, active R1–R5 pick indicator, Red WR.
- **Fearless Lockout (`--fearless`):** `#a35c0a` / `#d89b3c` — burned-champion portrait stamp (`LOCKED G1`), role pressure hairline bar, pinch target callout.
- **Positive / Negative (`--positive` / `--negative`):** `#1d6f42` / `#52b77a` and `#b6362e` / `#dc6d66` — objective deltas, game winners, validation banners.

## 2. Typography & Numerals
- **UI & Display (`--font-sans`):** `Instrument Sans` with clean system fallbacks (`13.5px` base, `-0.025em` tracking on wordmark and stat values).
- **Technical Mono (`--font-mono`):** `JetBrains Mono` with `font-variant-numeric: tabular-nums` on draft step counters (`01/20 · P1`), slot codes (`B1–B5`, `R1–R5`), patch versions, series scores, and table metrics.

## 3. Structural Principles & Components
- **Hairlines over boxes:** Sections are separated by 1px horizontal and vertical rules (`.draft-desk`, `.stat-ledger`, `.split-two`, `.pressure-ledger`) instead of nested rounded cards.
- **No pill clouds or decorative garnish:** Navigation uses flush underline tabs (`.nav-tab`); status uses 6px dots (`.side-dot`) + plain text; no sparkle icons or badge clutter.
- **Portrait-first champion pool (`.champ-tile`):** Official Riot Data Dragon square portraits (`aspect-ratio: 1`, `2px` radius) with clean bottom stamps for Fearless lockouts (`LOCKED G1`) and in-draft picks.
- **Required UI States:**
  - **Loading:** `.skeleton-wrap` / `.skeleton-line` while verifying dataset integrity and checking live Riot Data Dragon version metadata.
  - **Empty:** `.state-box` with one-click `Clear Filters` recovery.
  - **Error:** Left-ruled `.error-banner` (`role="alert"`) with field-level diagnostics on malformed scrim JSON paste or `.json` file upload.

## 4. Theme & Responsiveness
- Defaults to `prefers-color-scheme` via an inline pre-paint script in `index.html` (zero theme flash), with a persistent 3-state header toggle (`System` → `Dark` → `Light`).
- **Desktop (`1440px`):** 3-column hairline Draft Desk (`276px | 1fr | 276px`), 4-column stat ledger, 5-column Fearless pressure ledger.
- **Tablet (`≤1180px`):** Compact `236px` side columns.
- **Mobile (`≤960px` / `≤520px`):** Two-row hairline header (wordmark + theme on row 1, full-width underline tabs on row 2), collapsed-by-default Coaching Brief so the Draft Desk opens immediately, 4-column portrait grid, zero horizontal overflow.
