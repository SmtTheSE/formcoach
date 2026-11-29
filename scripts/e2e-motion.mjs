/**
 * Motion toggle e2e. Run against a preview or the live site:
 *   BASE_URL=http://127.0.0.1:4173/formcoach/ node scripts/e2e-motion.mjs
 *   BASE_URL=https://smtthese.github.io/formcoach/ node scripts/e2e-motion.mjs
 */
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = (process.env.BASE_URL ?? 'http://127.0.0.1:4173/formcoach/').replace(/\/?$/, '/')
const out = resolve(process.env.SHOT_DIR ?? '/tmp/motion-qa/after')
mkdirSync(out, { recursive: true })

const widths = [
  { w: 1440, h: 900 },
  { w: 1280, h: 800 },
  { w: 1024, h: 768 },
  { w: 768, h: 1024 },
  { w: 393, h: 852 },
]

function locators(page, width) {
  const desktop = page.getByTestId('motion-toggle-desktop')
  const chip = page.getByTestId('motion-toggle-chip')
  const more = page.getByTestId('motion-toggle-more')
  const primary = width >= 768 ? desktop : chip
  return { desktop, chip, more, primary }
}

async function motionSnapshot(page) {
  return page.evaluate(() => {
    const attr = document.documentElement.dataset.motion
    const videos = [...document.querySelectorAll('video')].map((v) => ({
      paused: v.paused,
      time: v.currentTime,
    }))
    const loops = [...document.querySelectorAll('.media-loop')].map((el) => {
      const imgs = [...el.querySelectorAll('img')].map((img) =>
        getComputedStyle(img).animationName,
      )
      return { running: el.classList.contains('is-running'), animations: imgs }
    })
    const anyRunningAnim = [...document.querySelectorAll('.card-media img, .ios-card-media img, .media-loop img, .media-shimmer')].some((el) => {
      const name = getComputedStyle(el).animationName
      return Boolean(name && name !== 'none')
    })
    return { attr, videos, loops, anyRunningAnim, saved: localStorage.getItem('formcoach-motion') }
  })
}

async function clickUntil(page, button, want) {
  await button.click()
  await page.waitForFunction((expected) => document.documentElement.dataset.motion === expected, want, { timeout: 5000 })
}

const failures = []
function check(name, cond, extra) {
  if (!cond) {
    failures.push(name + (extra ? ` ${extra}` : ''))
    console.error('FAIL', name, extra ?? '')
  } else {
    console.log('ok  ', name)
  }
}

const browser = await chromium.launch({ headless: true })

for (const { w, h } of widths) {
  for (const reduced of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: w, height: h },
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    const page = await context.newPage()
    page.setDefaultTimeout(25000)
    await page.goto(BASE, { waitUntil: 'load' })
    await page.waitForTimeout(2500)
    const { primary, desktop, chip } = locators(page, w)
    const visible = await primary.isVisible()
    check(`${w} ${reduced ? 'reduce' : 'motion'} toggle visible`, visible)

    const defaultAttr = await page.evaluate(() => document.documentElement.dataset.motion)
    if (reduced) check(`${w} reduce default is off`, defaultAttr === 'off')
    else check(`${w} default is on`, defaultAttr === 'on')

    const box = await primary.boundingBox()
    check(`${w} toggle has readable width`, Boolean(box && box.width >= 44), JSON.stringify(box))
    const label = await primary.innerText()
    if (defaultAttr === 'on') check(`${w} label shows On`, /On/.test(label), label)
    else check(`${w} label shows Off`, /Off/.test(label), label)

    if (w >= 768 && w <= 1100) {
      check(`${w} mid-width still shows On/Off (not icon-only)`, /On|Off/.test(label) && box.width > 40, label)
    }
    if (w >= 1280) {
      check(`${w} desktop shows Motion: prefix`, /Motion/.test(label), label)
    }

    const before = await motionSnapshot(page)
    const turnTo = before.attr === 'on' ? 'off' : 'on'
    await clickUntil(page, primary, turnTo)
    await page.waitForTimeout(400)
    const mid = await motionSnapshot(page)
    check(`${w} click sets data-motion ${turnTo}`, mid.attr === turnTo, JSON.stringify(mid.attr))
    check(`${w} persists ${turnTo}`, mid.saved === turnTo)

    const toast = page.getByTestId('motion-toast')
    const toastText = (await toast.isVisible()) ? await toast.innerText() : ''
    check(`${w} toast visible`, await toast.isVisible(), toastText)
    check(`${w} toast text`, new RegExp(`Motion ${turnTo}`, 'i').test(toastText), toastText)

    if (turnTo === 'off') {
      const allPaused = mid.videos.every((v) => v.paused)
      check(`${w} every video paused`, allPaused, JSON.stringify(mid.videos.slice(0, 3)))
      const loopsFrozen = mid.loops.every((loop) => !loop.running && loop.animations.every((n) => !n || n === 'none'))
      check(`${w} loops frozen (no is-running, animation-name none)`, loopsFrozen || mid.loops.length === 0, JSON.stringify(mid.loops.slice(0, 3)))
      check(`${w} no leftover card/loop animation`, mid.anyRunningAnim === false)
    }

    // Button label / size after Off must stay readable (the old btn-icon 32px bug).
    const afterLabel = await primary.innerText()
    const afterBox = await primary.boundingBox()
    if (turnTo === 'off') {
      check(`${w} Off label visible`, /Off/.test(afterLabel), afterLabel)
      check(`${w} Off control is not a 32px icon`, Boolean(afterBox && afterBox.width >= 44), JSON.stringify(afterBox))
    }

    await page.screenshot({ path: `${out}/${w}-${reduced ? 'reduce' : 'pref'}-${turnTo}.png` })

    // Toggle back and confirm resume path does not throw / videos can play.
    await clickUntil(page, primary, turnTo === 'off' ? 'on' : 'off')
    await page.waitForTimeout(800)
    const back = await motionSnapshot(page)
    check(`${w} toggle back`, back.attr === (turnTo === 'off' ? 'on' : 'off'))
    if (back.attr === 'on') {
      // Give clips a moment; at least the attribute and unfrozen CSS should allow motion.
      const unsavedOk = back.saved === 'on'
      check(`${w} persisted on`, unsavedOk)
    }
    await page.screenshot({ path: `${out}/${w}-${reduced ? 'reduce' : 'pref'}-restored.png` })

    // Route change keeps state
    if (w >= 768) {
      await page.locator('.sidebar a[href="#/planner"], a[href="#/planner"]').first().click()
      await page.waitForTimeout(400)
      const onPlanner = await page.evaluate(() => document.documentElement.dataset.motion)
      check(`${w} state kept on planner`, onPlanner === back.attr)
      const stillVisible = await desktop.isVisible()
      check(`${w} desktop control on planner`, stillVisible)
      const pressed = await desktop.getAttribute('aria-pressed')
      check(`${w} aria-pressed synced`, pressed === (back.attr === 'on' ? 'true' : 'false'))
    } else {
      await page.getByRole('link', { name: 'More' }).click()
      await page.waitForTimeout(500)
      const moreBtn = page.getByTestId('motion-toggle-more')
      await moreBtn.waitFor({ state: 'visible' })
      const attr = await page.evaluate(() => document.documentElement.dataset.motion)
      const pressed = await moreBtn.getAttribute('aria-pressed')
      check(`${w} More switch synced`, pressed === (attr === 'on' ? 'true' : 'false'))
      const next = attr === 'on' ? 'off' : 'on'
      await clickUntil(page, moreBtn, next)
      const chipPressed = await chip.getAttribute('aria-pressed')
      check(`${w} chip follows More`, chipPressed === (next === 'on' ? 'true' : 'false'))
    }

    await context.close()
  }
}

// Overlap / click target: the control must be the topmost element at its center.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  await page.goto(BASE, { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  const top = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="motion-toggle-desktop"]')
    if (!el) return { ok: false }
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { ok: Boolean(hit && el.contains(hit)), hit: hit && hit.tagName }
  })
  check('desktop control is not covered', top.ok, JSON.stringify(top))
  await context.close()
}

await browser.close()

if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n` + failures.map((f) => ` - ${f}`).join('\n'))
  process.exit(1)
}
console.log('\nAll motion e2e checks passed.')
