/** Accepts YouTube watch/short/embed links and returns the 11-character id. */
export function parseYouTubeId(url: string): string | null {
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\.|^m\./, '')
    let vid: string | null = null
    if (host === 'youtu.be') vid = u.pathname.slice(1)
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') vid = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] ?? null
    return vid && /^[A-Za-z0-9_-]{11}$/.test(vid) ? vid : null
  } catch {
    return null
  }
}

