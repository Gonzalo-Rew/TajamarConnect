import { chromium } from "playwright";
import { campus } from "./campus.mjs";
import { preview } from "../frontend/node_modules/vite/dist/node/index.js";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const demo = process.argv.includes("--demo");
const shots = process.argv.includes("--capturas");
const base = "http://127.0.0.1:4189/";
const server = await preview({
  root: "../frontend",
  configFile: false,
  preview: { host: "127.0.0.1", port: 4189, strictPort: true },
});
const browser = await chromium.launch({
  headless: !demo,
  channel:
    process.env.CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined),
});
try {
  let errors = [];
  const p = await browser.newPage({
    viewport: { width: 1440, height: 940 },
    timezoneId: "Europe/Madrid",
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  const { state, users, events } = await campus(p);
  const folder = "../docs/capturas/";
  fs.mkdirSync(folder, { recursive: true });

  const wait = (ms) => p.waitForTimeout(ms);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const link = (name) =>
    p.getByRole("link", { name, exact: true }).first().click();
  async function capture(name) {
    await wait(350);
    if (shots) await p.screenshot({ path: folder + name + ".png" });
    if (!(await p.evaluate(() => !!window.axe)))
      await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const a = await p.evaluate(async () => [
      document.body.scrollWidth,
      (await axe.run()).violations.map((v) => v.id + " " + v.nodes[0].target),
    ]);
    console.log(name, a);
    assert.deepEqual(a, [p.viewportSize().width, []]);
    assert.deepEqual(errors, []);
  }
  await p.exposeFunction("switchUser", () => {
    state.user = users[state.user === users[0] ? 1 : 0];
  });
  await p.addInitScript(() =>
    window.addEventListener("keydown", async (e) => {
      if (e.altKey && e.code === "KeyU") {
        e.preventDefault();
        await window.switchUser();
        location.reload();
      }
    }),
  );
  await p.goto(base + "eventos");
  await p.locator("#login-email").waitFor();
  if (demo) {
    await p.locator("#login-email").fill("ana@example.org");
    await p.locator("input[type=password]").fill("ejemplo");
    console.log(
      "Simulación local. Pulsa Entrar. Alt+U cambia de usuario después del acceso. Cierra la ventana para terminar.",
    );
    await new Promise((resolve) => p.once("close", resolve));
  } else {
    await capture("acceso");
    await p.locator("#login-email").fill("ana@example.org");
    await p.locator("input[type=password]").fill("ejemplo");
    await click("Entrar");
    await p.getByText("Solicitar unirme").first().waitFor();
    await capture("eventos");
    await p.locator("#team-21").scrollIntoViewIfNeeded();
    await wait(250);
    await capture("equipo");
    await click("Solicitar unirme");
    await p.getByText("Solicitud pendiente").first().waitFor();
    await capture("solicitud");
    await Promise.all([p.waitForEvent("load"), p.keyboard.press("Alt+u")]);
    await p.getByRole("button", { name: /Notificaciones/ }).click();
    await p.getByText("Acceso al equipo", { exact: false }).first().waitFor();
    await capture("bandeja");
    assert.equal(state.requests.length, 1);
    await p
      .locator("header")
      .getByRole("button", { name: "Aceptar", exact: true })
      .first()
      .click();
    await wait(350);
    assert.equal(state.requests.length, 0);
    assert.equal(events[0].equipos[0].miembros.length, 2);
    await Promise.all([p.waitForEvent("load"), p.keyboard.press("Alt+u")]);
    await click("Ver viajes del evento");
    await click("Ocultar mapa");
    await capture("filtro");
    await click("Quitar filtro de evento");
    await capture("viajes");
    await click("Solicitar varios días");
    await capture("reservas");
    await click("Cerrar");
    await link("Actividad");
    await p.getByText("Mis viajes", { exact: true }).first().waitFor();
    await capture("actividad");
    await p.goto(base + "perfil");
    await p.locator("main h1").waitFor();
    await capture("perfil");
    await p.setViewportSize({ width: 375, height: 812 });
    for (const k of ["eventos", "viajes", "actividad", "perfil"]) {
      await p.goto(base + k);
      await p.locator("main h1").waitFor();
      await capture("movil-" + k);
    }
    await p.goto(base + "inexistente");
    await p.getByText("Página no encontrada").waitFor();
    await link("Volver a Eventos");
    await p.locator("main h1").waitFor();
    assert.equal(p.url(), base + "eventos");
    await p.keyboard.press("Tab");
    await p.keyboard.press("Enter");
    assert.equal(
      await p.evaluate(() => document.activeElement.id),
      "contenido",
    );
    await p.goto(base + "viajes");
    await p.reload();
    await p.locator("main h1").waitFor();
    assert.equal(p.url(), base + "viajes");
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
