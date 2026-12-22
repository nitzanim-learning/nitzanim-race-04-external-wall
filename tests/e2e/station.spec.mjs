import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';

const testPin = '6042';
const testDigest = createHash('sha256').update(testPin).digest('hex');
const supabase = /^https:\/\/[^/]+\.supabase\.co\//;
test.use({serviceWorkers:"block"});

test.beforeEach(async ({ context }) => {
  await context.route(supabase, route => route.fulfill({json:[],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}}));
});

test('every member, separate choice, shared reflection, same completion and free route', async ({ page }) => {
  const errors=[]; page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await page.locator('#voice-team').selectOption('20');
  await page.locator('#voice-case').selectOption('fairness');
  await page.locator('#voice-start').click();
  const mode=page.locator('#voice-mode');
  if(await mode.isVisible() && await mode.getAttribute('aria-pressed')==='false')await mode.click();
  for(let i=0;i<20;i++){
    await expect(page.locator('#voice-count')).toHaveText(`תור ${i+1} מתוך 20`);
    await expect(page.locator('#voice-clue')).toBeHidden();
    await page.locator('#voice-reveal').click();
    await expect(page.locator('#voice-clue')).toBeVisible();
    await page.locator('#voice-options button').nth(i%3).click();
    if(i===0)await expect(page.locator('#voice-range')).toContainText('רחוק');
    await expect(page.locator('#passed')).toBeHidden();
    await page.locator('#voice-reveal').click();
  }
  await expect(page.locator('#voice-turn-summary')).toHaveText('כל 20 המשתתפות קיבלו תור.');
  await expect(page.locator('#voice-finish')).toBeDisabled();
  await page.locator('#voice-guard').selectOption('0');
  await expect(page.locator('#voice-finish')).toBeDisabled();
  await page.locator('#voice-guard').selectOption('1');
  await page.locator('#voice-finish').click();
  await expect(page.locator('#next-code')).toHaveText(/^NIZ-4[A-Z0-9]{2}$/);
  await expect(page.locator('.found-letter')).toHaveText('נ');
  await expect(page.locator('#next-link')).toHaveAttribute('href','https://nitzanim-learning.github.io/nitzanim-race-hub/');
  await page.locator('[data-station-practice] summary').click();
  await page.locator('[data-practice-skip]').click();
  expect(await page.evaluate(()=>localStorage.getItem('nitzanim_v1_station04_complete'))).toBe('true');
  await page.reload();
  await expect(page.locator('#passed')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the same local facilitator code opens both tools; no production credential is used by tests', async ({ page, context }) => {
  await context.route('**/js/race-assist.js',async r=>{
    const res=await r.fetch();const text=(await res.text()).replace(/(const digest = ')[a-f0-9]{64}/u,`$1${testDigest}`);
    await r.fulfill({response:res,body:text});
  });
  await page.goto('/');
  await page.locator('#station-mark').focus();await page.keyboard.press('Enter');
  await expect(page.locator('#staff-dialog')).toBeVisible();
  await page.locator('#staff-pin').fill('8888');
  await page.locator('#staff-form button[type="submit"]').click();
  await expect(page.locator('#staff-message')).not.toBeEmpty();
  await page.locator('#staff-pin').fill(testPin);
  await page.locator('#staff-form button[type="submit"]').click();
  await expect(page.locator('#staff-wall')).toBeVisible();
  await page.locator('#staff-close').click();
  await page.locator('#voice-start').click();
  await page.locator('.race-assist-button').click();
  await page.locator('.race-assist-dialog input').fill(testPin);
  await page.locator('.race-assist-dialog button[type=submit]').click();
  await expect(page.locator('#voice-clue')).toBeVisible();
  await expect(page.locator('#passed')).toBeHidden();
});
