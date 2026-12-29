import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
import { existsSync } from "node:fs";

const primary = { provider: "openai", model: "alpha" };
const catalog = {
  defaultModel: primary,
  connections: [
    { provider: "openai", health: "verified", models: ["alpha"] },
    {
      provider: "openrouter",
      health: "verified",
      models: ["vendor/beta", "openrouter/auto"],
      unsupported: ["openrouter/auto"],
      prices: { "vendor/beta": { input: 0.0000005, output: 0.000002 } },
    },
    { provider: "typesafe", health: "verified", models: ["jev-test"] },
  ],
};
async function mount(browser, props, settings = false) {
  const page = await browser.newPage();
  page.setDefaultTimeout(3500);
  await page.setContent('<form style="width:310px"></form>');
  await page.evaluate(
    ({ catalog, props }) => {
      window.props = props;
      window.__TAURI_INTERNALS__ = {
        invoke: async (cmd, { request }) => {
          if (cmd !== "providers" || request.kind !== "list")
            throw Error("Unexpected IPC");
          return catalog;
        },
      };
    },
    { catalog, props },
  );
  const bundle = await build({
    stdin: {
      contents:
        "import {createRoot} from 'react-dom/client'; import Providers,{EmployeeModel} from './src/Providers'; createRoot(document.querySelector('form')).render(" +
        (settings
          ? "<Providers ko={false}/>"
          : "<EmployeeModel {...window.props}/>") +
        ");",
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    bundle: true,
    write: false,
    outdir: "test-results",
    jsx: "automatic",
  });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  return page;
}

test("employee model defaults, override, cap, explicit clear and disconnected edit", async () => {
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({
    headless: true,
    executablePath: existsSync(edge) ? edge : undefined,
  });
  try {
    const p = await mount(browser, { editing: false, ko: false });
    const selection = async () =>
      JSON.parse(await p.locator("[name=assignment]").inputValue());
    assert.deepEqual(await selection(), {
      mode: "fixed",
      ...primary,
      maxOutput: null,
    });
    await p.locator(".modelPicker summary").click();
    assert.equal(await p.locator(".modelMenu button").count(), 3);
    await p.getByLabel("Search models").fill("beta");
    await p
      .locator(".modelMenu button")
      .filter({ hasText: "vendor/beta" })
      .click();
    assert.match(await p.innerText(".modelPicker summary"), /0\.50/);
    await p.getByText("Advanced settings").click();
    const limit = p.getByLabel("Output token limit");
    await limit.fill("16385");
    assert.equal(await limit.evaluate((e) => e.validity.valid), false);
    await limit.fill("512");
    assert.deepEqual(await selection(), {
      mode: "fixed",
      provider: "openrouter",
      model: "vendor/beta",
      maxOutput: 512,
    });
    await p.locator(".modelPicker summary").click();
    await p.locator(".modelMenu button").first().click();
    assert.deepEqual(await selection(), { mode: "none" });
    const saved = { provider: "anthropic", model: "offline", maxOutput: 32 };
    const edit = await mount(browser, { editing: true, saved, ko: false });
    await edit.getByText(/Saved model kept/).waitFor();
    assert.equal(await edit.locator("[name=assignment]").count(), 0);
    await edit.locator(".modelPicker summary").click();
    await edit.locator(".modelMenu button").first().click();
    assert.equal(
      await edit.locator("[name=assignment]").inputValue(),
      JSON.stringify({ mode: "none" }),
    );
    const profile = await mount(browser, {
      editing: true,
      saved,
      ko: true,
      readOnly: true,
    });
    await profile.getByText(/사용 불가/).waitFor();
    assert.match(await profile.innerText("article"), /32/);
    const settings = await mount(browser, {}, true);
    await settings.locator(".modelPicker summary").click();
    await settings.getByLabel("Connection type").selectOption("direct");
    assert.equal(await settings.locator(".modelMenu button").count(), 2);
    assert.match(await settings.innerText(".modelMenu"), /alpha/);
  } finally {
    await browser.close();
  }
});
