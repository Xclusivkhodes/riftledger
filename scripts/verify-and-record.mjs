import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdir, copyFile, rm } from "node:fs/promises";
import path from "node:path";

const PORT = 4173;
const URL = "http://127.0.0.1:" + PORT + "/";
const SHOTS_DIR = path.resolve("docs/screenshots");
const DEMO_DIR = path.resolve("docs/demo");
const REDESIGN_AFTER = "/workspace/riftledger-redesign/after";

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
  throw new Error("Preview server did not start in time");
}

await mkdir(SHOTS_DIR, { recursive: true });
await mkdir(DEMO_DIR, { recursive: true });
await mkdir(REDESIGN_AFTER, { recursive: true });

const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT)], {
  stdio: "ignore",
});

const consoleErrors = [];
const pageErrors = [];

try {
  await waitForServer(URL);

  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
  });

  // 1. Desktop Dark Mode + Paced Walkthrough Video (~35-42s)
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
    recordVideo: { dir: DEMO_DIR, size: { width: 1280, height: 800 } },
  });
  const page = await desktopCtx.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push("[desktop] " + msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push("[desktop] " + String(err)));

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.getByTestId("champion-grid").waitFor({ state: "visible" });
  await page.waitForTimeout(2200);

  // Check zero native selects exist
  const nativeSelectCount = await page.locator("select").count();
  if (nativeSelectCount > 0) {
    throw new Error("Found " + nativeSelectCount + " native <select> elements; expected 0");
  }

  // Check zero horizontal overflow on desktop
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  if (desktopOverflow) throw new Error("Desktop horizontal overflow detected");

  await page.screenshot({ path: path.join(SHOTS_DIR, "01-draft-room-dark.png") });
  await page.screenshot({ path: path.join(REDESIGN_AFTER, "desktop-draft-dark.png") });

  // Open custom Team A MenuSelect briefly to show custom picker, then close
  await page.getByTestId("team-a-select").click();
  await page.waitForTimeout(1400);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);

  // Expand Coaching Brief briefly, then collapse
  await page.getByRole("button", { name: /^Brief$/i }).click();
  await page.waitForTimeout(2400);
  await page.getByRole("button", { name: /^Hide$/i }).click();
  await page.waitForTimeout(900);

  // Select first champion manually + lock in ban
  await page.locator(".champ-tile:not(:disabled)").first().click();
  await page.waitForTimeout(1100);
  await page.getByTestId("lock-in-btn").click();
  await page.waitForTimeout(1200);

  // Auto-draft remaining Game 1
  await page.getByTestId("auto-draft-btn").click();
  await page.waitForTimeout(2200);

  // Record Blue winner -> opens Game 2 with 10 Fearless lockouts
  await page.getByTestId("record-blue-win").click();
  await page.waitForTimeout(2400);

  const badgeText = await page.getByTestId("fearless-count-badge").textContent();
  if (!badgeText || !badgeText.includes("10")) {
    throw new Error("Expected 10 Fearless locked entering Game 2, got: " + badgeText);
  }

  await page.screenshot({ path: path.join(SHOTS_DIR, "02-fearless-game2-lockouts.png") });
  await page.screenshot({ path: path.join(REDESIGN_AFTER, "desktop-lockouts-dark.png") });

  // Scroll down briefly to show Fearless Lockout Ledger, then back up
  await page.evaluate(() => window.scrollTo({ top: 520, behavior: "smooth" }));
  await page.waitForTimeout(2200);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(1000);

  // Switch to Macro Scouting (Dark)
  await page.getByRole("button", { name: "Macro Scouting" }).click();
  await page.getByTestId("scout-team-select").waitFor({ state: "visible" });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(SHOTS_DIR, "03-macro-scouting-dark.png") });
  await page.screenshot({ path: path.join(REDESIGN_AFTER, "desktop-scouting-dark.png") });

  // Toggle theme to Light Mode (system -> dark -> light)
  await page.getByTestId("theme-toggle").click();
  await page.waitForTimeout(500);
  await page.getByTestId("theme-toggle").click();
  await page.waitForTimeout(2000);

  // Change scout team via custom MenuSelect
  await page.getByTestId("scout-team-select").click();
  await page.waitForTimeout(1200);
  await page.getByRole("option", { name: "T1" }).click();
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(SHOTS_DIR, "04-macro-scouting-light.png") });
  await page.screenshot({ path: path.join(REDESIGN_AFTER, "desktop-scouting-light.png") });

  // Switch to Series & Data (Light)
  await page.getByRole("button", { name: "Series & Data" }).click();
  await page.getByTestId("custom-json-input").waitFor({ state: "visible" });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(SHOTS_DIR, "05-series-data-light.png") });
  await page.screenshot({ path: path.join(REDESIGN_AFTER, "desktop-series-light.png") });

  // Scroll to custom import + verify dataset
  await page.getByTestId("custom-json-input").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  await page.getByTestId("custom-json-input").fill("{invalid-json");
  await page.getByTestId("import-json-btn").click();
  await page.getByTestId("import-error-banner").waitFor({ state: "visible" });
  await page.waitForTimeout(1800);

  // Run real Verify & Check Patch
  await page.getByTestId("simulate-reload-btn").click();
  await page.waitForTimeout(2200);

  // Load a real Worlds 2026 pro series into Draft Room (Light Mode)
  await page.locator('[data-testid^="load-hist-"]').first().click();
  await page.getByTestId("champion-grid").waitFor({ state: "visible" });
  await page.waitForTimeout(2600);

  const videoPath = await page.video()?.path();
  await desktopCtx.close();

  if (videoPath) {
    await copyFile(videoPath, path.join(DEMO_DIR, "riftledger-demo.webm"));
    await rm(videoPath, { force: true });
  }

  // 2. Desktop Light Mode Fresh Draft Room Screenshot
  const dLight = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });
  const pDL = await dLight.newPage();
  await pDL.goto(URL, { waitUntil: "networkidle" });
  await pDL.getByTestId("champion-grid").waitFor({ state: "visible" });
  await pDL.waitForTimeout(400);
  await pDL.screenshot({ path: path.join(REDESIGN_AFTER, "desktop-draft-light.png") });
  await dLight.close();

  // 3. Mobile Verification (390x844, Dark & Light)
  for (const scheme of ["dark", "light"]) {
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme: scheme,
    });
    const mPage = await mobileCtx.newPage();
    mPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push("[mobile-" + scheme + "] " + msg.text());
    });
    mPage.on("pageerror", (err) => pageErrors.push("[mobile-" + scheme + "] " + String(err)));

    await mPage.goto(URL, { waitUntil: "networkidle" });
    await mPage.getByTestId("champion-grid").waitFor({ state: "visible" });
    await mPage.waitForTimeout(450);

    const mobileOverflow = await mPage.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    if (mobileOverflow) throw new Error("Mobile horizontal overflow detected at 390px (" + scheme + ")");

    // Verify champion grid starts well above the 844px fold!
    const gridTop = await mPage.getByTestId("champion-grid").evaluate((el) => el.getBoundingClientRect().top);
    console.log("Mobile (" + scheme + ") champion grid top Y:", Math.round(gridTop) + "px");
    if (gridTop > 560) {
      throw new Error("Mobile champion grid is too far down (" + Math.round(gridTop) + "px)");
    }

    if (scheme === "dark") {
      await mPage.screenshot({ path: path.join(SHOTS_DIR, "06-mobile-draft-room.png") });
    }
    await mPage.screenshot({ path: path.join(REDESIGN_AFTER, "mobile-draft-" + scheme + ".png") });
    await mobileCtx.close();
  }

  await browser.close();

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    console.error("Console errors:", consoleErrors);
    console.error("Page errors:", pageErrors);
    process.exitCode = 1;
  } else {
    console.log("ALL PLAYWRIGHT E2E CHECKS PASSED (0 console errors, 0 page errors, 0 overflow, 0 native selects).");
  }
} finally {
  server.kill("SIGTERM");
}
