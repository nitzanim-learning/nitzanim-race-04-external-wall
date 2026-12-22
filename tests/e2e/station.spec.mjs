import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const done = 'nitzanim_v1_station04_complete';
const site = process.env.STATION_URL || 'http://127.0.0.1:4174/';
const origin = new URL(site).origin;
let browserErrors, writes;

test.beforeEach(async ({page, context}) => {
  browserErrors = []; writes = [];
  await page.emulateMedia({reducedMotion: 'reduce'});
  page.on('console', event => { if (event.type() === 'error') browserErrors.push(event.text()); });
  page.on('pageerror', error => browserErrors.push(error.message));
  await context.route(url => url.origin !== origin, async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname === 'dqskpereaqhyyqgpgmkz.supabase.co' && request.method() === 'POST') {
      const headers = {'access-control-allow-origin': '*'};
      if (url.pathname.endsWith('/wall_read')) return route.fulfill({json: {notes: [], clue: ''}, headers});
      writes.push({url: url.pathname, data: request.postDataJSON()});
      return route.fulfill({json: 'saved', headers});
    }
    if (url.hostname === 'dqskpereaqhyyqgpgmkz.supabase.co' && request.method() === 'OPTIONS') {
      return route.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, content-type', 'access-control-allow-methods': 'POST'}});
    }
    return route.abort();
  });
  await page.goto(site);
  await expect(page.locator('#wall-status')).toHaveAttribute('data-live', 'true');
  await expect(page.locator('#dilemma-box')).toBeVisible();
});

test.afterEach(() => { expect(browserErrors).toEqual([]); });
async function audit(page) {
  const {violations} = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(violations.map(({id, nodes}) => ({id, nodes: nodes.map(node => node.target)}))).toEqual([]);
}
async function hold(page) {
  const logo = page.locator('#station-mark');
  await logo.scrollIntoViewIfNeeded();
  const {x, y, width, height} = await logo.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down(); await expect(page.locator('#staff-dialog')).toBeVisible({timeout: 2100}); await page.mouse.up();
}
async function choose(page) {
  await page.locator('#dilemma-choices input').first().check();
  await page.locator('#initial-choices input').first().check();
  await page.locator('#reveal-twist').click();
  await page.locator('#final-choices input').last().check();
  await page.locator('#team-size').selectOption('3');
}

test('RTL, map, muted sound, accessible discussion and responsive fit', async ({page}) => {
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#route-stations li')).toHaveCount(6);
  await expect(page.locator('[aria-current="step"]')).toContainText('קיר הקולות');
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#station-toast')).toContainText('הגדרות הנגישות');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await audit(page);
  await page.locator('#discussion-open').click();
  await expect(page.locator('#discussion-dialog')).toBeVisible();
  await expect(page.locator('#discussion-modal-copy')).toHaveText(await page.locator('#discussion-question').textContent());
  await audit(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#discussion-open')).toBeFocused();
});

test('consensus requires all individual approvals, resets on edit, and preserves draft offline', async ({page, context}) => {
  await choose(page);
  for (const id of ['privacy', 'equity', 'innovation']) await expect(page.locator(`#impact-${id}`)).not.toBeEmpty();
  const approvals = page.locator('#agreement-list input');
  await expect(approvals).toHaveCount(3);
  await approvals.nth(0).check(); await approvals.nth(1).check();
  await expect(page.locator('#lock-choice')).toBeDisabled();
  await expect(page.locator('#wall-submit')).toBeDisabled();
  await approvals.nth(2).check(); await page.locator('#lock-choice').click();
  await expect(page.locator('#wall-submit')).toBeEnabled();
  await page.locator('#revise-choice').click();
  await expect(page.locator('#agreement-list input:checked')).toHaveCount(0);
  await expect(page.locator('#wall-submit')).toBeDisabled();
  for (const input of await approvals.all()) await input.check();
  await page.locator('#lock-choice').click();
  await page.locator('#wall-team').selectOption('8');
  await page.locator('#wall-advice').fill('הנימוק הזה שייך לקבוצה שעבדה קודם.');
  await page.locator('#wall-team').selectOption('9');
  await expect(page.locator('#wall-advice')).toBeEmpty();
  await expect(page.locator('#wall-submit')).toBeDisabled();
  await expect(page.locator('#agreement-list input:checked')).toHaveCount(0);
  for (const input of await approvals.all()) await input.check();
  await page.locator('#lock-choice').click();
  await page.locator('#wall-advice').fill('בחרנו בדרך הזו כדי להתחשב בכולן.');
  if (!process.env.STATION_URL) {
    await page.locator('#wall-submit').click();
    await expect(page.locator('#post-feedback')).toContainText('הפתק נתלה');
    expect(writes).toHaveLength(1);
    expect(writes[0].url).toBe('/rest/v1/rpc/wall_submit');
    expect(writes[0].data).toMatchObject({p_team: 9, p_advice: 'בחרנו בדרך הזו כדי להתחשב בכולן.'});
    expect(Object.keys(writes[0].data).sort()).toEqual(['p_advice','p_person','p_team']);
    await page.locator('#wall-advice').fill('הטיוטה הזאת נשמרת בלי חיבור לרשת.');
  }
  const draft = await page.locator('#wall-advice').inputValue();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#wall-status')).toContainText('אין קליטה');
  await expect(page.locator('#revise-choice')).toBeVisible();
  await expect(page.locator('#agreement-list input:checked')).toHaveCount(3);
  await expect(page.locator('#wall-advice')).toHaveValue(draft);
  await expect(page.locator('#wall-submit')).toBeDisabled();
  await page.locator('#task-person').check(); await page.locator('#task-advice').check(); await page.locator('#task-read').check();
  await page.locator('#keyword').fill('מעזות ביחד');
  await page.locator('#keyword-form button').click();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  await expect(page.locator('#next-link')).toHaveAttribute('href', 'https://nitzanim-learning.github.io/nitzanim-race-05-social-circle/');
});

test('PIN failure, explicit staff release and cross-tab progress do not overwrite other stations', async ({page, context}) => {
  const other = await context.newPage();
  await other.goto(site);
  await other.evaluate(() => localStorage.setItem('nitzanim_v1_station02_complete', 'true'));
  await expect(page.locator('#route-count')).toContainText('1 מתוך 6');
  await page.locator('#station-mark').click();
  await expect(page.locator('#staff-dialog')).not.toBeVisible();
  await hold(page);
  await page.locator('#staff-pin').fill('0000');
  await page.locator('#staff-form').evaluate(form => form.requestSubmit());
  await expect(page.locator('#staff-message')).toContainText('הקוד לא מתאים');
  expect(await page.evaluate(key => localStorage.getItem(key), done)).toBeNull();
  await audit(page);
  await page.locator('#staff-pin').fill('2912');
  await page.locator('#staff-pin').press('Enter');
  await expect(page.locator('#staff-wall')).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), done)).toBeNull();
  await expect(page.locator('#remote-moderation')).toBeVisible();
  await page.locator('#staff-unlock').click();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  await expect(other.locator('#route-count')).toContainText('2 מתוך 6');
  expect(await page.evaluate(key => [localStorage.getItem(key), localStorage.getItem('nitzanim_v1_station02_complete')], done)).toEqual(['true','true']);
  await page.reload();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-done', 'true');
  expect(writes).toEqual([]);
});
