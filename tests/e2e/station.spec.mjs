import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';

const testPin = '6042';
const testDigest = createHash('sha256').update(testPin).digest('hex');
const supabase = /^https:\/\/[^/]+\.supabase\.co\//;
test.use({serviceWorkers:"block"});

test.beforeEach(async ({ context }) => {
  await context.route(supabase, route => route.fulfill({json:[],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}}));
});

const startRound = async page => {
  await page.locator('#voice-ready').click();
  await expect(page.locator('#voice-answer')).toBeVisible();
};
const submit = async (page, text) => {
  await page.locator('#voice-answer').fill(text);
  await page.locator('#voice-throw').click();
};

test('three rounds show explainable scores, resume on reload and leave the race unchanged', async ({ page }) => {
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const reported=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/race_progress'))reported.push(r.postDataJSON());});
  await page.goto('./');await page.locator('#voice-start').click();
  await expect(page.locator('#voice-clock')).toBeHidden();
  await expect(page.locator('#voice-answer')).toBeHidden();
  await startRound(page);
  await submit(page,'תשובה לא במאגר');
  await expect(page.locator('#voice-status')).toContainText('לא מצאנו');
  await expect(page.locator('#voice-score')).toHaveText('0');
  for(const [answer,label,total,distance] of [['מִיכָל','מיכל',40,8],['קשתות','קשתות',155,23],['Donna Strickland','דונה סטריקלנד',270,23]]){
    await submit(page,answer);
    await expect(page.locator('#voice-team-answer')).toHaveText(label);
    await expect(page.locator('#voice-team-value')).toContainText(`${distance} מ׳`);
    await expect(page.locator('#voice-score')).toHaveText(String(total));
    await expect(page.locator('#voice-rival-answer')).not.toBeEmpty();
    await expect(page.locator('#voice-team-mark')).toBeVisible();
    await expect(page.locator('#voice-rival-mark')).toBeVisible();
    await expect(page.locator('#passed')).toBeHidden();
    await page.reload();
    await expect(page.locator('#voice-team-answer')).toHaveText(label);
    await expect(page.locator('#voice-score')).toHaveText(String(total));
    await page.locator('#voice-next').click();
    if(total<270)await startRound(page);
  }
  await expect(page.locator('#voice-result-title')).toHaveText('עקפתן את היריבה!');
  await expect(page.locator('#voice-tally li')).toHaveCount(3);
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
  expect(reported.every(payload=>Object.keys(payload).sort().join(',')==='station,team_name')).toBe(true);
  expect(errors).toEqual([]);
});

test('practice teaches the throw without writing progress or starting the clock', async({page})=>{
  const posts=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/race_progress'))posts.push(r.url());});
  await page.clock.install();await page.goto('./');
  await page.locator('#voice-practice-open').click();
  await expect(page.locator('#voice-practice-title')).toBeFocused();
  await page.clock.fastForward(90_000);
  await expect(page.locator('#voice-clock')).toBeHidden();
  await page.locator('#voice-practice-banana').press('Enter');
  await expect(page.locator('#voice-practice-feedback')).toContainText('8 מ׳');
  await expect(page.locator('#voice-practice-banana')).toHaveAttribute('aria-pressed','true');
  await page.locator('#voice-practice-kumquat').click();
  await expect(page.locator('#voice-practice-feedback')).toContainText('23 מ׳');
  await expect(page.locator('#voice-practice-banana')).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('#voice-score')).toHaveText('0');
  await expect(page.locator('#passed')).toBeHidden();
  const progress=await page.evaluate(()=>[sessionStorage.getItem('nitzanim_v1_station04_throw_rounds_v2'),localStorage.getItem('nitzanim_v1_station04_complete')]);
  expect(progress).toEqual([null,null]);expect(posts).toEqual([]);
  await page.locator('#voice-practice-close').click();
  await expect(page.locator('#voice-practice-open')).toBeFocused();
  await page.locator('#voice-practice-open').click();
  await expect(page.locator('#voice-practice-feedback')).toBeEmpty();
  await page.locator('#voice-practice-start').click();
  await expect(page.locator('#voice-practice')).toBeHidden();
  await expect(page.locator('#voice-ready')).toBeFocused();
  await expect(page.locator('#voice-clock')).toBeHidden();
  await startRound(page);
  await expect(page.locator('#voice-clock')).toHaveText(/^0:4[45]$/);
});

test('the projectiles are identified by a visible ring as well as color',async({page})=>{
  await page.goto('./');await page.locator('#voice-start').click();await startRound(page);
  const key=page.locator('#voice-ball-key');await expect(key).toBeHidden();
  await submit(page,'מיכל');await expect(key).toBeVisible();
  await expect(key).toContainText('חלק: שלכן');await expect(key).toContainText('עם טבעת: של היריבה');
  const rival=page.locator('#throw-rival-ball');await expect(rival).toBeVisible();
  expect(await rival.evaluate(el=>window.getComputedStyle(el,'::after').borderTopWidth)).not.toBe('0px');
  await page.locator('#voice-next').click();await expect(key).toBeHidden();
});

test('examples are optional after the round only and show three distinct alternatives',async({page})=>{
  await page.goto('./');await page.locator('#voice-start').click();await startRound(page);
  await expect(page.locator('#voice-examples')).toBeHidden();
  await submit(page,'מיכל');
  const details=page.locator('#voice-examples'), examples=page.locator('#voice-example-list li');
  const summary=details.locator('summary');
  await expect(summary).toBeVisible();await expect(examples.first()).toBeHidden();
  await summary.press('Enter');await expect(examples).toHaveCount(3);await expect(examples.first()).toBeVisible();
  const names=await examples.locator('bdi').allTextContents();
  expect(new Set(names).size).toBe(3);
  expect(names).not.toContain('מיכל');expect(names).not.toContain(await page.locator('#voice-rival-answer').textContent());
  await expect(page.locator('#voice-score')).toHaveText('40');
  await expect(page.locator('#voice-example-source')).toBeHidden();
  await page.locator('#voice-next').click();await startRound(page);await expect(summary).toBeHidden();
  await submit(page,'קשתות');await expect(summary).toBeVisible();await expect(examples.first()).toBeHidden();
  await summary.click();await expect(page.locator('#voice-example-source')).toHaveAttribute('href',/^https:\/\/www\.olympics\.com\//);
});

test('the registered clock stops being shown after all six are saved, including on revisit and reset', async({page,context})=>{
  const stamp=new Date('2026-12-23T12:00:00.000Z');const writes=[];context.on('request',r=>{if(r.method()==='POST')writes.push(r.url());});
  await page.clock.install({time:stamp});await page.clock.pauseAt(new Date(stamp.getTime()+30_000));await page.goto('./');
  const tab=await context.newPage();await tab.goto('./target.html');
  const chip=page.locator('#race-clock'),status=page.locator('#race-local-finish'),name=page.locator('[data-race-entry-summary]');
  await expect(chip).toBeHidden();await expect(status).toBeHidden();
  await tab.evaluate(now=>{
    const prefix='nitzanim_v1_', value='QA elapsed';
    localStorage.setItem(prefix+'team_name',value);localStorage.setItem(prefix+'hub_registered_team',value);
    localStorage.setItem(prefix+'start_time',String(now-120_000));
    for(let i=1;i<=5;i++)localStorage.setItem(prefix+`station0${i}_complete`,i===2?'1':'true');
  },stamp.getTime());
  await expect(chip).toBeVisible();await expect(status).toBeHidden();await expect(chip).toContainText('02:30');
  await page.clock.fastForward(5_000);await expect(chip).toContainText('02:35');
  await tab.evaluate(()=>localStorage.setItem('nitzanim_v1_station06_complete','true'));
  await expect(chip).toBeHidden();await expect(status).toContainText('6 מתוך 6 שמורות במכשיר');
  await expect(status.getByRole('link',{name:'לוח התוצאות'})).toHaveAttribute('href',/nitzanim-race-hub\/scoreboard\.html$/);
  await expect(name).toContainText('6 מתוך 6 במכשיר');
  await page.clock.fastForward(10_000);await page.reload();await expect(chip).toBeHidden();await expect(status).toBeVisible();
  await tab.evaluate(()=>localStorage.removeItem('nitzanim_v1_station06_complete'));
  await expect(chip).toBeVisible();await expect(status).toBeHidden();
  await tab.evaluate(()=>localStorage.clear());await expect(chip).toBeHidden();await expect(status).toBeHidden();
  expect(writes).toEqual([]);
});

test('finishing Station 04 last switches the local status without writing extra progress',async({page})=>{
  await page.addInitScript(()=>{
    const prefix='nitzanim_v1_', value='QA station last';
    localStorage.setItem(prefix+'team_name',value);localStorage.setItem(prefix+'hub_registered_team',value);
    localStorage.setItem(prefix+'start_time',String(Date.now()-120_000));
    for(const i of [1,2,3,5,6])localStorage.setItem(prefix+`station0${i}_complete`,'true');
  });
  const posts=[];page.on('request',r=>{if(r.method()==='POST')posts.push(r.postDataJSON());});
  await page.goto('./');await expect(page.locator('#race-clock')).toBeVisible();await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות','עדה יונת']){
    await startRound(page);await submit(page,answer);await page.locator('#voice-next').click();
  }
  await expect(page.locator('#race-clock')).toBeVisible();
  await page.locator('#voice-finish').click();await expect(page.locator('#next-code')).toHaveText(/^NIZ-4[A-Z0-9]{2}$/);
  await expect(page.locator('#race-clock')).toBeHidden();await expect(page.locator('#race-local-finish')).toBeVisible();
  await expect.poll(()=>posts).toEqual([{team_name:'QA station last',station:4}]);
});

test('the clock waits for handoff across reload, then times out without giving team points', async ({ page }) => {
  await page.clock.install();await page.goto('./');await page.locator('#voice-start').click();
  await page.clock.fastForward(60_000);
  await expect(page.locator('#voice-ready')).toBeVisible();await startRound(page);
  await page.clock.fastForward(46_000);
  await expect(page.locator('#voice-landing-title')).toHaveText('הזמן נגמר');
  await expect(page.locator('#voice-score')).toHaveText('0');
  await expect(page.locator('#voice-team-mark')).toBeHidden();
  await page.locator('#voice-next').click();
  await expect(page.locator('#voice-question')).toHaveText('תעבירו את הטלפון');
  await page.reload();await page.clock.fastForward(60_000);
  await expect(page.locator('#voice-question')).toHaveText('תעבירו את הטלפון');
  await expect(page.locator('#voice-clock')).toBeHidden();
  await startRound(page);
  await expect(page.locator('#voice-count')).toHaveText('סיבוב 2 מתוך 3');
  await expect(page.locator('#voice-clock')).toHaveText(/^0:4[45]$/);
  await page.clock.fastForward(15_000);await page.reload();
  await expect(page.locator('#voice-clock')).toHaveText(/^0:[23]\d$/);
});

test('the accessible countdown warns once in the last ten seconds and stops at expiry',async({page})=>{
  await page.clock.install();await page.goto('./');await page.locator('#voice-start').click();await startRound(page);
  const status=page.locator('#voice-time-alert');
  await expect(status).toHaveAttribute('aria-live','polite');await expect(status).toBeEmpty();
  await page.evaluate(()=>{
    const target=globalThis.document.getElementById('voice-time-alert');
    target.dataset.alerts='0';
    const observer=new globalThis.MutationObserver(()=>{
      if(target.textContent)target.dataset.alerts=String(Number(target.dataset.alerts)+1);
    });
    observer.observe(target,{childList:true});
  });
  await page.clock.fastForward(36_000);await expect(status).toContainText('עד 10 שניות');
  await expect(status).toHaveAttribute('data-alerts','1');
  await page.clock.fastForward(5_000);await expect(status).toHaveAttribute('data-alerts','1');
  await page.clock.fastForward(5_000);await expect(status).toBeEmpty();
  await expect(page.locator('#voice-landing-title')).toHaveText('הזמן נגמר');
});

test('a typed answer survives refresh in the same round without restarting the clock', async({page})=>{
  await page.goto('./');await page.clock.install();await page.locator('#voice-start').click();await startRound(page);
  await page.locator('#voice-answer').fill('מיכ');await page.clock.fastForward(12_000);
  await page.reload();await expect(page.locator('#voice-answer')).toHaveValue('מיכ');
  await expect(page.locator('#voice-status')).toContainText('הטיוטה חזרה');
  await expect(page.locator('#voice-clock')).toHaveText(/^0:3[123]$/);
  await submit(page,'מיכל');await expect(page.locator('#voice-team-answer')).toHaveText('מיכל');
  await page.locator('#voice-next').click();await startRound(page);
  await expect(page.locator('#voice-answer')).toBeEmpty();
  await page.locator('#voice-answer').fill('כדורגל');await page.clock.fastForward(46_000);
  await expect(page.locator('#voice-landing-title')).toHaveText('הזמן נגמר');
  await page.reload();await expect(page.locator('#voice-team-answer')).toHaveText('לא נזרק כדור');
  expect(await page.evaluate(()=>Object.hasOwn(JSON.parse(sessionStorage.getItem('nitzanim_v1_station04_throw_rounds_v2')),'draft'))).toBe(false);
});

test('a fresh group does not restore a draft from a previous group',async({page})=>{
  await page.goto('./');await page.locator('#voice-start').click();await startRound(page);
  await page.locator('#voice-answer').fill('מיכ');
  await page.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','קבוצת בדיקה שונה'));
  await page.reload();await expect(page.locator('#voice-start')).toBeVisible();
  await page.locator('#voice-start').click();await startRound(page);
  await expect(page.locator('#voice-answer')).toBeEmpty();
});

test('a mobile keyboard-sized viewport keeps the answer and throw button together without moving on typing',async({page},testInfo)=>{
  test.skip(!testInfo.project.name.endsWith('375'),'Touch viewport behavior');
  await page.goto('./');await page.locator('#voice-start').click();await startRound(page);
  const row=page.locator('#voice-entry-row'), input=page.locator('#voice-answer');
  await input.focus();
  await page.evaluate(()=>{
    window.scrollTo(0,0);
    Object.defineProperty(window.visualViewport,'height',{configurable:true,value:300});
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect.poll(()=>row.evaluate(el=>el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(238);
  await expect(page.locator('#voice-throw')).toBeVisible();
  const first=await page.evaluate(()=>window.scrollY);
  await input.pressSequentially('mi');
  expect(await page.evaluate(()=>window.scrollY)).toBe(first);
  await submit(page,'מיכל');await expect(page.locator('#voice-team-answer')).toHaveText('מיכל');
});

for(const [input,label] of [['מריה גופרט מאייר','מריה גופרט־מאייר'],['Maria Goeppert-Mayer','מריה גופרט־מאייר'],['הרטה מילר','הרטה מילר'],['Herta Müller','הרטה מילר'],['גרטרוד עליון','גרטרוד בל עליון'],['Gertrude B. Elion','גרטרוד בל עליון']]){
  test(`Nobel aliases resolve without asking for correction: ${input}`,async({page})=>{
    await page.emulateMedia({reducedMotion:'reduce'});await page.goto('./');await page.locator('#voice-start').click();
    for(const answer of ['מיכל','קשתות']){
      await startRound(page);await submit(page,answer);
      await page.locator('#voice-next').click();
    }
    await startRound(page);await submit(page,input);
    await expect(page.locator('#voice-team-answer')).toHaveText(label);
    await expect(page.locator('#voice-team-value')).toContainText('23 מ׳');
  });
}

test('a spelling suggestion needs confirmation and a hint never scores', async({page})=>{
  await page.goto('./');await page.locator('#voice-start').click();await startRound(page);
  await page.locator('#voice-hint').click();await expect(page.locator('#voice-context')).toContainText('רמז:');
  await expect(page.locator('#voice-score')).toHaveText('0');
  await submit(page,'miichal');await expect(page.locator('#voice-suggestion')).toContainText('מיכל');
  await page.locator('#voice-suggestion').click();await expect(page.locator('#voice-answer')).toHaveValue('מיכל');
  await expect(page.locator('#voice-score')).toHaveText('0');await page.locator('#voice-throw').click();
  await expect(page.locator('#voice-team-tier')).toHaveText('נפוצה במשחק');
});

test('a game already in progress before the upgrade keeps its old question and points', async({page})=>{
  await page.goto('./');
  await page.evaluate(()=>sessionStorage.setItem('nitzanim_v1_station04_throw_rounds_v1',JSON.stringify({team:':',round:1,phase:'question',end:Date.now()+45_000,results:[0]})));
  await page.reload();await expect(page.locator('#voice-question')).toContainText('ספורטאית');
  await expect(page.locator('#voice-score')).toHaveText('40');await submit(page,'אבישג סמברג');
  await expect(page.locator('#voice-score')).toHaveText('155');
  await expect(page.locator('#voice-team-answer')).toHaveText('אבישג סמברג');
});

test('the same local facilitator code opens both tools; no production credential is used by tests', async ({ page, context }) => {
  await context.route('**/js/race-assist.js',async r=>{
    const res=await r.fetch();const text=(await res.text()).replace(/(const digest = ')[a-f0-9]{64}/u,`$1${testDigest}`);
    await r.fulfill({response:res,body:text});
  });
  await page.goto('./');
  await page.locator('#station-mark').focus();await page.keyboard.press('Enter');
  await expect(page.locator('#staff-dialog')).toBeVisible();
  await page.locator('#staff-pin').fill('8888');
  await page.locator('#staff-form button[type="submit"]').click();
  await expect(page.locator('#staff-message')).not.toBeEmpty();
  await page.locator('#staff-pin').fill(testPin);
  await page.locator('#staff-form button[type="submit"]').click();
  await expect(page.locator('#staff-wall')).toBeVisible();
  await page.locator('#staff-demo').click();
  await expect(page.locator('#demo-copy')).toContainText('מוכנות');
  await page.locator('[data-demo=wall]').click();
  await expect(page.locator('#demo-copy')).toContainText('לא משפיע');
  await page.locator('#demo-dialog button[type=submit]').click();
  await page.locator('#staff-close').click();
  await page.locator('#voice-start').click();await startRound(page);
  await page.locator('.race-assist-button').click();
  await page.locator('.race-assist-dialog input').fill(testPin);
  await page.locator('.race-assist-dialog button[type=submit]').click();
  await expect(page.locator('#voice-context')).toContainText('רמז:');
  await expect(page.locator('#voice-score')).toHaveText('0');
  await expect(page.locator('#passed')).toBeHidden();
});

test('a Nobel fact names the actual person even when it describes the rival',async({page})=>{
  await page.addInitScript(()=>{Math.random=()=>0;});
  await page.goto('./');await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות']){
    await startRound(page);await submit(page,answer);await page.locator('#voice-next').click();
  }
  await startRound(page);await submit(page,'מריה גופרט מאייר');
  const rival=await page.locator('#voice-rival-answer').innerText();
  await expect(page.locator('#voice-discovery-label')).toContainText(rival);
  await expect(page.locator('#voice-discovery-label')).not.toContainText('מריה גופרט');
});

test('the accuracy bonus unlocks after the code and does not count as progress',async({page})=>{
  const posts=[];page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  await page.goto('./');const bonus=page.locator('#voice-target-bonus');await expect(bonus).toBeHidden();
  await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות','עדה יונת']){
    await startRound(page);await submit(page,answer);await page.locator('#voice-next').click();
  }
  await expect(bonus).toBeHidden();await page.locator('#voice-finish').click();
  await expect(page.locator('#next-code')).toHaveText(/^NIZ-4[A-Z0-9]{2}$/);
  await expect(bonus).toBeVisible();const before=posts.length;await bonus.click();
  const title=page.locator('#target-result-title'), form=page.locator('#target-form');
  await expect(page.locator('#target-count')).toHaveText('קליעה 1 מתוך 3');
  await expect(page.locator('#target-zones [data-target] bdi')).toHaveText('15 מ׳');
  await form.getByRole('button').click();await expect(page.locator('#target-warning')).toHaveText('בחרו תשובה לפני הזריקה.');
  await form.getByRole('radio',{name:'קשתות'}).check();await form.getByRole('button').click();
  await expect(title).toHaveText('בול במטרה!');await expect(title).toBeFocused();
  await expect(page.locator('#target-zones [data-target][data-landed]')).toHaveCount(1);
  await page.locator('#target-next').click();await expect(page.locator('#target-question')).toBeFocused();
  await form.getByRole('radio',{name:'דונה סטריקלנד'}).check();await form.getByRole('button').click();
  await expect(title).toHaveText('הכדור עבר את המטרה');await expect(page.locator('#target-result-copy')).toContainText('מארי קירי');
  await page.locator('#target-next').click();await form.getByRole('radio',{name:'גרטרוד בל עליון'}).check();await form.getByRole('button').click();
  await expect(title).toHaveText('הכדור נחת קצר מהמטרה');await page.locator('#target-next').click();
  await expect(page.locator('#target-total')).toContainText('1 מתוך 3');await expect(page.locator('#target-review li')).toHaveCount(3);
  await expect(page.getByRole('link',{name:'למפת המרוץ'})).toHaveAttribute('href',/nitzanim-race-hub/);
  await page.locator('#target-replay').click();await expect(page.locator('#target-hits')).toContainText('0 מתוך 3');
  expect(posts.length).toBe(before);await page.goBack();await expect(page.locator('#next-code')).toHaveText(/^NIZ-4[A-Z0-9]{2}$/);
});

const playOpeningBonus = async page => {
  for(const name of ['קשתות','מארי קירי','טו יו יו']){
    await page.getByRole('radio',{name}).check();
    await page.getByRole('button',{name:'זרקו למטרה'}).click();
    await page.locator('#target-next').click();
  }
};

test('a second route offers new untimed questions, team handoffs and an answer review',async({page})=>{
  const posts=[];page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  await page.goto('./target.html');await playOpeningBonus(page);
  await expect(page.locator('#target-total')).toContainText('3 מתוך 3');
  await page.getByRole('button',{name:'למסלול מסירה'}).click();
  await expect(page.locator('#target-route')).toHaveText('מסלול מסירה');
  await expect(page.locator('#target-question')).toBeFocused();
  await expect(page.locator('#target-hits')).toContainText('0 מתוך 3');
  await expect(page.locator('#target-coach')).toContainText('משחקת לבד');
  const cases=[['טיפוס ספורטיבי','הכדור נחת קצר מהמטרה'],['סבטלנה אלכסייביץ׳','בול במטרה!'],['מלאלה יוספזאי','הכדור עבר את המטרה']];
  for(const [i,[name,result]] of cases.entries()){
    const form=page.locator('#target-form');await expect(form).toBeHidden();
    if(i)await expect(page.locator('#target-coach')).toContainText('החליפו');
    await page.locator('#target-reveal').focus();await page.keyboard.press('Enter');
    await expect(form.getByRole('radio').first()).toBeFocused();
    await form.getByRole('radio',{name}).check();await form.getByRole('button').click();
    await expect(page.locator('#target-result-title')).toHaveText(result);
    await expect(page.locator('#target-think')).toBeHidden();
    await page.locator('#target-next').click();
  }
  const lines=page.locator('#target-review li');
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(0)).toContainText('בחרתן טיפוס ספורטיבי. התשובה: ברייקינג.');
  await expect(lines.nth(1)).toContainText('פגיעה: סבטלנה אלכסייביץ׳');
  await expect(lines.nth(2)).toContainText('התשובה: ונגרי מאטאיי');
  await expect(page.locator('#target-total')).toContainText('1 מתוך 3');
  await page.getByRole('button',{name:'למסלול פתיחה'}).click();
  await expect(page.locator('#target-form')).toBeVisible();
  await expect(page.locator('#target-think')).toBeHidden();
  await expect(page.locator('#target-hits')).toContainText('0 מתוך 3');
  expect(posts).toEqual([]);
});

test('bonus reload restores the exact route, reveal, selected answer, landing and recap',async({page,context})=>{
  const posts=[];context.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  await page.goto('./target.html');await playOpeningBonus(page);
  await page.getByRole('button',{name:'למסלול מסירה'}).click();
  await page.locator('#target-reveal').click();await page.getByRole('radio',{name:'ברייקינג'}).check();
  await page.reload();await expect(page.locator('#target-saved')).toBeVisible();
  await expect(page.locator('#target-route')).toHaveText('מסלול מסירה');
  await expect(page.getByRole('radio',{name:'ברייקינג'})).toBeChecked();
  await page.getByRole('button',{name:'זרקו למטרה'}).click();await page.reload();
  await expect(page.locator('#target-result-title')).toHaveText('בול במטרה!');
  await expect(page.locator('#target-hits')).toContainText('1 מתוך 3');
  for(const answer of ['סבטלנה אלכסייביץ׳','ונגרי מאטאיי']){
    await page.locator('#target-next').click();await expect(page.locator('#target-form')).toBeHidden();
    await page.locator('#target-reveal').click();await page.getByRole('radio',{name:answer}).check();
    await page.getByRole('button',{name:'זרקו למטרה'}).click();
  }
  await page.locator('#target-next').click();await page.reload();
  await expect(page.locator('#target-total')).toContainText('3 מתוך 3');
  const fresh=await context.newPage();await fresh.goto(page.url());
  await expect(fresh.locator('#target-route')).toHaveText('מסלול פתיחה');await expect(fresh.locator('#target-saved')).toBeHidden();
  await page.getByRole('button',{name:'התחילו את הבונוס מחדש'}).click();
  await expect(page.locator('#target-hits')).toContainText('0 מתוך 3');await expect(page.locator('#target-route')).toHaveText('מסלול פתיחה');
  await page.reload();await expect(page.locator('#target-saved')).toBeHidden();
  expect(posts).toEqual([]);
});

test('bonus drafts do not carry across local groups or invalid snapshots',async({page,context})=>{
  await page.goto('./target.html');
  await page.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','QA One'));await page.reload();
  await page.getByRole('radio',{name:'קשתות'}).check();
  await page.getByRole('button',{name:'זרקו למטרה'}).click();
  const editor=await context.newPage();await editor.goto(page.url());
  await editor.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','QA New'));
  await expect(page.locator('#target-hits')).toContainText('0 מתוך 3');
  await page.reload();await expect(page.locator('#target-hits')).toContainText('0 מתוך 3');await expect(page.locator('#target-saved')).toBeHidden();
  await page.evaluate(()=>sessionStorage.setItem('nitzanim_v1_station04_target_session_v1',JSON.stringify({owner:JSON.stringify(['QA New',null]),track:1,phase:'feedback',shots:[20]})));
  await page.reload();await expect(page.locator('#target-route')).toHaveText('מסלול פתיחה');await expect(page.locator('#target-saved')).toBeHidden();
});

test('missed-only replay is optional, uses just those shots, and preserves the original recap after reload',async({page,context})=>{
  const posts=[];context.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  await page.goto('./target.html');
  for(const name of ['שחייה','מארי קירי','קטלין קריקו']){
    await page.getByRole('radio',{name}).check();await page.getByRole('button',{name:'זרקו למטרה'}).click();await page.locator('#target-next').click();
  }
  await expect(page.locator('#target-total')).toContainText('1 מתוך 3');
  await expect(page.getByRole('link',{name:'חזרה לכרטיס הסיום של התחנה'})).toBeVisible();
  await page.getByRole('button',{name:'נסו שוב רק את 2 הקליעות שהחטאתן'}).click();
  await expect(page.locator('#target-count')).toHaveText('קליעה 1 מתוך 2');
  await expect(page.locator('#target-question')).toContainText('אולימפיאדת פריז');
  await page.locator('#target-leave-retry').click();
  await expect(page.locator('#target-total')).toContainText('1 מתוך 3');
  await page.locator('#target-retry-missed').click();
  await page.reload();await expect(page.locator('#target-route')).toContainText('ניסיון נוסף');
  for(const name of ['קשתות','טו יו יו']){
    await page.getByRole('radio',{name}).check();await page.getByRole('button',{name:'זרקו למטרה'}).click();await page.locator('#target-next').click();
  }
  await page.reload();
  await expect(page.locator('#target-total')).toContainText('2 מתוך 2');
  await expect(page.locator('#target-total')).toContainText('התוצאה המקורית לא השתנתה');
  await expect(page.locator('#target-review li')).toHaveCount(2);
  await expect(page.locator('#target-retry-missed')).toBeHidden();
  await page.getByRole('button',{name:'חזרו לסיכום המקורי'}).click();
  await expect(page.locator('#target-total')).toContainText('1 מתוך 3');
  await expect(page.locator('#target-review li')).toHaveCount(3);
  await page.locator('#target-replay').click();await playOpeningBonus(page);
  await expect(page.locator('#target-total')).toContainText('3 מתוך 3');
  await expect(page.locator('#target-retry-missed')).toBeHidden();
  expect(posts).toEqual([]);
});

test('missed-only replay accepts a pre-upgrade recap, includes all relay misses and preserves the reveal step',async({page})=>{
  await page.goto('./target.html');
  await page.evaluate(()=>sessionStorage.setItem('nitzanim_v1_station04_target_session_v1',JSON.stringify({owner:JSON.stringify([null,null]),track:1,phase:'summary',revealed:false,selected:null,shots:[0,1,0]})));
  await page.reload();
  await expect(page.locator('#target-total')).toContainText('0 מתוך 3');
  await expect(page.locator('#target-review li')).toHaveCount(3);
  await page.getByRole('button',{name:'נסו שוב רק את 3 הקליעות שהחטאתן'}).click();
  await expect(page.locator('#target-form')).toBeHidden();
  await expect(page.locator('#target-count')).toHaveText('קליעה 1 מתוך 3');
  await page.locator('#target-reveal').click();
  await page.getByRole('radio',{name:'ברייקינג'}).check();
  await page.reload();
  await expect(page.getByRole('radio',{name:'ברייקינג'})).toBeChecked();
  await page.locator('#target-leave-retry').click();
  await expect(page.locator('#target-total')).toContainText('0 מתוך 3');
  await page.evaluate(()=>sessionStorage.setItem('nitzanim_v1_station04_target_session_v1',JSON.stringify({owner:JSON.stringify([null,null]),track:1,phase:'aim',shots:[],original:[1,0,2]})));
  await page.reload();
  await expect(page.locator('#target-route')).toHaveText('מסלול פתיחה');
  await expect(page.locator('#target-saved')).toBeHidden();
});

test('bonus recap places return and optional retry before detailed answers and preserves focus order',async({page},testInfo)=>{
  if(testInfo.project.name==='chromium-375')await page.setViewportSize({width:320,height:568});
  await page.goto('./target.html');
  for(const name of ['שחייה','מארי קירי','קטלין קריקו']){
    await page.getByRole('radio',{name}).check();await page.getByRole('button',{name:'זרקו למטרה'}).click();await page.locator('#target-next').click();
  }
  const recap=page.locator('#target-summary'), exit=recap.locator('#target-finish-link'), retry=recap.locator('#target-retry-missed');
  await expect(recap.locator('#target-summary-title')).toBeFocused();
  await expect(exit).toHaveAttribute('href','./#finish');
  await expect(exit).toBeInViewport({ratio:1});await expect(retry).toBeInViewport({ratio:1});
  expect(await retry.evaluate(el=>el.getBoundingClientRect().bottom < document.getElementById('target-review-title').getBoundingClientRect().top)).toBe(true);
  await page.keyboard.press('Tab');await expect(exit).toBeFocused();
  await page.keyboard.press('Tab');await expect(retry).toBeFocused();
  await page.keyboard.press('Enter');await expect(page.locator('#target-question')).toBeFocused();
  await page.locator('#target-leave-retry').click();await expect(recap.locator('#target-summary-title')).toBeFocused();
  await expect(recap.getByRole('region',{name:'התשובות וההסברים'}).getByRole('listitem')).toHaveCount(3);
  await page.keyboard.press('Tab');await expect(exit).toBeFocused();
  await page.keyboard.press('Enter');await expect(page).toHaveURL(/#finish$/);
});

test('the optional award timeline supports undo and distinct wrong and right feedback with keyboard',async({page,context})=>{
  const writes=[];context.on('request',req=>{if(req.method()==='POST')writes.push(req.url());});
  await page.goto('./target.html');await playOpeningBonus(page);
  const timeline=page.getByRole('link',{name:'לבונוס ציר הזמן'});
  await expect(timeline).toHaveAttribute('href','./timeline.html');await timeline.click();
  const choose=name=>page.getByRole('button',{name:new RegExp(name)}), check=page.locator('#timeline-check'), undo=page.locator('#timeline-undo');
  await expect(check).toBeDisabled();await expect(undo).toBeDisabled();
  await choose('קטלין קריקו').click();await choose('קטלין קריקו').dispatchEvent('click');
  await expect(page.locator('#timeline-line').getByText(/קטלין קריקו/)).toHaveCount(1);
  await choose('דורותי הודג׳קין').click();await undo.focus();await page.keyboard.press('Enter');
  await expect(page.locator('#timeline-line').getByText(/דורותי/)).toHaveCount(0);
  await choose('מארי קירי').click();await choose('דורותי הודג׳קין').click();await check.click();
  await expect(page.locator('#timeline-result-title')).toBeFocused();
  await expect(page.locator('#timeline-result-copy')).toContainText('קטלין קריקו, מארי קירי, דורותי הודג׳קין');
  await expect(page.locator('#timeline-answers strong')).toHaveText(['1903 · מארי קירי','1964 · דורותי הודג׳קין','2023 · קטלין קריקו']);
  await expect(page.locator('#timeline-answers a')).toHaveCount(3);
  await page.locator('#timeline-reset').click();await expect(page.locator('#timeline-heading')).toBeFocused();
  for(const person of ['מארי קירי','דורותי הודג׳קין','קטלין קריקו']){await choose(person).focus();await page.keyboard.press('Enter');}
  await check.focus();await page.keyboard.press('Enter');await expect(page.locator('#timeline-result-title')).toContainText('בדיוק');
  await page.getByRole('link',{name:'חזרה לאתגר הקליעה'}).click();
  await expect(page.locator('#target-total')).toContainText('3 מתוך 3');expect(writes).toEqual([]);
});

test('timeline reload restores card positions and result for this tab and team only',async({page,context})=>{
  await page.goto('./timeline.html');
  const choose=name=>page.getByRole('button',{name:new RegExp(name)});
  await choose('מארי קירי').click();await choose('דורותי הודג׳קין').click();await page.reload();
  await expect(page.locator('#timeline-saved')).toBeVisible();
  await expect(page.locator('#timeline-line li')).toHaveText(['מוקדם ביותר: מארי קירי','אחר כך: דורותי הודג׳קין','מאוחר ביותר: עדיין לא נבחר']);
  await choose('קטלין קריקו').click();await page.locator('#timeline-check').click();await page.reload();
  await expect(page.locator('#timeline-result-title')).toContainText('בדיוק');
  const newTab=await context.newPage();await newTab.goto(page.url());
  await expect(newTab.locator('#timeline-saved')).toBeHidden();await expect(newTab.locator('#timeline-check')).toBeDisabled();
  await newTab.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','QA replacement'));
  await expect(page.locator('#timeline-saved')).toBeHidden();await expect(page.locator('#timeline-check')).toBeDisabled();
  await choose('מארי קירי').click();await page.reload();await page.locator('#timeline-start-over').click();
  await expect(page.locator('#timeline-heading')).toBeFocused();await page.reload();await expect(page.locator('#timeline-saved')).toBeHidden();
  await page.evaluate(()=>sessionStorage.setItem('nitzanim_v1_station04_timeline_session_v1',JSON.stringify({owner:JSON.stringify(['QA replacement',null]),order:[0,0,2],complete:true})));
  await page.reload();await expect(page.locator('#timeline-result')).toBeHidden();await expect(page.locator('#timeline-check')).toBeDisabled();
});

test('optional recording deduction preserves the finish and active race clock',async({page,context})=>{
  const posts=[];context.on('request',req=>{if(req.method()==='POST')posts.push(req.url());});
  await page.clock.install();await page.goto('./');
  await expect(page.locator('#voice-signal-bonus')).toBeHidden();
  await page.evaluate(()=>{
    const prefix='nitzanim_v1_', team='QA recording clock';
    localStorage.setItem(prefix+'team_name',team);localStorage.setItem(prefix+'hub_registered_team',team);
    localStorage.setItem(prefix+'start_time',String(Date.now()-28000));
    for(const i of [1,2,3,5])localStorage.setItem(prefix+`station0${i}_complete`,'1');
  });
  await page.reload();await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות','Donna Strickland']){
    await startRound(page);await submit(page,answer);await page.locator('#voice-next').click();
  }
  await page.locator('#voice-finish').click();
  const code=await page.locator('#next-code').textContent();
  const elapsed=await page.locator('#race-elapsed').textContent();
  const started=await page.evaluate(()=>localStorage.getItem('nitzanim_v1_start_time'));
  await expect(page.locator('#next-link')).toBeVisible();await expect(page.locator('#voice-signal-bonus')).toHaveAttribute('href','./signal.html');
  expect(await page.locator('#voice-signal-bonus').evaluate(el=>el.getBoundingClientRect().top>document.querySelector('#next-link').getBoundingClientRect().top)).toBe(true);
  await page.locator('#voice-signal-bonus').click();
  const board=page.locator('#signal-form'), check=board.getByRole('button',{name:'בדקו מה נשאר'});
  await page.locator('.signal-clues summary').first().press('Enter');
  await expect(page.locator('.signal-clues details').first()).toHaveAttribute('open','');
  await check.click();await expect(page.locator('#signal-result')).toContainText('עוד לא נשארה');
  for(const id of ['b','c','d'])await board.locator(`input[value=${id}]`).check();
  await check.press('Enter');await expect(page.locator('#signal-result')).toContainText('רק דוברת אחת');
  await board.locator('input[value=d]').uncheck();await board.locator('input[value=a]').check();
  await check.press('Enter');await expect(page.locator('#signal-result')).toContainText('מצאתן');
  await page.clock.fastForward(12000);
  await page.getByRole('link',{name:'חזרה לכרטיס הסיום של התחנה'}).click();
  await expect(page.locator('#next-code')).toHaveText(code);await expect(page.locator('.found-letter')).toHaveText('נ');
  await expect(page.locator('#race-elapsed')).not.toHaveText(elapsed);
  expect(await page.evaluate(()=>localStorage.getItem('nitzanim_v1_start_time'))).toBe(started);
  expect(posts).toHaveLength(1);
});

test('finish options remain clickable above the floating map on a short phone',async({page},testInfo)=>{
  test.skip(testInfo.project.name!=='chromium-375','Focused 320x568 viewport check');
  await page.setViewportSize({width:320,height:568});await page.goto('./');
  await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות','Donna Strickland']){
    await startRound(page);await submit(page,answer);await page.locator('#voice-next').click();
  }
  await page.locator('#voice-finish').click();
  await expect(page.locator('#next-code')).toHaveText(/^NIZ-4[A-Z0-9]{2}$/);
  await expect(page.locator('#pass-summary')).toBeFocused();
  await page.locator('#pass-summary').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  const ids=['next-link','trivia-start','voice-target-bonus','voice-signal-bonus'];
  for(const id of ids){
    const item=page.locator(`#${id}`);await expect(item).toBeInViewport({ratio:1});
    expect(await item.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return [[r.left+4,r.top+4],[r.right-4,r.top+4],[r.left+4,r.bottom-4],[r.right-4,r.bottom-4],[(r.left+r.right)/2,(r.top+r.bottom)/2]].every(([x,y])=>el.contains(document.elementFromPoint(x,y)));
    })).toBe(true);
  }
  await page.keyboard.press('Tab');await expect(page.locator('#next-link')).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.locator('#trivia-start')).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.locator('#voice-target-bonus')).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.locator('#voice-signal-bonus')).toBeFocused();
  await page.keyboard.press('Enter');await expect(page).toHaveURL(/signal\.html$/);
});

test('recording reload restores marks, clue panels and feedback for the same local team',async({page,context})=>{
  const url = './signal.html', key='nitzanim_v1_station04_signal_session_v1';
  await page.goto(url);await page.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','QA recording team'));await page.reload();
  await page.locator('.signal-clues summary').first().click();await page.locator('.signal-recap summary').click();
  for(const id of ['a','b'])await page.locator(`input[value=${id}]`).check();
  await page.reload();await expect(page.locator('#signal-saved')).toBeVisible();
  await expect(page.locator('input:checked')).toHaveCount(2);await expect(page.locator('.signal-clues details[open]')).toHaveCount(1);
  await expect(page.locator('.signal-recap')).toHaveAttribute('open','');
  await page.locator('input[value=c]').check();await page.getByRole('button',{name:'בדקו מה נשאר'}).click();
  await page.reload();await expect(page.locator('#signal-result')).toContainText('מצאתן');
  const other=await context.newPage();await other.goto(page.url());await expect(other.locator('#signal-saved')).toBeHidden();
  await expect(other.locator('input:checked')).toHaveCount(0);
  await other.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','QA different team'));
  await expect(page.locator('#signal-saved')).toBeHidden();await expect(page.locator('input:checked')).toHaveCount(0);
  const mismatch=await page.evaluate(k=>sessionStorage.getItem(k),key);expect(mismatch).toBeNull();
  await page.locator('.signal-clues summary').nth(1).click();await page.locator('input[value=d]').check();await page.reload();
  await page.locator('#signal-start-over').click();await expect(page.locator('#clues')).toBeFocused();await page.reload();
  await expect(page.locator('#signal-saved')).toBeHidden();await expect(page.locator('.signal-clues details[open]')).toHaveCount(0);
  await page.evaluate(k=>sessionStorage.setItem(k,JSON.stringify({owner:JSON.stringify(['QA different team',null]),marked:['a','a'],open:[0],checked:true})),key);
  await page.reload();await expect(page.locator('input:checked')).toHaveCount(0);await expect(page.locator('#signal-result')).toBeEmpty();
});

test('the optional second studio case restores the first and validates a complete matching',async({page,context})=>{
  const writes=[];context.on('request',req=>{if(!['GET','HEAD','OPTIONS'].includes(req.method()))writes.push(req.url());});
  await page.goto('./signal.html');await page.locator('.signal-clues summary').first().click();await page.locator('input[value=a]').check();
  await page.getByRole('link',{name:'לתיק נוסף: מאיפה הגיע כל צליל?'}).click();
  const check=page.getByRole('button',{name:'בדקו את ההתאמות'}),out=page.locator('#pairing-result');
  await check.press('Enter');await expect(out).toContainText('בחרו צליל');
  for(const id of ['stage','window','square'])await page.locator(`#${id}`).selectOption('clap');
  await check.click();await expect(out).toContainText('מופיע פעמיים');
  await page.locator('#stage').selectOption('hum');await page.locator('#window').selectOption('double');
  await check.click();await expect(out).toContainText('מצאתן את מחיאת הכף');
  await page.locator('#stage').selectOption('double');await page.locator('#window').selectOption('hum');
  await check.press('Enter');await expect(out).toContainText('בדיוק');
  await page.reload();await expect(out).toContainText('בדיוק');await expect(page.locator('#pairing-saved')).toBeVisible();
  await page.getByRole('button',{name:'נקו התאמות'}).click();await expect(out).toBeEmpty();await expect(page.locator('#stage')).toHaveValue('');
  await page.getByRole('link',{name:'חזרה לתיק ההקלטות הראשון'}).click();
  await expect(page.locator('input[value=a]')).toBeChecked();await expect(page.locator('.signal-clues details[open]')).toHaveCount(1);
  expect(writes).toEqual([]);
});

test.describe('offline on a prepared device',()=>{
  test.use({serviceWorkers:'allow'});
  test('a prepared device shows local completion on an offline revisit without claiming a ranked time',async({page,context})=>{
    await page.goto('./');
    await page.evaluate(async()=>{
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
      const prefix='nitzanim_v1_', team='QA offline finish';
      localStorage.setItem(prefix+'team_name',team);localStorage.setItem(prefix+'hub_registered_team',team);
      localStorage.setItem(prefix+'start_time',String(Date.now()-2_000));
      for(let i=1;i<=6;i++)localStorage.setItem(prefix+`station0${i}_complete`,'1');
    });
    await context.setOffline(true);await page.reload();
    await expect(page.locator('#race-clock')).toBeHidden();await expect(page.locator('#race-elapsed')).toBeEmpty();
    await expect(page.getByRole('status').filter({hasText:'6 מתוך 6 שמורות במכשיר'})).toContainText('בחיבור לרשת');
    await expect(page.locator('[data-race-entry-summary]')).toContainText('6 מתוך 6 במכשיר');
  });
  test('a prepared device can open and finish the optional timeline offline',async({page,context})=>{
    await page.goto('./');await page.evaluate(async()=>{
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
    });
    const cached=await page.evaluate(()=>caches.match(new URL('./timeline.html',document.baseURI)).then(result=>Boolean(result)));
    expect(cached).toBe(true);await context.setOffline(true);await page.goto('./timeline.html');
    for(const person of ['מארי קירי','דורותי הודג׳קין'])await page.getByRole('button',{name:new RegExp(person)}).click();
    await page.reload();await expect(page.locator('#timeline-saved')).toBeVisible();
    await expect(page.locator('#timeline-line li').nth(1)).toContainText('דורותי הודג׳קין');
    await page.getByRole('button',{name:/קטלין קריקו/}).click();
    await page.locator('#timeline-check').click();await page.reload();await expect(page.locator('#timeline-result-title')).toContainText('בדיוק');
    await page.getByRole('link',{name:'חזרה לכרטיס הסיום של התחנה'}).click();await expect(page).toHaveURL(/#finish$/);
    await expect(page.locator('main').first()).toBeVisible();
  });
  test('an optional recording deduction opens and plays from a prepared offline cache',async({page,context})=>{
    await page.goto('./');await page.evaluate(async()=>{
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
    });
    const found=await page.evaluate(async()=>await Promise.all(['./signal.html','./css/signal.css','./js/signal.js'].map(path=>caches.match(new URL(path,document.baseURI)).then(Boolean))));
    expect(found).toEqual([true,true,true]);await context.setOffline(true);await page.goto('./signal.html');
    await page.locator('.signal-clues summary').first().click();
    for(const id of ['a','b'])await page.locator(`input[value=${id}]`).check();
    await page.reload();await expect(page.locator('#signal-saved')).toBeVisible();await expect(page.locator('input:checked')).toHaveCount(2);
    await expect(page.locator('.signal-clues details[open]')).toHaveCount(1);await page.locator('input[value=c]').check();
    await page.getByRole('button',{name:'בדקו מה נשאר'}).click();await page.reload();
    await expect(page.locator('#signal-result')).toContainText('מצאתן');
    await page.getByRole('link',{name:'חזרה לכרטיס הסיום של התחנה'}).click();await expect(page).toHaveURL(/#finish$/);
  });
  test('the second studio case can open, recover and return offline after preparation',async({page,context})=>{
    await page.goto('./');await page.evaluate(async()=>{
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
    });
    const allCached=await page.evaluate(async()=>await Promise.all(['./studio-pairing.html','./css/pairing.css','./js/pairing.js'].map(path=>caches.match(new URL(path,document.baseURI)).then(Boolean))));
    expect(allCached).toEqual([true,true,true]);await context.setOffline(true);await page.goto('./signal.html');
    await page.getByRole('link',{name:'לתיק נוסף: מאיפה הגיע כל צליל?'}).click();
    await page.locator('#square').selectOption('clap');await page.reload();await expect(page.locator('#square')).toHaveValue('clap');
    await page.locator('#stage').selectOption('double');await page.locator('#window').selectOption('hum');
    await page.getByRole('button',{name:'בדקו את ההתאמות'}).click();await expect(page.locator('#pairing-result')).toContainText('בדיוק');
    await page.getByRole('link',{name:'חזרה לכרטיס הסיום של התחנה'}).click();await expect(page).toHaveURL(/#finish$/);
  });
  test('a cached copy can resume and finish without network',async({page,context})=>{
    await page.goto('./');
    await page.evaluate(async()=>{
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
    });
    await page.locator('#voice-start').click();await startRound(page);await submit(page,'מיכל');
    await expect(page.locator('#voice-team-answer')).toHaveText('מיכל');
    await context.setOffline(true);
    await page.reload();await expect(page.locator('#voice-team-answer')).toHaveText('מיכל');
    await page.locator('#voice-next').click();await startRound(page);await submit(page,'כדורגל');
    await expect(page.locator('#voice-team-answer')).toHaveText('כדורגל');
    await page.locator('#voice-next').click();await startRound(page);await submit(page,'Ada E. Yonath');
    await expect(page.locator('#voice-team-answer')).toHaveText('עדה יונת');
    await page.locator('#voice-next').click();await page.locator('#voice-finish').click();
    await expect(page.locator('#passed')).toBeVisible();
    await page.locator('#voice-target-bonus').click();
    await expect(page.locator('#target-count')).toHaveText('קליעה 1 מתוך 3');
    await page.getByRole('radio',{name:'קשתות'}).check();await page.getByRole('button',{name:'זרקו למטרה'}).click();
    await expect(page.locator('#target-result-title')).toHaveText('בול במטרה!');
    await page.locator('#target-next').click();
    for(const name of ['מארי קירי','טו יו יו']){
      await page.getByRole('radio',{name}).check();
      await page.getByRole('button',{name:'זרקו למטרה'}).click();
      await page.locator('#target-next').click();
    }
    await page.getByRole('button',{name:'למסלול מסירה'}).click();
    await page.locator('#target-reveal').click();
    await page.getByRole('radio',{name:'ברייקינג'}).check();
    await page.getByRole('button',{name:'זרקו למטרה'}).click();
    await expect(page.locator('#target-hits')).toContainText('1 מתוך 3');
    await page.reload();await expect(page.locator('#target-result-title')).toHaveText('בול במטרה!');
    await expect(page.locator('#target-route')).toHaveText('מסלול מסירה');
  });
});


test('finish links directly to the map and offers explicitly optional trivia', async({page,context})=>{
  const hub='https://nitzanim-learning.github.io/nitzanim-race-hub/';
  await context.route(hub,route=>route.fulfill({body:'<main>Map test fixture</main>',contentType:'text/html'}));
  await page.clock.install(); await page.goto('./'); await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות','Donna Strickland']){
    await startRound(page); await submit(page,answer); await page.locator('#voice-next').click();
  }
  await page.locator('#voice-finish').click();
  const code=await page.locator('#next-code').textContent();
  const map=page.getByRole('link',{name:'למפת המרוץ',exact:true});
  const trivia=page.getByRole('button',{name:'טריוויה לפני המעבר (רשות)'});
  const dialog=page.getByRole('dialog',{name:'טריוויה במעבר'});
  await expect(map).toHaveAttribute('href',hub);
  await trivia.focus(); await page.keyboard.press('Enter'); await expect(dialog).toBeVisible();
  await expect(page.locator('#trivia-clock')).toHaveText(/^(10|9)$/);
  await page.keyboard.press('Escape'); await expect(dialog).toBeHidden(); await expect(trivia).toBeFocused();
  await page.clock.fastForward(11_000); await expect(page.locator('#next-code')).toHaveText(code);
  await map.click(); await expect(page).toHaveURL(hub);
  await page.goBack(); await expect(page.locator('#next-code')).toHaveText(code);
  await trivia.click(); await page.locator('#trivia-next').click(); await expect(page).toHaveURL(hub);
  await page.goBack(); await expect(page.locator('#next-code')).toHaveText(code);
  await trivia.click(); await page.locator('#trivia-answers button').first().click();
  await expect(page.locator('#trivia-feedback')).not.toBeEmpty();
  await page.clock.fastForward(10_200); await expect(page).toHaveURL(hub);
});


test('missing-voice workshop keeps a short cooperative handoff optional and unscored', async({page,context})=>{
  const hub='https://nitzanim-learning.github.io/nitzanim-race-hub/';
  await context.route(hub,route=>route.fulfill({body:'<main>Map test fixture</main>',contentType:'text/html'}));
  const writes=[];page.on('request',r=>{if(!['GET','HEAD','OPTIONS'].includes(r.method()))writes.push(r.url());});
  await page.goto('./');await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות','Donna Strickland']){
    await startRound(page);await submit(page,answer);await page.locator('#voice-next').click();
  }
  await page.locator('#voice-finish').click();
  const code=await page.locator('#next-code').textContent(), score=await page.locator('#voice-score').textContent();
  const card=page.locator('details[data-station-practice="4"]'),offer=card.locator('summary');
  await expect(page.locator('#next-link')).toBeVisible();await expect(card).not.toHaveAttribute('open','');
  await offer.click();await expect(page.locator('#listen-next')).toBeHidden();
  const before=writes.length;const status=page.locator('#listen-feedback');
  await page.locator('#listen-handoff').click();await expect(page.locator('#listen-start-status')).toContainText('בחרי קודם');
  for(const perspective of ['time','device','start']){
    await page.locator(`[name=listen-person][value=${perspective}]`).check();
    await page.locator('#listen-handoff').click();await expect(page.locator('#listen-heading')).toBeFocused();
    await expect(page.locator('[name=listen-person]').first()).toBeDisabled();
    await page.locator('#listen-check').click();await expect(status).toContainText('בחרי קודם שאלה');
    for(const question of ['time','device','start']){
      await page.locator(`[name=listen-question][value=${question}]`).check();await page.locator('#listen-check').click();
      await expect(status).toContainText(perspective===question?'כך תבדקו':'מישהי אחרת');
    }
    await page.locator('#listen-reset').click();await expect(page.locator('#listen-next')).toBeHidden();
    await expect(page.locator('[name=listen-person]').first()).toBeFocused();
    await expect(page.locator('[name=listen-person]:checked')).toHaveCount(0);
  }
  await card.locator('[data-practice-skip]').click();await expect(offer).toBeFocused();await expect(card).not.toHaveAttribute('open','');
  await expect(page.locator('#next-code')).toHaveText(code);await expect(page.locator('#voice-score')).toHaveText(score);
  expect(writes.length).toBe(before);
  await page.locator('#next-link').click();await expect(page).toHaveURL(hub);
});

test('paper backup prints the current three prompts rather than the retired activity', async({page})=>{
  const writes=[];page.on('request',r=>{if(!['GET','HEAD','OPTIONS'].includes(r.method()))writes.push(r.url());});
  await page.addInitScript(()=>{window.print=()=>{window.paperTestInvocations=(window.paperTestInvocations||0)+1;};});
  await page.goto('./');const paper=page.locator('.print-station');await expect(paper).toBeHidden();
  await page.getByRole('button',{name:'גרסת נייר להדפסה'}).click();
  expect(await page.evaluate(()=>window.paperTestInvocations)).toBe(1);
  await page.locator('#voice-start').click();const prompts=[];
  for(const [i,answer] of ['מיכל','קשתות',null].entries()){
    await startRound(page);prompts.push(await page.locator('#voice-question').textContent());
    if(i<2){await submit(page,answer);await page.locator('#voice-next').click();}
  }
  await page.emulateMedia({media:'print'});await expect(paper).toBeVisible();await expect(page.locator('#voice-question')).toBeHidden();
  await expect(page.locator('#paper-print')).toBeHidden();await expect(paper.locator('.paper-round')).toHaveCount(3);
  for(const [i,prompt] of prompts.entries())await expect(paper.locator('.paper-round').nth(i)).toContainText(prompt);
  await expect(paper).toContainText('הדף לא רושם ניקוד או זמן ללוח התוצאות');
  expect(writes).toEqual([]);
});

test('compact map shortcut stays visible without covering the listening choices', async({page,context})=>{
  const hub='https://nitzanim-learning.github.io/nitzanim-race-hub/';
  await context.route(hub,route=>route.fulfill({body:'<main>Map test fixture</main>',contentType:'text/html'}));
  await page.setViewportSize({width:320,height:568});await page.goto('./');
  const map=page.locator('.race-return-nav .race-return-map');
  await expect(map).toHaveAccessibleName('מפה: חזרה לבחירת משימה');
  await expect(map.locator('.race-return-short')).toBeVisible();
  const mapBounds=await map.boundingBox();expect(mapBounds.width).toBeGreaterThanOrEqual(44);expect(mapBounds.height).toBeGreaterThanOrEqual(44);
  await page.locator('#voice-start').click();
  for(const answer of ['מיכל','קשתות','Donna Strickland']){
    await startRound(page);await submit(page,answer);await page.locator('#voice-next').click();
  }
  await page.locator('#voice-finish').click();
  await page.locator('details[data-station-practice="4"] summary').click();
  const clearAtShortcut=async control=>{
    await control.evaluate(el=>{
      const elRect=el.getBoundingClientRect(),mapRect=document.querySelector('.race-return-nav .race-return-map').getBoundingClientRect();
      window.scrollBy({top:(elRect.top+elRect.height/2)-(mapRect.top+mapRect.height/2),behavior:'instant'});
    });
    const hit=await control.evaluate(el=>{
      const r=el.getBoundingClientRect(),m=document.querySelector('.race-return-nav .race-return-map').getBoundingClientRect();
      const points=[[r.left+3,r.top+3],[r.right-3,r.top+3],[r.left+3,r.bottom-3],[r.right-3,r.bottom-3]];
      return {overlap:r.left<m.right&&r.right>m.left&&r.top<m.bottom&&r.bottom>m.top,accessible:points.filter(([,y])=>y>=0&&y<window.innerHeight).every(([x,y])=>el.contains(document.elementFromPoint(x,y)))};
    });
    expect(hit).toEqual({overlap:false,accessible:true});
  };
  for(const role of ['time','device','start'])await clearAtShortcut(page.locator(`#listen-people label:has([value=${role}])`));
  const last=page.locator('#listen-people label:has([value=start])');const lastBox=await last.boundingBox();
  await page.mouse.click(lastBox.x+5,lastBox.y+lastBox.height/2);await expect(last.locator('input')).toBeChecked();
  await page.locator('#listen-handoff').click();
  for(const role of ['device','start','time'])await clearAtShortcut(page.locator(`#listen-questions label:has([value=${role}])`));
  await page.locator('#trivia-start').click();
  const dialogMap=page.locator('#trivia-dialog .race-return-map');
  await expect(dialogMap.locator('.race-return-full')).toBeVisible();await expect(dialogMap.locator('.race-return-short')).toBeHidden();
  await dialogMap.click();await expect(page).toHaveURL(hub+'#stations-heading');
});

test('optional audience practice compares the same answer across two fictional groups', async({page})=>{
  const writes=[];page.on('request',r=>{if(!['GET','HEAD','OPTIONS'].includes(r.method()))writes.push(r.url());});
  await page.goto('./');await page.locator('#voice-practice-open').click();
  const lab=page.locator('#audience-lab'),summary=lab.locator('summary');
  const activity=await page.evaluate(()=>Object.keys(sessionStorage).sort());
  await expect(lab).not.toHaveAttribute('open','');await summary.focus();await page.keyboard.press('Enter');
  await expect(lab).toContainText('קבוצות דמיוניות');await expect(lab).toContainText('6 מתוך 8');await expect(lab).toContainText('2 מתוך 8');
  await lab.locator('[data-audience-choice=a]').click();await expect(lab.getByRole('status')).toContainText('בחירה נפוצה');
  await lab.locator('[data-audience-choice=b]').click();await expect(lab.getByRole('status')).toContainText('התשובה לא השתנתה');
  await expect(lab.locator('[aria-pressed=true]')).toHaveCount(1);
  await expect(page.locator('#voice-timer')).toBeHidden();await expect(page.locator('#voice-score')).toHaveText('0');
  expect(await page.evaluate(()=>Object.keys(sessionStorage).sort())).toEqual(activity);
  expect(writes).toEqual([]);await summary.click();await summary.click();await expect(lab.getByRole('status')).toBeEmpty();
  await page.locator('#voice-practice-start').click();await expect(page.locator('#voice-ready')).toBeVisible();
  await expect(page.locator('#voice-timer')).toBeHidden();
});
