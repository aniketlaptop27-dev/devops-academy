import { describe, expect, it } from 'vitest'
import { parseServerEnv } from '@/lib/env/server'

describe('parseServerEnv', () => {
  it('accepts a minimal valid environment and applies defaults', () => {
    const env = parseServerEnv({ DATABASE_URL: 'file:./data/test.db' })
    expect(env.APP_URL).toBe('http://localhost:3000')
    expect(env.GEMINI_MODEL).toBe('gemini-3.5-flash-lite')
    expect(env.NODE_ENV).toBe('development')
  })

  it('rejects a missing DATABASE_URL with a helpful message', () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL/)
  })

  it('rejects a non-SQLite connection string', () => {
    expect(() => parseServerEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(/SQLite/)
  })

  it('never includes secret values in the error message', () => {
    try {
      parseServerEnv({ DATABASE_URL: 'mysql://user:supersecret@host/db' })
    } catch (e) {
      expect(String(e)).not.toContain('supersecret')
    }
  })
})
