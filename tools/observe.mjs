// Aeno 低流量長時間觀測（Peter 2026-12-24）：後台全自動開遊戲快照，唔使人睇住。
// 用法：node tools/observe.mjs [url]  每6小時跑一次（cron），每次約1分鐘。
// 持久profile保留存檔，放置進度跨日累積；只讀快照，唔撳掣唔消費。
let chromium;
try { ({ chromium } = await import("playwright-core")); }
catch { ({ chromium } = await import(`${process.env.HOME}/workspace/aeno-sim/node_modules/playwright-core/index.mjs`)); }
import fs from "node:fs";
const url = process.argv[2] || "https://jade168.github.io/https-github.com-Jade168-my-Game-/";
const exe = process.env.CHROME_EXE || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const profile = `${process.env.HOME}/workspace/aeno-observe/profile`;
const logFile = `${process.env.HOME}/workspace/aeno-observe/log.jsonl`;
const errors = [];
const ctx = await chromium.launchPersistentContext(profile, { executablePath: exe, viewport: { width: 390, height: 844 } });
const page = ctx.pages()[0] || await ctx.newPage();
page.on("pageerror", e => errors.push(String(e).slice(0, 200)));
await page.goto(url, { waitUntil: "networkidle", timeout: 60000 }).catch(e => errors.push("goto:" + e.message.slice(0,120)));
await page.waitForTimeout(20000); // 等放置tick行一陣，收集產出速度
const snap = await page.evaluate(() => {
  let s = null; try { s = JSON.parse(localStorage.getItem("aeno_v3_core34") || "null"); } catch {}
  const tag = document.getElementById("buildTag")?.textContent || "";
  if (!s) return { tag, save: null };
  return { tag, lv: s.lv, built: s.built, placed: s.placed?.length, territoryR: s.territory?.r, explored: s.territory?.explored?.length,
    owned: s.territory?.owned?.length, res: s.res, workers: s.workers, pop: s.pop,
    testPts: s.testPts, tech: s.tech, dnaGen: s.dna?.gen, dnaPoints: s.dna?.points,
    ledger: s.aenoLedger ? { era: s.aenoLedger.era, totalIssued: s.aenoLedger.totalIssued } : null,
    learn: s.learn, wallPct: s.wallPct };
}).catch(e => ({ evalError: e.message.slice(0,200) }));
const row = { at: new Date().toISOString(), url, errors, ...snap };
fs.mkdirSync(`${process.env.HOME}/workspace/aeno-observe`, { recursive: true });
fs.appendFileSync(logFile, JSON.stringify(row) + "\n");
console.log(JSON.stringify(row));
await ctx.close();
