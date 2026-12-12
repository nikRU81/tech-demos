import assert from 'node:assert/strict'

export async function enterCockpit(page, touch = false) {
  const play = page.getByRole('button', { name: 'Играть', exact: true })
  await play.waitFor()
  await page.evaluate(() => document.fonts.ready)
  // The recorder and flight tests advance requestAnimationFrame manually.
  const box = await play.boundingBox()
  assert.ok(box, 'Кнопка «Играть» видна')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  if (touch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await page.locator('main.game').waitFor()
  await page.evaluate(() => document.fonts.ready)
}
