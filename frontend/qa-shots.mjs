// QA screenshot helper: node qa-shots.mjs <role:reception|admin|doctor|patient|public> <route> <out.png> [width] [height] [dark]
// Logs in via the real UI, then captures the route at the given viewport.
import { chromium } from "@playwright/test";

const [role, route, out, w = "1440", h = "900", dark] = process.argv.slice(2);
const base = "http://localhost:3000";
const creds = {
  reception: ["reception@carevia-demo.local", "/staff"],
  admin: ["admin@carevia-demo.local", "/admin"],
  doctor: ["amina.bensalah@carevia-demo.local", "/doctor"],
  patient: ["patient@carevia-demo.local", "/appointments"],
};

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: Number(w), height: Number(h) },
});
if (dark) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("theme", "dark");
    } catch {}
  });
}
if (role === "public") {
  await page.goto(base + route, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200); // let entrance animations settle
} else {
  const [email, home] = creds[role];
  const loginPath = role === "patient" ? "/login" : "/staff/login";
  await page.goto(base + loginPath);
  await page.waitForSelector('input[type="email"]');
  await page.waitForTimeout(1200);
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill("CareviaDemo123!");
  await page.locator('input[type="password"]').press("Enter");
  await page.waitForFunction(() => localStorage.getItem("carevia_at") !== null, {
    timeout: 30000,
  });
  await page.waitForTimeout(600);
  await page.goto(base + route, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3000);
}
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log("saved", out);