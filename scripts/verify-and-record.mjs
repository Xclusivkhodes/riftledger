import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const ROOT = "/workspace/riftledger";
const SHOTS_DIR = path.join(ROOT, "docs", "screenshots");
const DEMO_DIR = path.join(ROOT, "docs", "demo");
const TMP_VIDEO_DIR = "/tmp/riftledger-video";
const URL = "http://127.0.0.1:4173/";

await mkdir(SHOTS_DIR, { recursive: true });
await mkdir(DEMO_DIR, { recursive: true });
await rm(TMP_VIDEO_DIR, { recursive: true, force: true });
await mkdir(TMP_VIDEO_DIR, { recursive: true });

// Start Vite preview server
const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"], {
  cwd: ROOT,
  stdio: "pipe",
});

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Preview server did not become ready in time");
}

const consoleErrors = [];
const pageErrors = [];

try {
  await waitForServer(URL);

  const browser = await chromium.launch({
    executablePath: "/opt/google/chrome/chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-gpu"],
  });

  // 1. Desktop E2E + Demo Video Recording (1440x900, Dark Mode first)
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
    recordVideo: { dir: TMP_VIDEO_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await desktopCtx.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  // Assert no horizontal overflow on desktop
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  if (desktopOverflow) throw new Error("Desktop horizontal overflow detected on Draft Room");

  // Screenshot 1: Draft Room (Dark)
  await page.screenshot({ path: path.join(SHOTS_DIR, "01-draft-room-dark.png"), fullPage: false });

  // Manual ban step 1
  const firstRec = page.locator(".rec-card").first();
  await firstRec.click();
  await page.waitForTimeout(500);

  // Complete rest of Game 1 with Auto-Draft
  await page.getByTestId("auto-draft-btn").click();
  await page.waitForTimeout(900);

  // Record Blue Win -> advances to Game 2 with 10 Fearless Lockouts
  await page.getByTestId("record-blue-win").click();
  await page.waitForTimeout(1000);

  const scoreText = await page.getByTestId("series-score").innerText();
  if (!scoreText.includes("1")) {
    throw new Error("Expected series score to include 1, got: " + scoreText);
  }
  const fearlessBadge = await page.getByTestId("fearless-count-badge").innerText();
  if (!fearlessBadge.includes("10")) {
    throw new Error("Expected 10 Fearless Locked in Game 2, got: " + fearlessBadge);
  }

  // Screenshot 2: Game 2 Fearless Lockouts
  await page.screenshot({
    path: path.join(SHOTS_DIR, "02-fearless-game2-lockouts.png"),
    fullPage: false,
  });

  // Scroll down slightly in video to show Fearless Lockout Ledger
  await page.evaluate(() => window.scrollTo({ top: 520, behavior: "smooth" }));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(500);

  // Verify Empty State on impossible search
  const searchInput = page.getByLabel("Search champions");
  await searchInput.fill("zzzznotachamp");
  await page.waitForTimeout(300);
  await page.getByTestId("empty-pool-state").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Clear Filters" }).click();
  await page.waitForTimeout(300);

  // Switch to Macro Scouting
  await page.getByRole("button", { name: "Macro Scouting" }).click();
  await page.waitForTimeout(900);
  await page.screenshot({
    path: path.join(SHOTS_DIR, "03-macro-scouting-dark.png"),
    fullPage: false,
  });

  // Switch scouted team to T1 for demo
  await page.getByTestId("scout-team-select").selectOption("T1");
  await page.waitForTimeout(900);

  // Toggle Theme to Light Mode
  const themeBtn = page.getByTestId("theme-toggle");
  for (let i = 0; i < 3; i++) {
    const theme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    if (theme === "light") break;
    await themeBtn.click();
    await page.waitForTimeout(300);
  }
  const lightTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  if (lightTheme !== "light") throw new Error("Theme toggle failed to switch to light mode");

  await page.waitForTimeout(600);
  await page.screenshot({
    path: path.join(SHOTS_DIR, "04-macro-scouting-light.png"),
    fullPage: false,
  });

  // Switch to Series & Data
  await page.getByRole("button", { name: /Series & Data/i }).click();
  await page.waitForTimeout(900);
  await page.screenshot({
    path: path.join(SHOTS_DIR, "05-series-data-light.png"),
    fullPage: false,
  });

  // Verify Error State on invalid JSON import
  await page.getByTestId("custom-json-input").fill("{broken json");
  await page.getByTestId("import-json-btn").click();
  await page.getByTestId("import-error-banner").waitFor({ state: "visible" });
  await page.waitForTimeout(600);

  // Verify Loading State skeleton
  await page.getByTestId("simulate-reload-btn").click();
  await page.getByTestId("loading-skeleton").waitFor({ state: "visible" });
  await page.waitForTimeout(900);

  // Load a real historical pro series into Draft Room
  await page.locator('[data-testid^="load-hist-"]').first().click();
  await page.waitForTimeout(1000);

  const videoPath = await page.video()?.path();
  await desktopCtx.close();

  if (videoPath) {
    await copyFile(videoPath, path.join(DEMO_DIR, "riftledger-demo.webm")); await rm(videoPath, { force: true });
  }

  // 2. Mobile Verification (390x844)
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
  });
  const mPage = await mobileCtx.newPage();
  mPage.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push("[mobile] " + msg.text());
  });
  mPage.on("pageerror", (err) => pageErrors.push("[mobile] " + String(err)));

  await mPage.goto(URL, { waitUntil: "networkidle" });
  await mPage.waitForTimeout(500);

  const mobileOverflow = await mPage.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  if (mobileOverflow) throw new Error("Mobile horizontal overflow detected at 390px");

  await mPage.screenshot({
    path: path.join(SHOTS_DIR, "06-mobile-draft-room.png"),
    fullPage: false,
  });
  await mobileCtx.close();
  await browser.close();

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    console.error("Console errors:", consoleErrors);
    console.error("Page errors:", pageErrors);
    process.exitCode = 1;
  } else {
    console.log("ALL PLAYWRIGHT E2E CHECKS PASSED (0 console errors, 0 page errors, 0 overflow).");
  }
} finally {
  server.kill("SIGTERM");
}
