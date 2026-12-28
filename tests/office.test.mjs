import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { once } from "node:events";
import { createServer } from "node:net";

const viewport = { width: 1440, height: 900 };
const output = resolve("test-results");
await mkdir(output, { recursive: true });
const tmp = await mkdtemp(join(output, "company-"));
const logs = [];
async function start(run) {
  // An isolated WebView2 profile and SQLite location keep automation away from the real company.
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  server.close();
  const child = spawn(resolve("src-tauri/target/debug/pocket-firm.exe"), [], {
    windowsHide: true,
    env: {
      ...process.env,
      POCKET_FIRM_TEST_DIR: tmp,
      WEBVIEW2_USER_DATA_FOLDER: join(tmp, "profile-" + port),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        "--remote-debugging-port=" +
        port +
        " --remote-debugging-address=127.0.0.1 --disable-background-networking",
    },
  });
  child.stderr.on("data", (buf) => console.error(buf.toString().slice(-500)));
  let conn;
  try {
    const url = "http://127.0.0.1:" + port;
    for (let i = 0; i < 120; i++) {
      if (child.exitCode !== null) throw Error("App exited: " + child.exitCode);
      try {
        if (
          (await fetch(url + "/json/list").then((r) => r.json())).some((x) =>
            x.url.includes("tauri.localhost"),
          )
        )
          break;
      } catch {}
      await wait(150);
    }
    conn = await chromium.connectOverCDP(url, { timeout: 5000 });
    let page;
    for (let i = 0; i < 50 && !page; i++) {
      page = conn
        .contexts()
        .flatMap((ctx) => ctx.pages())
        .find((p) => p.url().includes("tauri.localhost"));
      if (!page) await wait(100);
    }
    assert.ok(page, "Expected the embedded Pocket Firm webview");
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => console.error(e));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error(msg.text());
    });
    await page.setViewportSize(viewport);
    await page.context().tracing.start({ screenshots: true, snapshots: true });
    try {
      await page.locator(".board").waitFor();
      await run(page);
    } catch (e) {
      console.log(await page.locator("body").innerText());
      await page.screenshot({ path: join(output, "failure.png") });
      throw e;
    } finally {
      await page
        .context()
        .tracing.stop({ path: join(output, "trace-" + Date.now() + ".zip") });
    }
  } finally {
    await conn?.close();
    if (child.exitCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
  }
}
const shot = (p, id) =>
  p.screenshot({ path: join(output, id + ".png"), animations: "allow" });
const close = (p) => p.locator("aside .line button").click();
const add = async (p, name, role, look) => {
  await p.locator("footer button").click();
  await p.locator("[name=name]").fill(name);
  await p.locator("[name=role]").fill(role);
  await p.locator("fieldset button").nth(look).click();
  await p.locator("form button[type=submit]").click();
  await p.getByRole("heading", { name, exact: true }).waitFor();
};
const dept = async (p, name, i) => {
  await p.locator(".create").first().click();
  await p.locator("[name=name]").fill(name);
  await p.locator("[name=theme]").selectOption(String(i));
  await p.locator("form button").click();
  await p.locator(".room").waitFor();
};
async function snapshot(p) {
  return p.evaluate(() =>
    window.__TAURI_INTERNALS__.invoke("office", { action: { kind: "load" } }),
  );
}
test("offline Windows office and restart", { timeout: 150000 }, async () => {
  let before;
  await start(async (p) => {
    assert.equal((await snapshot(p)).teams.length, 0);
    await shot(p, "empty");
    const departments = [
      "Product",
      "Engineering",
      "Research",
      "Marketing & Growth",
      "Design",
      "Finance",
      "Legal & Ethics",
      "Strategy & Planning",
    ];
    const names = [
      "Mia",
      "Jules",
      "Theo",
      "Leo",
      "Ava",
      "Kai",
      "Sam",
      "Max",
      "Nora",
      "Ben",
      "Ivy",
      "Ray",
      "Zoe",
      "Ash",
      "Liv",
      "Eli",
    ];
    const roles = [
      "Product Lead",
      "Strategist",
      "CTO",
      "Developer",
      "Researcher",
      "Analyst",
      "Marketer",
      "Growth Lead",
      "Designer",
      "UX Lead",
      "CFO",
      "Finance Lead",
      "Counsel",
      "Ethics Lead",
      "Strategy Lead",
      "Planner",
    ];
    for (const [i, d] of departments.entries()) {
      await dept(p, d, i);
      for (let k = 0; k < 2; k++)
        await add(p, names[2 * i + k], roles[2 * i + k], (2 * i + k) % 8);
      if (i === 0) {
        await add(p, "Finn", "PM", 0);
        await add(p, "Luna", "Analyst", 1);
      }
      if (i === 1) await add(p, "Owen", "QA Lead", 2);
      await p.locator(".toolbar button").first().click();
    }
    await shot(p, "lobby");
    await p.locator(".dept").first().click();
    await shot(p, "floor");
    await add(p, "민지", "개발자", 5);
    await p.locator(".toolbar button").first().click();
    assert.equal(await p.locator(".walker").count(), 19);
    assert.equal(await p.locator(".dept b").first().innerText(), "5");
    const walker = p.locator(".walker").first();
    const clock = () =>
      walker.evaluate((el) => el.getAnimations()[0].currentTime);
    const t = await clock();
    await wait(250);
    assert.ok((await clock()) > t);
    await walker.click({ force: true });
    await p.getByRole("heading", { name: "Mia" }).waitFor();
    await p.mouse.move(1, 1);
    await wait(100);
    const frozen = await clock();
    await wait(300);
    assert.equal(await clock(), frozen);
    await shot(p, "selected");
    await close(p);
    await wait(300);
    assert.ok((await clock()) > frozen);
    await p.getByText("한국어", { exact: true }).click();
    await p.locator("html[lang=ko]").waitFor({ state: "attached" });
    await p.locator("header button").last().click();
    await p.locator("[name=name]").fill("스튜디오");
    await p.locator("form button").click();
    await p.locator("aside").waitFor({ state: "hidden" });
    before = await snapshot(p);
    assert.equal(before.people.length, 20);
    assert.equal(before.name, "스튜디오");
    await writeFile(join(tmp, "before.json"), JSON.stringify(before));
    logs.push(
      "8 departments, 20 local profiles; five-person lobby cap; pause and resume passed",
    );
  });
  await start(async (p) => {
    const after = await snapshot(p);
    await writeFile(join(tmp, "after.json"), JSON.stringify(after));
    assert.deepEqual(after, before);
    await p.locator(".dept").first().click();
    await p.locator("aside .row").last().click();
    await p.getByRole("heading", { name: "민지" }).waitFor();
    await shot(p, "korean");
    await close(p);
    for (const n of ["A", "B", "C", "D"]) await add(p, n, "QA", 2);
    await p.locator("aside .row").waitFor();
    assert.equal(await p.locator(".room .walker").count(), 1);
    await p.getByRole("button", { name: "이전" }).click();
    assert.equal(await p.locator(".room .walker").count(), 8);
    await p.locator(".toolbar button").first().click();
    await p.locator("footer button").click();
    await p.locator("[name=name]").fill("product");
    await p.locator("form button").click();
    await p.locator("[role=alert]").waitFor();
    await p.locator("[name=name]").fill("추가 부서");
    await p.locator("form button").click();
    await p.locator(".room").waitFor();
    await p.locator(".toolbar button").first().click();
    assert.equal(await p.locator(".dept span").innerText(), "추가 부서");
    logs.push("Room and floor overflow, duplicate name recovery passed");
    logs.push(
      "Database identical after process restart; Korean selection passed",
    );
  });
  if (process.env.OFFICE_REFERENCE) {
    const source = resolve(process.env.OFFICE_REFERENCE);
    const hash = createHash("sha256")
      .update(await readFile(source))
      .digest("hex");
    assert.equal(
      hash,
      "9b47b8269a2d5426c7f2e8ae17a32e9eae2edc77b345893116df5a4b28026712",
    );
    const browser = await chromium.launch();
    try {
      const p = await browser.newPage({ viewport, offline: true });
      await p.goto(pathToFileURL(source).href);
      await p.locator("#board .plate").first().waitFor();
      await shot(p, "reference-lobby");
      await p.locator("#board .plate").first().click();
      await shot(p, "reference-floor");
      const tiles = await Promise.all(
        [
          "reference-lobby",
          "lobby",
          "reference-floor",
          "floor",
          "empty",
          "korean",
        ].map(async (id, i) => {
          const png = await readFile(join(output, id + ".png"));
          return (
            "<article><h2>" +
            [
              "Reference · Lobby",
              "Pocket Firm · Lobby",
              "Reference · Department",
              "Pocket Firm · Department",
              "New local company",
              "Korean · After restart",
            ][i] +
            '</h2><img alt="' +
            id +
            '" src="data:image/png;base64,' +
            png.toString("base64") +
            '"></article>'
          );
        }),
      );
      await writeFile(
        join(output, "review.html"),
        '<!doctype html><meta charset="UTF-8"><title>Office review</title><style>body{background:#20192d;color:#ffedc9;font:16px system-ui;margin:2%}main{display:grid;grid-template-columns:1fr 1fr;gap:1em}img{width:100%}h2{font-size:16px}button{padding:.6em}body.large main{display:block}</style><h1>Pocket Firm · milestone1</h1><p>1440 × 900 · Populated views use an isolated test company. Actual companies start empty.</p><button onclick="document.body.classList.toggle(\'large\')">Toggle side-by-side / full width</button><main>' +
          tiles.join("") +
          "</main>",
      );
      logs.push(hash);
    } finally {
      await browser.close();
    }
  }
  console.log({ viewport, tmp, logs });
});
