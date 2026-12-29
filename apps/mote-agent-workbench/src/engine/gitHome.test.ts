import { describe, expect, test } from 'vitest'
import { seedHome } from './homeFs.ts'
import { GitHome } from './gitHome.ts'

describe('gitHome', () => {
  test('commit records BODY.md changes and show returns a unified diff', () => {
    const home = seedHome()
    const git = new GitHome(home)
    git.init()
    home.write('BODY.md', `${home.read('BODY.md')}\nnew fact\n`)
    const commit = git.commit('learn fact')
    expect(commit.changed).toContain('BODY.md')
    const shown = git.show(commit.id)
    expect(shown.diffs[0]?.text).toContain('+new fact')
    expect(commit.stat).toContain('BODY.md')
  })

  test('revert restores prior file state as a new commit', () => {
    const home = seedHome()
    const git = new GitHome(home)
    git.init()
    const before = home.read('BODY.md')
    home.write('BODY.md', `${before}\nrevert me\n`)
    const change = git.commit('add line')
    git.revert(change.id)
    expect(home.read('BODY.md')).toBe(before)
    expect(git.log()[0]?.message).toContain('Revert')
    expect(git.commits.length).toBe(3)
  })

  test('env files never enter a commit', () => {
    const home = seedHome()
    const git = new GitHome(home)
    const init = git.init()
    expect(init.changed.some((path) => path.endsWith('.env'))).toBe(false)
    home.write('.env', 'PAGERDUTY_TOKEN=changed_value_9999\n')
    const next = git.commit('secret edit')
    expect(next.changed).not.toContain('.env')
  })
})
