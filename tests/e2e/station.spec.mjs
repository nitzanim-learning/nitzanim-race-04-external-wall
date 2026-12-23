import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';

const testPin = '6042';
const testDigest = createHash('sha256').update(testPin).digest('hex');
const supabase = /^https:\/\/[^/]+\.supabase\.co\//;
test.use({serviceWorkers:"block"});

test.beforeEach(async ({ context }) => {
  await context.route(supabase, route => route.fulfill({json:[],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}}));
});

test('three open rounds, game points and distinct throws keep the same race completion', async ({ page }) => {
  const errors=[]; page.on('pageerror',error=>errors.push(error.message));
  const reported=[];page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/race_progress'))reported.push(request.postDataJSON());});
  await page.goto('/');
  await page.locator('#voice-start').click();
  const mode=page.locator('#voice-mode');
  if(await mode.isVisible() && await mode.getAttribute('aria-pressed')==='false')await mode.click();
  await expect(page.locator('#voice-count')).toHaveText('סיבוב 1 מתוך 3');
  await page.locator('#voice-answer').fill('תשובה לא במאגר');
  await page.locator('#voice-throw').click();
  await expect(page.locator('#voice-status')).toContainText('לא מצאנו');
  await expect(page.locator('#voice-score')).toHaveText('0');
  for(const [answer,score,distance] of [['מיכל',40,8],['אבישג סמברג',155,23],['Donna Strickland',270,23]]){
    await page.locator('#voice-answer').fill(answer);
    await page.locator('#voice-throw').click();
    await expect(page.locator('#voice-score')).toHaveText(String(score));
    await expect(page.locator('#voice-range')).toContainText(String(distance));
    await expect(page.locator('#passed')).toBeHidden();
    await page.reload();
    await expect(page.locator('#voice-score')).toHaveText(String(score));
    await page.locator('#voice-next').click();
  }
  await expect(page.locator('#voice-result-title')).toHaveText('עקפתן את היריבה!');
  await page.locator('#voice-finish').click();
  await expect(page.locator('#next-code')).toHaveText(/^NIZ-4[A-Z0-9]{2}$/);
  await expect(page.locator('.found-letter')).toHaveText('נ');
  await expect(page.locator('#next-link')).toHaveAttribute('href','https://nitzanim-learning.github.io/nitzanim-race-hub/');
  await expect(page.locator('.race-return-nav .race-return-map')).toHaveAttribute('href','https://nitzanim-learning.github.io/nitzanim-race-hub/#stations-heading');
  await page.locator('[data-station-practice] summary').click();
  await page.locator('[data-practice-skip]').click();
  expect(await page.evaluate(()=>localStorage.getItem('nitzanim_v1_station04_complete'))).toBe('true');
  await page.reload();
  await expect(page.locator('#passed')).toBeVisible();
  expect(reported.length).toBeLessThanOrEqual(1);
  expect(reported.every(payload=>!Object.hasOwn(payload,'score'))).toBe(true);
  expect(errors).toEqual([]);
});

test('the local timer closes the round without awarding points', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('#voice-start').click();
  await page.clock.fastForward(46_000);
  await expect(page.locator('#voice-range')).toContainText('הזמן נגמר');
  await expect(page.locator('#voice-score')).toHaveText('0');
  await page.locator('#voice-next').click();
  await expect(page.locator('#voice-count')).toHaveText('סיבוב 2 מתוך 3');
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
  await expect(page.locator('#voice-context')).toContainText('רמז:');
  await expect(page.locator('#voice-score')).toHaveText('0');
  await expect(page.locator('#passed')).toBeHidden();
});
