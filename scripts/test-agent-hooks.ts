/**
 * .claude/hooks/restrict-write-dirs.sh: Edit and Write may touch the session's checkout,
 * ../permapress-api beside the main checkout, and the main checkout's memory folder. A session in
 * a worktree under .claude/worktrees gets the same API and memory roots as the main checkout.
 * Run: bun scripts/test-agent-hooks.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const HOOK = resolve('.claude/hooks/restrict-write-dirs.sh')

// realpath: on macOS the temp folder is behind the /var -> /private/var link, and the hook
// compares physical paths.
const root = realpathSync(mkdtempSync(join(tmpdir(), 'agent-hooks-')))
const home = join(root, 'home')
const main = join(root, 'permapress')
const api = join(root, 'permapress-api')
const worktree = join(main, '.claude/worktrees/w')
const memory = join(home, '.claude/projects', main.replaceAll('/', '-'), 'memory')

const git = (...args: string[]) => {
  const r = spawnSync('git', args, { cwd: main, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
}

/** True when the hook allows a write to `file` in a session whose project dir is `project`. */
const allowed = (project: string, file: string) => {
  const r = spawnSync('bash', [HOOK], {
    input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: file } }),
    env: { PATH: process.env.PATH, HOME: home, CLAUDE_PROJECT_DIR: project },
    encoding: 'utf8',
  })
  assert.equal(r.status, 0, r.stderr)
  if (r.stdout.trim() === '') return true
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'deny')
  return false
}

try {
  mkdirSync(main)
  mkdirSync(api)
  mkdirSync(home)
  git('init', '-q')
  writeFileSync(join(main, 'a'), '1')
  git('add', '-A')
  git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'a')
  git('worktree', 'add', '-q', worktree)

  for (const [label, project] of [['main checkout', main], ['worktree', worktree]]) {
    assert.ok(allowed(project, join(project, 'new/file.ts')), `${label}: its own tree`)
    assert.ok(allowed(project, 'relative/file.ts'), `${label}: a relative path`)
    assert.ok(allowed(project, join(api, 'config/settings.py')), `${label}: ../permapress-api`)
    assert.ok(allowed(project, join(memory, 'note.md')), `${label}: the project memory folder`)
    assert.ok(!allowed(project, join(root, 'elsewhere/file.ts')), `${label}: outside every root`)
    assert.ok(!allowed(project, join(home, '.claude/settings.json')), `${label}: ~/.claude`)
    assert.ok(!allowed(project, join(project, '../../escape.ts')), `${label}: .. out of the tree`)
  }

  // The worktree's own siblings are not the API clone, and its path keys no memory folder.
  assert.ok(!allowed(worktree, join(main, '.claude/worktrees/permapress-api/x')), 'worktree sibling')
  const worktreeMemory = join(home, '.claude/projects', worktree.replaceAll('/', '-'), 'memory')
  assert.ok(!allowed(worktree, join(worktreeMemory, 'note.md')), "the worktree's own memory key")

  // The main checkout's files are outside a worktree session's roots.
  assert.ok(!allowed(worktree, join(main, 'a')), 'main checkout from a worktree')

  console.log('agent hooks: ok')
} finally {
  rmSync(root, { recursive: true, force: true })
}
