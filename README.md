# Riftledger — League of Legends Macro Scouting & Fearless Draft Command Desk

**Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 — Category 2 (League of Legends Macro Scouting & Draft Management System)**

- **Live Demo:** https://xclusivkhodes.github.io/riftledger/
- **Repository:** https://github.com/Xclusivkhodes/riftledger
- **Demo Video:** [`docs/demo/riftledger-demo.mp4`](docs/demo/riftledger-demo.mp4)
- **Design System:** [`DESIGN-SYSTEM.md`](DESIGN-SYSTEM.md)
- **License:** MIT ([`LICENSE`](LICENSE))

---

## The Problem, The User, and What Makes Riftledger Stand Out

- **The Problem:** Since Fearless Draft became the competitive standard for Best-of-3 and Best-of-5 League of Legends series, coaching prep broke traditional spreadsheets. Every game burns 10 more champions from the series pool, shifting opponent comfort picks, role depth, and objective priorities between Game 1 and Game 4—often with only minutes between games to adapt.
- **The User:** Head coaches, strategic coaches, analysts, and amateur/collegiate League of Legends teams preparing for Fearless Draft series.
- **What Makes Riftledger Stand Out:** Instead of separating scouting spreadsheets from a generic pick/ban simulator, Riftledger fuses **real 2026 professional match analytics** (400 verified games from Leaguepedia + 173 official champions from Riot Data Dragon) directly into a **series-aware Fearless Draft engine**. As games progress and champions lock out, Riftledger automatically updates the **Draft Plan**, **Priority Target Bans**, **Role Pinch Risk**, and **Step-by-Step Recommendations**—and lets coaches replay or fork 126 real 2026 pro series (including Worlds 2026) or import their own custom scrim JSON.

---

## JetBrains Tools Used (Truthful Disclosure)

- **JetBrains IntelliJ IDEA 2025.3** (`Build #IU-253.28294.334`, JetBrains Runtime OpenJDK 21.0.8) was installed and run directly on the Linux build machine:
  1. **JetBrains Command-Line Formatter (`bin/format.sh`):** Scanned all 16 TypeScript, TSX, and CSS source/test files across `src/` and `tests/`.
  2. **JetBrains Static Code Inspector (`bin/inspect.sh`):** Executed IntelliJ IDEA's full inspection engine against `src/` (`-d src -format json -v1`), reporting 0 annotator/JSON/HTML/syntax errors and saving the authentic inspection output to [`docs/jetbrains-inspections/SpellCheckingInspection.json`](docs/jetbrains-inspections/SpellCheckingInspection.json).
- **Honest note on `.idea/`:** Because this build ran in a headless Linux environment without an interactive JetBrains GUI license sign-in, IntelliJ IDEA did not generate a `.idea/` folder automatically. Per hackathon honesty standards, no `.idea/` directory was fabricated.

---

## Methodology Write-Up

### 1. Public Data Sources & Attribution
Riftledger uses **100% real, legally accessible public data**—no match statistics are invented:
- **Champion Metadata & Portraits:** [Riot Data Dragon `16.24.1`](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/champion.json) (all 173 champions with official titles, tags, damage attributes, and square icons). *Riftledger isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games.*
- **Pro Match & Series Records:** [Leaguepedia Cargo API](https://lol.fandom.com/api.php) (`ScoreboardGames` table, licensed under **CC BY-SA 3.0**). Bundled snapshot of **400 verified pro games** (May–November 2026, including Worlds 2026, LTA/LCS, LEC, and LCK) covering Cloud9, FlyQuest, Team Liquid, G2 Esports, T1, Gen.G, and their opponents.
- **Custom Scrims:** Amateur and pro teams can import their own match JSON in **Series & Data** with strict schema and Data Dragon champion ID validation.

### 2. Official 20-Step Tournament Draft & Fearless Draft Logic
- **Draft Order (`src/engine/fearlessEngine.ts`):** Models the exact 20-step Riot tournament sequence (Phase 1 Bans B1–R3, Phase 1 Picks B1–R3, Phase 2 Bans R4–B5, Phase 2 Picks R4–R5) with Undo, Auto-Draft, Side Swap, and Winner Recording.
- **Fearless Rulesets:**
  - **Hard Fearless (default, 2025/2026 pro standard):** Every champion picked by *either* team in prior games of the series is permanently locked out (`LOCKED · G1`, `LOCKED · G2`, etc.) for all remaining games.
  - **Soft Fearless:** Teams cannot repeat their own picks from earlier games.
  - **Standard Draft:** Traditional per-game rules for comparison.
- **Role Exhaustion Telemetry:** Tracks burned champions per role (`Top`, `Jungle`, `Mid`, `Bot`, `Support`) so coaches immediately spot pool-pinch windows.

### 3. Macro Scouting & Actionable Draft Plan
- **Computed Team Profiles (`src/engine/scoutingEngine.ts`):** Calculates overall WR, Blue vs Red WR split, average duration, early (<31m) vs late (35m+) WR, GPM, and per-game averages for Dragons, Voidgrubs, Rift Heralds, Barons, Towers, and Kills against the dataset baseline or any selected opponent.
- **Fearless Pool Depth & Pinch Risk:** Measures each role's unique champion count and top-2 pick concentration percentage to flag `High` / `Medium` / `Low` Fearless pinch vulnerability.
- **Live Recommendations & Counter-Playbook:** Deterministic heuristics combine opponent comfort picks, respect-ban counts, Fearless lockouts, missing roles, and AD/AP damage balance to surface actionable target bans, picks, and macro directives.

### 4. Architecture & Testing
- **Stack:** React 19, TypeScript (strict mode), Vite 6, custom CSS design tokens (`src/styles/tokens.css`), Vitest + Testing Library, ESLint 9, Playwright.
- **Unit Tests (`tests/`):** 9 Vitest tests verifying the 20-step draft order, Hard/Soft Fearless cross-game lockouts, undo/duplicate prevention, macro profile aggregation, multi-game series grouping, and invalid JSON/champion import rejection.
- **Running-App E2E Verification (`scripts/verify-and-record.mjs`):** Exercises the production build in real Google Chrome via Playwright at desktop (`1440×900`) and mobile (`390×844`): manual ban, Auto-Draft completion, Game 1 → Game 2 Fearless lockout enforcement, empty search state, Macro Scouting team switch, Light/Dark theme toggle, invalid JSON error banner, loading skeleton, real pro series replay, 0 console/page errors, and 0 horizontal overflow.

---

## Screenshots

| Draft Room (Dark) | Game 2 Fearless Lockouts |
| --- | --- |
| ![Draft Room Dark](docs/screenshots/01-draft-room-dark.png) | ![Fearless Lockouts](docs/screenshots/02-fearless-game2-lockouts.png) |

| Macro Scouting (Dark) | Macro Scouting (Light) |
| --- | --- |
| ![Macro Scouting Dark](docs/screenshots/03-macro-scouting-dark.png) | ![Macro Scouting Light](docs/screenshots/04-macro-scouting-light.png) |

| Series & Real Pro Replay | Mobile Responsive (390px) |
| --- | --- |
| ![Series & Data](docs/screenshots/05-series-data-light.png) | ![Mobile Draft Room](docs/screenshots/06-mobile-draft-room.png) |

---

## Running Locally

```bash
git clone https://github.com/Xclusivkhodes/riftledger.git
cd riftledger
npm install
npm run dev
```

### Quality Checks & Browser Verification
```bash
npm run check                  # strict tsc + eslint + vitest + vite build
node scripts/verify-and-record.mjs  # Playwright E2E + screenshots + demo video
```
