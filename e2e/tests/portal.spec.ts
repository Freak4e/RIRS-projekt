import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

function fixtureName(name: string) {
  return `${name}-${randomUUID().slice(0, 8)}`
}

async function submitLogin(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Geslo').fill(password)
  await page.getByRole('button', { name: 'Prijava' }).click()
}

async function loginAsAdmin(page: Page) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Nastavi ADMIN_EMAIL in ADMIN_PASSWORD za izolirano testno bazo.')
  }
  await page.goto('/prijava')
  await submitLogin(page, ADMIN_EMAIL, ADMIN_PASSWORD)
  await expect(page.getByRole('heading', { name: 'Projekti', exact: true })).toBeVisible()
}

async function openProjectForm(page: Page, title: string, year?: string) {
  await page.getByRole('link', { name: 'Projekti', exact: true }).click()
  await page.getByRole('link', { name: 'Dodaj projekt' }).click()
  await page.getByLabel(/^Naslov/).fill(title)
  if (year) await page.getByLabel('Leto izdaje').fill(year)
}

async function createProject(page: Page) {
  await page.getByRole('button', { name: 'Dodaj projekt' }).click()
  await expect(page).toHaveURL(/\/projekti\/\d+$/)
  await expect(page.getByRole('heading', { name: 'Podatki o projektu' })).toBeVisible()
}

test('prijava zavrne napačno geslo, odjava pa zapre dostop do projektov', async ({ page }) => {
  await page.goto('/projekti')
  await expect(page).toHaveURL(/\/prijava$/)
  await submitLogin(page, 'neobstojec@example.invalid', 'Napacno-geslo')
  await expect(page.getByRole('alert')).toHaveText('Napačen email ali geslo.')

  await loginAsAdmin(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Projekti', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Odjava' }).click()
  await expect(page).toHaveURL(/\/prijava$/)
  await page.goto('/projekti')
  await expect(page).toHaveURL(/\/prijava$/)
})

test('administrator ustvari projekt, ga najde in shrani spremembe', async ({ page }) => {
  const title = fixtureName('E2E-knjiga')
  await loginAsAdmin(page)
  await openProjectForm(page, title, '2080')
  await createProject(page)
  await page.getByRole('link', { name: /Nazaj na projekte/ }).click()
  await page.getByRole('searchbox').fill(title)
  await page.getByRole('link', { name: title, exact: true }).click()
  const year = page.getByLabel('Leto izdaje')
  await expect(year).toHaveValue('2080')
  await year.fill('2081')
  await page.getByRole('button', { name: 'Shrani spremembe' }).click()
  await expect(page.getByRole('button', { name: 'Shrani spremembe' })).toBeEnabled()
  await page.reload()
  await expect(page.getByLabel(/^Naslov/)).toHaveValue(title)
  await expect(year).toHaveValue('2081')
})

test('administrator doda avtorja in ga poveže s projektom', async ({ page }) => {
  const surname = fixtureName('E2E-Avtor')
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'Avtorji', exact: true }).click()
  await page.getByRole('link', { name: 'Dodaj avtorja' }).click()
  await page.getByLabel('Ime', { exact: true }).fill('Ana')
  await page.getByLabel('Priimek', { exact: true }).fill(surname)
  await page.getByRole('button', { name: 'Dodaj avtorja' }).click()
  await expect(page).toHaveURL(/\/avtorji\/\d+$/)

  await openProjectForm(page, fixtureName('E2E-z-avtorjem'))
  await page.locator('summary').getByText('Avtorji', { exact: true }).click()
  await page.getByRole('checkbox', { name: `Ana ${surname}` }).check()
  await createProject(page)
  await page.reload()
  const authors = page.locator('summary').filter({ hasText: /^Avtorji/ })
  await expect(authors).toContainText('(1)')
  await authors.click()
  await expect(page.getByRole('checkbox', { name: `Ana ${surname}` })).toBeChecked()
})

test('novi urednik po dodelitvi vidi svoj projekt in nima dostopa do statistike', async ({ page }) => {
  const surname = fixtureName('E2E-Urednik')
  const email = `${surname.toLowerCase()}@example.invalid`
  const password = randomUUID()
  const assignedTitle = fixtureName('E2E-dodeljen')
  const otherTitle = fixtureName('E2E-nedodeljen')
  await loginAsAdmin(page)
  await openProjectForm(page, otherTitle)
  await createProject(page)

  await page.getByRole('link', { name: 'Uporabniki', exact: true }).click()
  await page.getByRole('button', { name: 'Nov uporabnik' }).click()
  await page.getByLabel('Ime', { exact: true }).fill('Iva')
  await page.getByLabel('Priimek', { exact: true }).fill(surname)
  await page.getByLabel('E-poštni naslov').fill(email)
  await page.getByLabel(/^Začetno geslo/).fill(password)
  await page.getByRole('button', { name: 'Ustvari račun' }).click()
  const account = page.getByRole('row').filter({ hasText: email })
  await account.getByRole('checkbox', { name: 'Urednik', exact: true }).check()
  await account.getByRole('button', { name: 'Shrani vloge' }).click()
  await expect(page.getByText(`Vloge za ${email} so shranjene.`, { exact: true })).toBeVisible()

  await openProjectForm(page, assignedTitle)
  await page.locator('summary').filter({ hasText: /^Dodeljeni uredniki/ }).click()
  await page.getByRole('checkbox', { name: `Iva ${surname}` }).check()
  await createProject(page)
  await page.getByRole('button', { name: 'Odjava' }).click()
  await submitLogin(page, email, password)
  await expect(page.getByRole('link', { name: assignedTitle, exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: otherTitle, exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Statistika' })).toHaveCount(0)
  await page.goto('/statistika')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('table', { name: 'Projekti po letu izdaje' })).toHaveCount(0)
})

test('statistika prikaže projekte po letih in upošteva izbrano obdobje', async ({ page }) => {
  const firstYear = 7000 + Math.floor(Math.random() * 2000)
  const nextYear = firstYear + 1
  await loginAsAdmin(page)
  await openProjectForm(page, fixtureName('E2E-statistika'), String(firstYear))
  await createProject(page)
  await openProjectForm(page, fixtureName('E2E-statistika'), String(nextYear))
  await createProject(page)

  await page.getByRole('link', { name: 'Statistika' }).click()
  const table = page.getByRole('table', { name: 'Projekti po letu izdaje' })
  const first = table.getByRole('cell', { name: String(firstYear), exact: true })
  const next = table.getByRole('cell', { name: String(nextYear), exact: true })
  await expect(first).toBeVisible()
  await expect(next).toBeVisible()
  await page.getByLabel('Od leta').fill(String(firstYear))
  await page.getByLabel('Do leta').fill(String(firstYear))
  await page.getByRole('button', { name: 'Prikaži statistiko' }).click()
  await expect(next).toHaveCount(0)
  await expect(first).toBeVisible()
  await expect(table.getByRole('row')).toHaveCount(3)
  await page.getByRole('button', { name: 'Počisti' }).click()
  await expect(first).toBeVisible()
  await expect(next).toBeVisible()
})
