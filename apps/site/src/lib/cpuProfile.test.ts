import { describe, expect, test } from 'bun:test'
import { profileRequested, summarizeProfile, type CpuProfile } from './cpuProfile'

const at = (path: string) => new URL(`https://permapress.xyz${path}`)

describe('profileRequested', () => {
  test('only the matching token turns a profile on', () => {
    expect(profileRequested(at('/posts?profile=s3cret'), 's3cret')).toBe(true)
    expect(profileRequested(at('/posts?profile=s3cre'), 's3cret')).toBe(false)
    expect(profileRequested(at('/posts?profile=nope!!'), 's3cret')).toBe(false)
    expect(profileRequested(at('/posts'), 's3cret')).toBe(false)
  })

  test('with no token configured, the parameter is ignored', () => {
    expect(profileRequested(at('/posts?profile=anything'), undefined)).toBe(false)
    expect(profileRequested(at('/posts?profile='), '')).toBe(false)
  })
})

describe('summarizeProfile', () => {
  const frame = (functionName: string, lineNumber = 0) => ({
    functionName,
    url: 'file:///var/task/node_modules/parse5/dist/index.js',
    lineNumber,
  })
  // root → render → extractBody → parse (recursing once), plus idle and GC beside render.
  const profile: CpuProfile = {
    nodes: [
      { id: 1, callFrame: { functionName: '(root)', url: '', lineNumber: -1 }, children: [2, 6, 7] },
      { id: 2, callFrame: frame('render', 9), children: [3] },
      { id: 3, callFrame: frame('extractBody', 19), children: [4] },
      { id: 4, callFrame: frame('parse', 29), children: [5] },
      { id: 5, callFrame: frame('parse', 29), children: [] },
      { id: 6, callFrame: { functionName: '(idle)', url: '', lineNumber: -1 } },
      { id: 7, callFrame: { functionName: '(garbage collector)', url: '', lineNumber: -1 } },
    ],
    startTime: 0,
    endTime: 10_000,
    samples: [5, 5, 4, 3, 2, 6, 7],
    timeDeltas: [1000, 1000, 1000, 1000, 1000, 3000, 2000],
  }

  test('splits work from idle and GC, and ranks self and inclusive time', () => {
    const lines = summarizeProfile(profile)
    expect(lines[0]).toBe('sampled=10ms work=5ms idle=3ms gc=2ms program=0ms')
    expect(lines).toContain('self=3ms 30% parse parse5/dist/index.js:30')
    expect(lines).toContain('incl=5ms 50% render parse5/dist/index.js:10')
    expect(lines).toContain('incl=4ms 40% extractBody parse5/dist/index.js:20')
  })

  test('a function that recurses counts each sample once', () => {
    expect(summarizeProfile(profile)).toContain('incl=3ms 30% parse parse5/dist/index.js:30')
  })
})
