import { expect, test, type Page } from '@playwright/test'
import { profile } from './fixtures/analytics'
import { session, signIn, storageKey } from './fixtures/session'

const token = 'Aa_-0123456789'.repeat(3) + 'Z'
const sharedPath = `/shared/${token}`
const callbackHash = `#access_token=${session.access_token}&refresh_token=test&expires_in=3600&token_type=bearer`
const draft = {
  id: 'draft', revision: 1, state: 'refining', content: profile, questions_generated: true,
  questions: [{ id: 'q1', status: 'pending', text: 'Which project?', answer: null }],
}

async function mockWorkspace(page: Page) {
  await page.route('**/api/auth/me', route => route.fulfill({ json: { user: session.user } }))
  await page.route('**/api/profile/draft', route => route.fulfill({ json: { draft } }))
  await page.route('**/api/profile/sharing', route => route.fulfill({ json: { sharing: { enabled: false, url: null } } }))
  await page.route('**/auth/v1/logout**', route => route.fulfill({ status: 204 }))
}

test('anonymous workspace visits redirect to login without private requests', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/api/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  for (const path of ['/', '/login', '/upload', '/profile', '/?page=profile']) {
    await page.goto(path)
    await expect(page).toHaveURL('/login')
    await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible()
  }
  expect(requests).toEqual([])
})

test('unknown nested routes show a public 404 and a way home', async ({ page }) => {
  await page.goto('/unknown/section')
  await expect(page.getByRole('heading', { name: /404/ })).toBeVisible()
  await page.getByRole('link', { name: 'Go home' }).click()
  await expect(page).toHaveURL('/login')
})

test('the original site-root callback restores the session before redirecting', async ({ page }) => {
  await mockWorkspace(page)
  await page.route('**/auth/v1/user', route => route.fulfill({ json: session.user }))
  await page.goto('/' + callbackHash)
  await expect(page.getByText('Upload your resume')).toBeVisible()
  await expect(page).toHaveURL('/upload')
})

test('malformed and revoked shares stay public and unavailable, outages can retry', async ({ page }) => {
  const requests: string[] = []
  let revoked = false
  await page.route('**/api/**', route => {
    requests.push(new URL(route.request().url()).pathname)
    return route.fulfill({ status: revoked ? 404 : 503, json: {} })
  })
  const unavailable = page.getByRole('heading', { name: 'Shared profile unavailable' })
  for (const path of ['/shared', '/shared/short', sharedPath + '/extra']) {
    await page.goto(path)
    await expect(unavailable).toBeVisible()
  }
  expect(requests).toEqual([])
  await page.goto(sharedPath)
  const retry = page.getByRole('button', { name: 'Try again' })
  await expect(retry).toBeVisible()
  revoked = true
  await retry.click()
  await expect(unavailable).toBeVisible()
  await expect(retry).toHaveCount(0)
  expect(new Set(requests)).toEqual(new Set([`/api/shared/profiles/${token}`]))
})

for (const method of ['email', 'Google']) {
  test(`My profile keeps the destination through ${method} sign-in`, async ({ page, baseURL }) => {
    await mockWorkspace(page)
    await page.route('**/api/shared/profiles/**', route => route.fulfill({ status: 404, json: {} }))
    await page.goto(sharedPath)
    await page.getByRole('link', { name: 'My profile' }).click()
    await expect(page).toHaveURL('/login')
    const endpoint = method === 'email' ? 'otp' : 'authorize'
    const pattern = `**/auth/v1/${endpoint}**`
    await page.route(pattern, route => route.fulfill({ json: {} }))
    const request = page.waitForRequest(pattern)
    if (method === 'email') {
      await page.getByLabel('Email address').fill(session.user.email)
      await page.getByRole('button', { name: 'Email me a magic link' }).click()
      await expect(page.getByRole('status')).toContainText('Check your email')
    } else {
      await page.getByRole('button', { name: 'Continue with Google' }).click()
    }
    const callback = new URL((await request).url()).searchParams.get('redirect_to')
    expect(callback).toBe(`${baseURL}/profile`)
    await page.route('**/auth/v1/user', route => route.fulfill({ json: session.user }))
    await page.goto(callback + callbackHash)
    await expect(page.getByRole('heading', { name: profile.fullName! })).toBeVisible()
    // Supabase clears the fragment after consuming the callback. Chromium may retain an empty '#'.
    await expect(page).toHaveURL(url => url.origin === baseURL && url.pathname === '/profile' && !url.hash && !url.search)
  })
}

test.describe('candidate session', () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!)
    await mockWorkspace(page)
  })

  test('shared links bypass verification even when signed in and lead to the visitor’s own workspace', async ({ page }) => {
    const privateRequests: string[] = []
    page.on('request', request => {
      if (/\/api\/(auth|profile)\//.test(request.url())) privateRequests.push(request.url())
    })
    await page.route(`**/api/shared/profiles/${token}`, route => route.fulfill({
      json: { profileRevision: 1, profile: { ...profile, fullName: 'Public candidate' } },
    }))
    await page.route('**/api/shared/profiles/*/analytics', route => route.fulfill({ json: { profileRevision: 1, analytics: null } }))
    await page.goto(sharedPath)
    const heading = page.getByRole('heading', { name: 'Public candidate' })
    await expect(heading).toBeVisible()
    await page.reload()
    await expect(heading).toBeVisible()
    expect(privateRequests).toEqual([])
    await page.getByRole('link', { name: 'My profile' }).click()
    await expect(page).toHaveURL('/profile')
    await expect(page.getByRole('heading', { name: profile.fullName! })).toBeVisible()
    await page.goBack()
    await expect(heading).toBeVisible()
    await page.getByRole('link', { name: 'Upload resume' }).click()
    await expect(page).toHaveURL('/upload')
  })

  test('root and login default to upload, history and reload restore protected pages', async ({ page }) => {
    for (const path of ['/login', '/']) {
      await page.goto(path)
      await expect(page).toHaveURL('/upload')
    }
    await page.getByText('View private draft').click()
    await expect(page).toHaveURL('/profile')
    await page.goBack()
    await expect(page).toHaveURL('/upload')
    await page.goForward()
    await expect(page).toHaveURL('/profile')
    await page.reload()
    await expect(page.getByRole('heading', { name: profile.fullName! })).toBeVisible()
    await page.getByText('Upload resume', { exact: true }).click()
    await expect(page).toHaveURL('/upload')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL('/login')
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible()
    await expect(page).toHaveURL('/login')
  })

  test('a missing private draft offers a return to upload', async ({ page }) => {
    await page.route('**/api/profile/draft', route => route.fulfill({ status: 404, json: { error: 'No draft' } }))
    await page.goto('/profile')
    await expect(page.getByRole('alert')).toContainText('No draft')
    await page.getByRole('button', { name: 'Back to upload' }).click()
    await expect(page).toHaveURL('/upload')
  })

  test('sign-out respects unsaved review edits and removes the workspace after confirmation', async ({ page }) => {
    await page.route('**/api/profile/draft', route => route.fulfill({ json: { draft: { ...draft, state: 'review' } } }))
    await page.goto('/profile')
    await page.locator('summary').filter({ hasText: 'Headline' }).click()
    const headline = page.getByRole('textbox', { name: 'Headline', exact: true })
    await headline.fill('Unsaved headline')
    await expect(page.getByText(/You have unsaved edits/)).toBeVisible()
    const signOut = page.getByRole('button', { name: 'Sign out' })
    page.once('dialog', dialog => dialog.dismiss())
    await signOut.click()
    await expect(headline).toHaveValue('Unsaved headline')
    page.once('dialog', dialog => dialog.accept())
    await signOut.click()
    await expect(page).toHaveURL('/login')
    await expect(headline).toHaveCount(0)
  })

  test('a late upload response cannot redirect a visitor who already went back', async ({ page }) => {
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route('**/api/resumes', async route => {
      await pending
      await route.fulfill({ json: { resume: { processing_status: 'parsed' } } })
    })
    await page.goto('/shared/unavailable')
    await page.getByRole('link', { name: 'Upload resume' }).click()
    await page.locator('input[type=file]').setInputFiles({ name: 'resume.pdf', mimeType: 'application/pdf', buffer: Buffer.from('sample') })
    const upload = page.waitForRequest('**/api/resumes')
    await page.getByRole('button', { name: 'Upload resume' }).click()
    await upload
    await page.goBack()
    await expect(page.getByText('Shared profile unavailable')).toBeVisible()
    const response = page.waitForResponse('**/api/resumes')
    release()
    await (await response).finished()
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await expect(page).toHaveURL('/shared/unavailable')
  })

  test('a failed verification blocks drafts, retry waits for the current bearer token', async ({ page }) => {
    const tokens: string[] = []
    let drafts = 0
    page.on('request', request => { if (request.url().endsWith('/api/profile/draft')) drafts++ })
    let retrying = false
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route('**/api/auth/me', async route => {
      tokens.push(route.request().headers().authorization)
      if (!retrying) return route.fulfill({ status: 503, json: { error: 'Service offline' } })
      await pending
      await route.fulfill({ json: { user: session.user } })
    })
    await page.goto('/profile')
    await expect(page.getByRole('alert')).toContainText('Service offline')
    retrying = true
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByText('Verifying your session...')).toBeVisible()
    expect(drafts).toBe(0)
    release()
    await expect(page.getByRole('heading', { name: profile.fullName! })).toBeVisible()
    expect(new Set(tokens)).toEqual(new Set([`Bearer ${session.access_token}`]))
  })

  test('a changed session must pass verification again and can sign out on rejection', async ({ page }) => {
    await page.goto('/upload')
    await expect(page.getByText('Upload your resume')).toBeVisible()
    await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { error: 'Expired session' } }))
    await page.evaluate(({ session, storageKey }) => {
      const channel = new BroadcastChannel(storageKey)
      channel.postMessage({ event: 'TOKEN_REFRESHED', session: { ...session, access_token: 'changed' } })
      channel.close()
    }, { session, storageKey })
    await expect(page.getByRole('alert')).toContainText('Expired session')
    await expect(page.getByText('Upload your resume')).toHaveCount(0)
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL('/login')
  })

  test('only a confirmed parse opens the draft, with unsaved answer protection on Back', async ({ page }) => {
    await page.route('**/api/resumes', route => route.fulfill({ json: { resume: { id: 'stored', processing_status: 'parsing_failed' } } }))
    await page.route('**/api/resumes/stored/parse', route => route.fulfill({ json: { resume: { processing_status: 'parsed' } } }))
    await page.goto('/upload')
    await page.locator('input[type=file]').setInputFiles({ name: 'resume.pdf', mimeType: 'application/pdf', buffer: Buffer.from('sample') })
    await page.getByRole('button', { name: 'Upload resume' }).click()
    await expect(page.getByText('Retry profile generation', { exact: true })).toBeVisible()
    await expect(page).toHaveURL('/upload')
    await page.getByText('Retry profile generation', { exact: true }).click()
    await expect(page).toHaveURL('/profile')
    const answer = page.getByLabel('Which project?')
    await answer.fill('Unsaved')
    await expect(page.getByText(/unsaved answer text/)).toBeVisible()
    page.once('dialog', dialog => dialog.dismiss())
    await page.goBack()
    await expect(page).toHaveURL('/profile')
    await expect(answer).toHaveValue('Unsaved')
    page.once('dialog', dialog => dialog.accept())
    await page.getByText('Upload resume', { exact: true }).click()
    await expect(page).toHaveURL('/upload')
  })
})
