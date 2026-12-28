import { mkdir } from "node:fs/promises"
import { chromium } from "playwright"

const artifacts = "/opt/cursor/artifacts"
await mkdir(artifacts, { recursive: true })

const errors = []
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  recordVideo: { dir: artifacts, size: { width: 1440, height: 960 } },
})
const page = await context.newPage()
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`))
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`console: ${msg.text()}`)
})

await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" })
await page.getByRole("heading", { name: "Гибридное казначейство · Нейроказначей и ИИ-ДЗ" }).waitFor()
await page.waitForTimeout(800)

await page.getByTestId("invoice-inv-01").click()
await page.getByTestId("run-pipeline").click()
await page.getByTestId("mask-diff").waitFor()
await page.locator("[data-testid=cashflow-chart] svg[role=application]").waitFor()
await page.waitForTimeout(700)
const maskedPayload = await page.getByTestId("mask-diff").locator("pre").nth(1).innerText()
if (/\d{10}/.test(maskedPayload) || /\d{20}/.test(maskedPayload)) {
  throw new Error("masked payload leaked INN or account")
}
await page.getByTestId("place-overnight").click()
await page.waitForTimeout(500)
await page.screenshot({ path: `${artifacts}/neuro_pipeline_cashflow.png`, fullPage: true })

await page.getByTestId("nav-ar").click()
await page.getByTestId("module-ar").waitFor()
await page.locator("[data-testid=aging-chart] .recharts-bar-rectangle, [data-testid=aging-chart] .recharts-rectangle").first().waitFor()
await page.getByTestId("aging-totals").waitFor()
await page.waitForTimeout(400)
await page.getByTestId("debtor-d02").click()
await page.getByTestId("match-fifo").click()
await page.getByTestId("match-result").waitFor()
await page.getByTestId("letter-reminder").click()
await page.getByTestId("letter-preview").waitFor()
await page.screenshot({ path: `${artifacts}/ar_aging_collections.png`, fullPage: true })

await page.getByTestId("nav-learn").click()
await page.getByTestId("module-learn").waitFor()
await page.waitForTimeout(500)
const retrained = page.getByTestId("hitl-retrain")
if (await retrained.count()) {
  await retrained.click()
}
await page.waitForTimeout(600)
await page.screenshot({ path: `${artifacts}/hitl_guardrails.png`, fullPage: true })

await page.getByTestId("nav-roi").click()
await page.getByTestId("module-roi").waitFor()
await page.locator("[data-testid=roi-waterfall] .recharts-rectangle").first().waitFor()
await page.getByTestId("preset-retail").click()
await page.waitForTimeout(700)
await page.screenshot({ path: `${artifacts}/roi_economics.png`, fullPage: true })

await page.getByTestId("nav-neuro").click()
await page.waitForTimeout(900)
await page.getByTestId("invoice-inv-08").click()
await page.waitForTimeout(700)
await page.getByTestId("nav-ar").click()
await page.getByTestId("boost-collection").click()
await page.waitForTimeout(700)
await page.getByTestId("nav-learn").click()
await page.waitForTimeout(900)
await page.getByTestId("nav-roi").click()
await page.waitForTimeout(1200)

const video = page.video()
await context.close()
if (video) {
  await video.saveAs(`${artifacts}/treasury_modules_walkthrough.webm`)
}
await browser.close()

if (errors.length > 0) {
  throw new Error(errors.join("\n"))
}
console.log("verification passed")
