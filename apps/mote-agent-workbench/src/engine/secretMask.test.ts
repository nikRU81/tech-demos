import { describe, expect, test } from 'vitest'
import { seedHome } from './homeFs.ts'
import { heldSecrets, resolveSecret, scrub } from './secretMask.ts'
import { trackedSnapshot } from './gitHome.ts'

describe('secretMask', () => {
  test('deeper .env overrides parent values', () => {
    const home = seedHome()
    const held = heldSecrets(home)
    expect(held.PAGERDUTY_TOKEN).toBe('pd_skill_obs_override_12')
    expect(held.HARBOR_DEPLOY_KEY).toBe('dk_live_ship_44bb19')
    const nested = resolveSecret(home, 'PAGERDUTY_TOKEN', 'skills/observability')
    expect(nested?.source).toBe('skills/observability/.env')
  })

  test('masks exact values of four or more characters', () => {
    const home = seedHome()
    const text = scrub(home, 'token pd_live_n0rth_77c1aa and short xx')
    expect(text).toContain('$PAGERDUTY_TOKEN')
    expect(text).not.toContain('pd_live_n0rth_77c1aa')
  })

  test('does not mask values shorter than four characters', () => {
    const home = seedHome()
    home.write('.env', 'PIN=abc\n')
    expect(scrub(home, 'pin abc stays')).toBe('pin abc stays')
  })

  test('git snapshot excludes .env files', () => {
    const home = seedHome()
    const snap = trackedSnapshot(home)
    expect(Object.keys(snap).some((path) => path.endsWith('.env'))).toBe(false)
    expect(snap['BODY.md']).toBeTruthy()
  })
})
