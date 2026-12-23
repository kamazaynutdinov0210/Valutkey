import { expect, test, type Page } from '@playwright/test'
import { createVault, lockNow, MASTER, tab } from './helpers'

/** Everything the page still holds in JavaScript memory, after the browser has cleaned up. */
async function heap(page: Page): Promise<string> {
  const cdp = await page.context().newCDPSession(page)
  const parts: string[] = []
  cdp.on('HeapProfiler.addHeapSnapshotChunk', (m) => parts.push(m.chunk))
  await cdp.send('HeapProfiler.enable')
  for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false })
  await cdp.detach()
  return parts.join('')
}

// The strength meter's library kept the last password it rated, so it outlived the lock. JavaScript can't promise
// that memory is wiped (SECURITY.md), but nothing of ours may hold on to a password.
test('a locked vault holds no typed password in memory', async ({ page }) => {
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Example Bank')
  await page.getByLabel('Password', { exact: true }).fill('Marzipan-Tundra-4471')
  await expect(page.getByText(/strong|okay|weak/i).first()).toBeVisible() // the password has been rated
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(tab(page, 'Vault')).toBeVisible()
  expect(await heap(page)).toContain('Marzipan-Tundra-4471') // open vault: proves the search works
  await lockNow(page)
  const after = await heap(page)
  expect(after.includes('Marzipan-Tundra-4471')).toBe(false)
  expect(after.includes(MASTER)).toBe(false)
})
