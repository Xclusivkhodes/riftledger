# Riftledger Design System

Riftledger uses a restrained, neutral, high-density design system built for coaching desks. All tokens live in `src/styles/tokens.css` and all primitives in `src/styles/global.css`.

## 1. Color Tokens (Neutral Default)

Page backgrounds stay strictly neutral in both themes—no brand-tinted canvases or decorative patterns.

| Token | Light Mode | Dark Mode | Usage |
| --- | --- | --- | --- |
| `--bg-canvas` | `#ffffff` | `#0a0a0a` | Page background |
| `--bg-surface` | `#f8f9fa` | `#111113` | Panel & card surfaces |
| `--bg-surface-elevated` | `#ffffff` | `#141417` | Interactive slots, inputs, active tabs |
| `--bg-surface-muted` | `#f4f4f5` | `#18181b` | Table headers, meter tracks, empty ban slots |
| `--border-subtle` | `#e4e4e7` | `#27272a` | 1px hairline borders |
| `--text-primary` | `#09090b` | `#fafafa` | Headings, champion names, KPI values |
| `--text-secondary` | `#52525b` | `#a1a1aa` | Body copy, tactical directives |
| `--text-muted` | `#71717a` | `#71717a` | Labels, metadata, timestamps |

### Semantic Accents
- **Brand Accent (`--accent`):** `#2563eb` (light) / `#3b82f6` (dark) — primary buttons, active focus rings, active game pills.
- **Blue Side (`--blue-side`):** `#2563eb` / `#60a5fa` — Blue draft header border, B1–B5 turn highlight, Blue win rate.
- **Red Side (`--red-side`):** `#dc2626` / `#f87171` — Red draft header border, R1–R5 turn highlight, Red win rate.
- **Fearless Lockout (`--fearless`):** `#b45309` / `#fbbf24` — burned-champion badges (`LOCKED · G1`), role pressure bars, pinch warnings.
- **Positive (`--success`):** `#15803d` / `#4ade80` — game winner badges, high win-rate pills.

## 2. Typography & Numerals
- **UI Sans:** `Inter`, system UI fallback, `14px` base body, tight `-0.02em` tracking on KPI values and brand mark.
- **Tabular Numerals (`.tabular`):** `font-variant-numeric: tabular-nums` on every win rate, objective average, series score, game duration, and draft step counter so columns never jitter.

## 3. Components & States
- **Primitives:** `.panel`, `.panel-header`, `.btn` (`.btn-primary`, `.btn-blue`, `.btn-red`, `.btn-sm`), `.badge`, `.select`, `.input`, `.data-table`.
- **Champion Avatar (`ChampionAvatar`):** Official Riot Data Dragon square icon with deterministic monogram fallback if offline.
- **Required UI States:**
  - **Loading:** Animated `.skeleton-line` blocks triggered on data re-sync.
  - **Empty:** Centered `.state-box` with one-click filter reset when champion search/filters match zero results or a team has zero games.
  - **Error:** Accessible `role="alert"` `.error-banner` with exact field/index diagnostics on malformed scrim JSON import.

## 4. Theme & Responsiveness
- Defaults to `prefers-color-scheme` via an inline pre-paint script in `index.html` (zero flash of unstyled theme), with a persistent 3-state header toggle (`System` → `Dark` → `Light`).
- Breakpoints: Desktop (`1440px` 3-column draft board), Tablet (`≤1180px` compact side columns), Mobile (`≤920px` / `≤520px` single-column stack with full-width nav tabs and zero horizontal overflow).
