import { NextResponse } from 'next/server'

/**
 * GET /api/app-download — the "Download app" button on the public home page.
 *
 * Redirects to the Android APK, published as the `app-latest` GitHub release.
 * Going through this route (instead of linking the file directly) means the
 * file's real location can change without touching the button.
 * `APK_DOWNLOAD_URL` overrides the default location if it ever moves.
 *
 * To ship a new APK: `gh release upload app-latest je-academy.apk --clobber
 * --repo sharab-k/Mock-01` — the link stays the same.
 * (Supabase Storage was tried first, but the free plan caps a file at 50 MB
 * and the APK is ~53 MB.)
 */
export const dynamic = 'force-dynamic'

const DEFAULT_APK_URL = 'https://github.com/sharab-k/Mock-01/releases/download/app-latest/je-academy.apk'

export function GET() {
  const url = process.env.APK_DOWNLOAD_URL || DEFAULT_APK_URL
  // 302, not 301: a permanent redirect would be cached by browsers and break a future move.
  return NextResponse.redirect(url, 302)
}
