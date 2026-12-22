import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const done = 'nitzanim_v1_station04_complete';
const site = process.env.STATION_URL || 'http://127.0.0.1:4174/';
const origin = new URL(site).origin;
let browserErrors, writes, wallNotes, progressWrites;
const ux = async page => !!await page.locator('#stage-choose').count();
const onlineCopy = async page => !!await page.locator('script[src$="wall-online.js"],script[src$="wall-guide.js"]').count();
const maybeClick = async (page,id) => { if(await ux(page)) await page.locator(`#${id}`).click(); };

test.beforeEach(async ({page, context}) => {
  browserErrors = []; writes = []; wallNotes = []; progressWrites = [];
  await page.emulateMedia({reducedMotion: 'reduce'});
  page.on('console', event => { if (event.type() === 'error') browserErrors.push(event.text()); });
  page.on('pageerror', error => browserErrors.push(error.message));
  await context.route(url => url.origin !== origin, async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname === 'dqskpereaqhyyqgpgmkz.supabase.co' && url.pathname === '/rest/v1/race_progress' && request.method() !== 'OPTIONS') {
      const headers = {'access-control-allow-origin': '*'};
      if(request.method()==='POST'){
        progressWrites.push(request.postDataJSON());
        return route.fulfill({status: 201, headers, body: ''});
      }
      return route.fulfill({json:[1,2,3,4,5,6,6].map(station=>({team_name:'הצוות השלם',station})),headers});
    }
    if (url.hostname === 'dqskpereaqhyyqgpgmkz.supabase.co' && request.method() === 'POST') {
      const headers = {'access-control-allow-origin': '*'};
      if (url.pathname.endsWith('/wall_read')) return route.fulfill({json: {notes: wallNotes, clue: ''}, headers});
      writes.push({url: url.pathname, data: request.postDataJSON()});
      if (url.pathname.endsWith('/wall_submit')) { const {p_team:team,p_person:person,p_advice:advice}=request.postDataJSON();wallNotes.push({team,person,advice}); }
      return route.fulfill({json: 'saved', headers});
    }
    if (url.hostname === 'dqskpereaqhyyqgpgmkz.supabase.co' && request.method() === 'OPTIONS') {
      return route.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, content-type, prefer', 'access-control-allow-methods': 'GET, POST'}});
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
async function roles(page, size = 3) {
  const assigned = [];
  for(let i=0;i<size;i++){
    await page.locator('#role-draw').click();
    assigned.push((await page.locator('#role-card').textContent()).match(/· ([^:]+):/u)[1]);
    await page.locator('#role-spoke').click();
  }
  expect(new Set(assigned.slice(0,4)).size).toBe(Math.min(size,4));
}
async function choose(page) {
  await page.locator('#dilemma-choices input').first().check();
  await maybeClick(page,'start-discussion');
  await page.locator('#initial-choices input').first().check();
  await page.locator('#reveal-twist').click();
  await page.locator('#final-choices input').last().check();
  await page.locator('#team-size').selectOption('3');
}

async function enterReading(page) {
  if (!(await ux(page))) return;
  if (!(await onlineCopy(page))) {
    await page.locator('#backup summary').click();
    await page.locator('#paper-route').click();
    return;
  }
  await choose(page); await roles(page);
  for(const input of await page.locator('#agreement-list input').all()) await input.check();
  await page.locator('#lock-choice').click(); await page.locator('#to-note').click();
  await page.locator('#wall-team').selectOption('14');
  await page.locator('#wall-advice').fill('בחרנו בדרך הזאת כדי לשמוע את כל הטיעונים.');
  await page.locator('#wall-submit').click();
  await page.locator('#to-reading').click();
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
  await enterReading(page);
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
  const newRound = await page.locator('#role-round').count() > 0;
  if (newRound) {
    await expect(page.locator('#agreements')).toBeHidden();
    await expect(page.locator('#lock-choice')).toBeDisabled();
    await roles(page);
  }
  await expect(approvals).toHaveCount(3);
  await approvals.nth(0).check(); await approvals.nth(1).check();
  await expect(page.locator('#lock-choice')).toBeDisabled();
  await expect(page.locator('#wall-submit')).toBeDisabled();
  await approvals.nth(2).check(); await page.locator('#lock-choice').click();
  if(!(await ux(page))) await expect(page.locator('#wall-submit')).toBeEnabled();
  await page.locator('#revise-choice').click();
  await expect(page.locator('#agreement-list input:checked')).toHaveCount(0);
  await expect(page.locator('#wall-submit')).toBeDisabled();
  for (const input of await approvals.all()) await input.check();
  await page.locator('#lock-choice').click();
  await maybeClick(page,'to-note');
  await page.locator('#wall-team').selectOption('8');
  await page.locator('#wall-advice').fill('הנימוק הזה שייך לקבוצה שעבדה קודם.');
  await page.locator('#wall-team').selectOption('9');
  await expect(page.locator('#wall-advice')).toBeEmpty();
  await expect(page.locator('#wall-submit')).toBeDisabled();
  await expect(page.locator('#agreement-list input:checked')).toHaveCount(0);
  if (newRound) await roles(page);
  for (const input of await approvals.all()) await input.check();
  await page.locator('#lock-choice').click();
  await maybeClick(page,'to-note');
  await page.locator('#wall-advice').fill('בחרנו בדרך הזו כדי להתחשב בכולן.');
  if (!process.env.STATION_URL || await ux(page)) {
    await page.locator('#wall-submit').click();
    await expect(page.locator('#post-feedback')).toContainText('הפתק נתלה');
    if (newRound) await expect(page.locator('#wall-list li')).toHaveAttribute('data-new', 'true');
    await expect(page.locator('.v5-flight')).toHaveCount(0);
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
  await expect(page.locator('#wall-status')).toContainText((await onlineCopy(page))?'הקיר המשותף לא זמין כרגע':'אין קליטה');
  if(await ux(page)) {
    if(await page.locator('#wall-reading').isVisible()) await page.locator('#back-to-note').click();
    await expect(page.locator('#wall-advice')).toHaveValue(draft);
    await page.locator('#back-to-discussion').click();
  }
  await expect(page.locator('#revise-choice')).toBeVisible();
  await expect(page.locator('#agreement-list input:checked')).toHaveCount(3);
  await expect(page.locator('#wall-advice')).toHaveValue(draft);
  await expect(page.locator('#wall-submit')).toBeDisabled();
  if(await onlineCopy(page))return;
  if(await ux(page)){ await enterReading(page); await page.locator('#read-finished').click(); }
  await page.locator('#task-person').check(); await page.locator('#task-advice').check(); await page.locator('#task-read').check();
  await page.locator('#keyword').fill('מעזות ביחד');
  await page.locator('#keyword-form button').click();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  await expect(page.locator('#next-link')).toHaveAttribute('href', 'https://nitzanim-learning.github.io/nitzanim-race-hub/');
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
  if (await page.locator('#staff-demo').count()) {
    await page.locator('#staff-demo').click();
    await expect(page.locator('#demo-dialog')).toContainText('מצב הדגמה');
    await page.locator('[data-demo=wall]').click();
    await expect(page.locator('#demo-step')).toHaveText('תליית פתק');
    await page.locator('[data-demo=pass]').click();
    await expect(page.locator('#demo-dialog')).toContainText('NIZ-4W7');
    await audit(page);
    expect(await page.evaluate(key => localStorage.getItem(key), done)).toBeNull();
    expect(progressWrites).toEqual([]);
    await page.locator('#demo-dialog button[type=submit]').click();
  }
  await page.locator('#staff-unlock').click();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  await expect(other.locator('#route-count')).toContainText('2 מתוך 6');
  expect(await page.evaluate(key => [localStorage.getItem(key), localStorage.getItem('nitzanim_v1_station02_complete')], done)).toEqual(['true','true']);
  await page.reload();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-done', 'true');
  expect(writes).toEqual([]);
});


test('V5 greeting, timer, print, fresh wall notes and transition', async ({page, context}) => {
  test.skip(!(await page.locator('#nitzi-greeting').count()),'V5 shell not activated');
  await page.evaluate(() => {
    localStorage.setItem('nitzanim_v1_team_name', 'שועלות החלל');
    localStorage.setItem('nitzanim_v1_hub_registered_team', 'שועלות החלל');
    localStorage.setItem('nitzanim_v1_start_time', '1700000000000');
    localStorage.setItem('nitzanim_v1_start_time', String(Date.now() - 85000));
  });
  await page.reload();
  await expect(page.locator('#nitzi-greeting')).toContainText('שועלות החלל');
  await expect(page.locator('#race-elapsed')).toHaveText(/01:[2-5]\d/u);
  await expect(page.locator('.print-station')).toBeHidden();
  await page.emulateMedia({media:'print'});
  await expect(page.locator('.print-station')).toBeVisible();
  await expect(page.locator('#wall')).toBeHidden();
  await page.emulateMedia({media:'screen'});
  await enterReading(page);
  wallNotes.push({team:10,person:'החלטה חדשה',advice:'קראנו את הטיעונים של כולן.'});
  await page.locator('#wall-refresh').click();
  await expect(page.locator('#wall-list li').filter({hasText:'החלטה חדשה'})).toHaveAttribute('data-new','true');
  await page.locator('#wall-refresh').click();
  await expect(page.locator('#wall-list li')).toHaveCount((await onlineCopy(page))?2:1);
  await hold(page);
  await page.locator('#staff-pin').fill('2912'); await page.locator('#staff-pin').press('Enter');
  await page.locator('#staff-unlock').click();
  await expect.poll(() => progressWrites).toEqual([{team_name:'שועלות החלל',station:4}]);
  await expect(page.locator('#race-global')).toHaveText('1 קבוצות כבר סיימו את המרוץ');
  await expect(page.locator('.found-letter')).toHaveText('נ');
  await page.locator('#bonus-dilemma summary').click();
  await expect(page.locator('#bonus-dilemma p')).toContainText('הספרייה');
  await page.locator('#next-link').click();
  await expect(page.locator('#trivia-dialog')).toBeVisible();
  await audit(page);
  await page.locator('#trivia-answers button').first().click();
  await expect(page.locator('#trivia-feedback')).not.toBeEmpty();
  await context.route('**/nitzanim-race-hub/',route=>route.fulfill({body:'race map'}));
  await page.locator('#trivia-next').click();
  await expect(page).toHaveURL('https://nitzanim-learning.github.io/nitzanim-race-hub/');
});

test('UX phases, exact missing requirements, and finish card', async ({page}) => {
  test.skip(!(await ux(page)), 'UX shell not activated');
  await expect(page.locator('#flow-action')).toHaveText('בחרו דילמה אחת.');
  await expect(page.locator('#checklist')).toBeHidden();
  await expect(page.locator('#wall')).toBeHidden();
  await expect(page.locator('#finish')).toBeHidden();
  await expect(page.locator('#start-discussion')).toBeDisabled();
  await expect(page.locator('#choice-lock-note')).toContainText('בחרו דילמה');
  await page.locator('#dilemma-choices input').first().check();
  await expect(page.locator('#dilemma-choices label:has(input:checked) .selected-word')).toBeVisible();
  await page.locator('#start-discussion').click();
  await expect(page.locator('#stage-choose')).toBeHidden();
  await expect(page.locator('#reveal-twist')).toBeDisabled();
  await expect(page.locator('#twist-lock-note')).toContainText('בחרו עמדה ראשונה');
  await page.locator('#initial-choices input').first().check();
  await page.locator('#reveal-twist').click();
  if(await page.locator('#initial-context').count()){
    await expect(page.locator('#initial-context')).not.toHaveAttribute('open', '');
    await expect(page.locator('#initial-choices')).toBeHidden();
    await page.locator('#initial-context summary').first().click();
    await expect(page.locator('#initial-choices')).toBeVisible();
    await page.locator('#initial-context summary').first().click();
  }
  await page.locator('#final-choices input').first().check();
  await page.locator('#team-size').selectOption('2');
  await expect(page.locator('#checklist')).toBeHidden();
  await audit(page);
  await roles(page,2);
  for(const input of await page.locator('#agreement-list input').all()) await input.check();
  await page.locator('#lock-choice').click();
  await page.locator('#to-note').click();
  await expect(page.locator('#wall-status')).toContainText('קיר משותף');
  await expect(page.locator('#wall-lock-note')).toContainText('מספר הקבוצה');
  await expect(page.locator('#wall-reading')).toBeHidden();
  await page.locator('#wall-team').selectOption('9');
  await expect(page.locator('#wall-lock-note')).toContainText('נימוק');
  await audit(page);
  await page.locator('#wall-advice').fill('בחרנו בדרך הזאת כדי לשמוע את כולן.');
  await page.locator('#wall-submit').click();
  await expect(page.locator('#post-feedback')).toContainText('הפתק נתלה');
  await page.locator('#to-reading').click();
  await expect(page.locator('#wall-form')).toBeHidden();
  await expect(page.locator('#reading-alt')).toBeVisible();
  await expect(page.locator('#checklist')).toBeHidden();
  await page.locator('#read-finished').click();
  await expect(page.locator('#keyword-submit')).toBeDisabled();
  await expect(page.locator('#keyword-lock-note')).toContainText('קראו שני פתקים');
  for(const id of ['task-person','task-advice','task-read']) await page.locator(`#${id}`).check();
  await expect(page.locator('#checklist .done-word:visible')).toHaveCount(3);
  await expect(page.locator('#keyword-lock-note')).toContainText('הקלידו');
  await audit(page);
  await page.locator('#keyword').fill('טעות');
  await page.locator('#keyword-submit').click();
  await expect(page.locator('#keyword-feedback')).toContainText('לא מילת המפתח');
  await page.locator('#keyword').fill('מעזות ביחד');
  await page.locator('#keyword-submit').click();
  await expect(page.locator('#pass-summary')).toHaveText('סיימתן');
  await expect(page.locator('#passed')).toContainText('הראו למדריכה');
  await expect(page.locator('#passed')).toContainText('שמרו את האות לסוף');
  await expect(page.locator('#next-link')).toContainText('למפת המרוץ');
  await expect(page.locator('.found-letter')).toHaveText('נ');
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await audit(page);
  if(process.env.STATION_SCREENSHOTS) await page.locator('#finish').screenshot({path:`/downloads/station04-finish-${page.viewportSize().width}.png`});
});

test('refresh restores the last opened phase separately from the selected card', async ({page}) => {
  const step=page.locator('#flow-step'), card=page.locator('#dilemma-choices input').first();
  await expect(step).toHaveText('1 / 4');
  await card.check();
  await page.reload();
  await expect(card).toBeChecked();
  await expect(step).toHaveText('1 / 4');
  await expect(page.locator('#dilemma-detail')).toBeHidden();
  await page.locator('#start-discussion').click();
  await expect(step).toHaveText('2 / 4');
  await page.reload();
  await expect(step).toHaveText('2 / 4');
  await expect(page.locator('#dilemma-detail')).toBeVisible();
  await page.locator('#back-to-choice').click();
  await page.reload();
  await expect(card).toBeChecked();
  await expect(step).toHaveText('1 / 4');
  expect(writes).toEqual([]);
  expect(progressWrites).toEqual([]);
});

test('staff opens with one key press while hints stay progressive and make no writes', async ({page}) => {
  await page.clock.install();
  const logo=page.locator('#station-mark'), dialog=page.locator('#staff-dialog');
  for(const key of ['Enter','Space']) {
    await logo.focus();
    await page.keyboard.press(key);
    await expect(dialog).toBeVisible();
    await expect(page.locator('#staff-pin')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
  const hint=page.locator('#station-hint'), button=hint.getByRole('button');
  await page.locator('#dilemma-choices input').first().check();
  await expect(hint).toBeHidden();
  await page.clock.fastForward(180100);
  await expect(button).toHaveText('צריכות רמז?');
  await expect(hint).toBeVisible();
  await button.click();
  await expect(hint.locator('[role=status]')).not.toBeEmpty();
  await expect(button).toHaveText('רמז נוסף');
  if(process.env.STATION_SCREENSHOTS)await page.locator('#tasks').screenshot({path:`/downloads/station04-followup-hint-${page.viewportSize().width}.png`});
  await button.click();
  await expect(button).toHaveAttribute('aria-disabled','true');
  await page.locator('#start-discussion').click();
  await expect(hint).toBeHidden();
  expect(writes).toEqual([]);
  expect(progressWrites).toEqual([]);
});

test('victory chime is opt-in, short, and does not replay after refresh', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(()=>{
    const create=AudioContext.prototype.createOscillator;
    window.chimeNotes=[];
    AudioContext.prototype.createOscillator=function(){
      const oscillator=create.call(this), start=oscillator.start;
      oscillator.start=function(...args){window.chimeNotes.push(this.frequency.value);return start.apply(this,args);};
      return oscillator;
    };
  });
  await page.reload();
  const sound=page.locator('#sound-toggle');
  await expect(sound).toHaveAttribute('aria-pressed','false');
  await sound.click();
  await expect.poll(()=>page.evaluate(()=>window.chimeNotes.length)).toBe(2);
  await page.locator('#station-mark').press('Enter');
  await page.locator('#staff-pin').fill('2912');
  await page.locator('#staff-pin').press('Enter');
  await page.locator('#staff-unlock').click();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  const victory=[523.25,659.25,783.99,1046.5];
  const rounded=await page.evaluate(()=>window.chimeNotes.slice(-4).map(value=>Math.round(value*100)/100));
  expect(rounded).toEqual(victory);
  await page.reload();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
  expect(await page.evaluate(()=>window.chimeNotes)).toEqual([]);
});

test('device-only wall is labelled and touch targets fit', async ({page}) => {
  test.skip(!(await ux(page)), 'UX shell not activated');
  // Isolate service worker from the mock mode; offline persistence is tested separately.
  const isolated = await page.context().browser().newContext({viewport:page.viewportSize(),serviceWorkers:'block',reducedMotion:'reduce'});
  await isolated.route('**/data/config.json', route => route.fulfill({json:{provider:'local'}}));
  await isolated.route(url=>url.origin!==origin, route=>route.abort());
  const local=await isolated.newPage();
  try {
    await local.goto(site);
    await expect(local.locator('#dilemma-choices input').first()).toBeVisible();
    if(await onlineCopy(local)) {
      await expect(local.locator('#backup')).toHaveCount(0);
      await expect(local.locator('body')).not.toContainText(/אין קליטה|בלי קליטה|מצב טיסה|אופליין/u);
    } else {
      await local.locator('#backup summary').click();
      await expect(local.locator('#backup-copy')).toContainText('הקיר המקומי עובד בלי קליטה');
      await local.locator('#backup summary').click();
    }
    const undersized=await local.evaluate(()=>Array.from(document.querySelectorAll('button,a,summary,.choice-grid label')).flatMap(el=>{
      const box=el.getBoundingClientRect();return box.width&&box.height&&(box.width<44||box.height<44)?[el.id||el.textContent]:[];
    }));
    expect(undersized).toEqual([]);
    if(process.env.STATION_SCREENSHOTS) await local.screenshot({path:`/downloads/station04-start-${local.viewportSize().width}.png`,fullPage:true});
    await enterReading(local);
    await expect(local.locator('#wall-status')).toContainText('הפתקים נשמרים רק במכשיר הזה');
  } finally { await isolated.close(); }
});
