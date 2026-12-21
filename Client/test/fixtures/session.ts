import type { BrowserContext } from '@playwright/test'

export const storageKey = 'sb-analytics-test-auth-token'
const expires = Math.floor(Date.now() / 1000) + 3600
export const session = {
  access_token: ['eyJhbGciOiJub25lIn0', Buffer.from(JSON.stringify({ sub: 'owner', exp: expires })).toString('base64url'), 'test'].join('.'),
  refresh_token: 'test-refresh', expires_in: 3600, expires_at: expires, token_type: 'bearer',
  user: { id: 'owner', aud: 'authenticated', role: 'authenticated', email: 'owner@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' },
}

export async function signIn(context: BrowserContext, baseURL: string) {
  await context.setStorageState({
    cookies: [],
    origins: [{ origin: baseURL, localStorage: [{ name: storageKey, value: JSON.stringify(session) }] }],
  })
}
