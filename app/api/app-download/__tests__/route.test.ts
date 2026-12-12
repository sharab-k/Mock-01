import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

describe('GET /api/app-download', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('redirects to the APK on the app-latest GitHub release', () => {
    vi.stubEnv('APK_DOWNLOAD_URL', '')
    const res = GET()
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(
      'https://github.com/sharab-k/Mock-01/releases/download/app-latest/je-academy.apk',
    )
  })

  it('prefers APK_DOWNLOAD_URL when it is set', () => {
    vi.stubEnv('APK_DOWNLOAD_URL', 'https://cdn.example.com/je.apk')
    expect(GET().headers.get('location')).toBe('https://cdn.example.com/je.apk')
  })
})
