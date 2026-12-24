import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const hub='https://nitzanim-learning.github.io/nitzanim-race-hub/';
const basePath=/^https:\/\/[^/]+\.supabase\.co\//;
const rounds=[
  {claim:'old',proof:['photo','desk'],wrong:'fake',decoy:'caption'},
  {claim:'change',proof:['organizer','sign'],wrong:'cancel',decoy:'voice'},
];
const requests=new WeakMap();
const rejectProgress=new WeakSet();
test.beforeEach(async ({ context })=>{
  const writes=[];requests.set(context,writes);
  await context.route(basePath,async route=>{
    const r=route.request(),u=new URL(r.url());
    if (r.method()==='POST') {
      writes.push({path:u.pathname,payload:r.postDataJSON()});
      if (u.pathname.endsWith('/race_teams'))return route.fulfill({json:[{team_name:r.postDataJSON().team_name,started_at:new Date(Date.now()-1000).toISOString()}],headers:{'access-control-allow-origin':'*'}});
      if (rejectProgress.has(context))return route.fulfill({status:403,json:{},headers:{'access-control-allow-origin':'*'}});
    }
    return route.fulfill({json:[],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  });
});
const choose=async (page,id)=>{
  const button=page.locator(`[data-proof="${id}"]`);
  const details=button.locator('xpath=ancestor::details');
  if (!await details.getAttribute('open')) {
    if (!await details.evaluate(e=>e.open)) await details.locator('summary').click();
  }
  await button.click();
};
const title=async (page,id)=>page.locator(`input[value="${id}"]`).check();
const review=async page=>page.locator('#check-report').click();
const play=async (page, from=0, through=rounds.length-1)=>{
  for(const [i,round] of rounds.entries()){
    if(i<from||i>through)continue;
    await title(page,round.claim);
    for(const id of round.proof)await choose(page,id);
    await review(page);
    await expect(page.locator('#accepted-title')).toBeFocused();
    await page.locator('#next-case').click();
  }
};

test('opens a fictional newsroom and completes the two evidence checks and correction',async({page,context})=>{
  await page.goto('./');await expect(page.getByRole('heading',{name:'מערכת הקולות',exact:true})).toBeVisible();
  await expect(page.locator('#race-clock')).toBeHidden();await expect(page.locator('#finish')).toBeHidden();
  await page.locator('#news-start').click();await expect(page.locator('#case-title')).toBeFocused();
  await play(page);await expect(page.locator('#edition-lines li')).toHaveCount(2);await expect(page.locator('#edition-lines')).toContainText('תיקון');await expect(page.locator('#edition-lines')).toContainText('16:20');
  expect(requests.get(context)).toHaveLength(0);
  await page.locator('#open-pass').click();await expect(page.locator('#pass-summary')).toBeFocused();await expect(page.locator('#next-code')).toHaveText(/^NIZ-4[A-Z0-9]{2}$/);await expect(page.locator('.found-letter')).toHaveText('נ');
  await expect(page.locator('#next-link')).toHaveAttribute('href',hub);await expect(page.locator('.race-return-nav .race-return-map')).toHaveAttribute('href',hub+'#stations-heading');
  expect(await page.evaluate(()=>localStorage.getItem('nitzanim_v1_station04_complete'))).toBe('true');
  if(await page.evaluate(()=>navigator.onLine))await expect.poll(()=>requests.get(context).filter(x=>x.path.endsWith('/race_progress')).length).toBe(1);
  await page.reload();await expect(page.locator('#passed')).toBeVisible();expect(requests.get(context).filter(x=>x.path.endsWith('/race_progress'))).toHaveLength(1);
});

test('distinguishes wrong claim, weak evidence, absent input and source cap without spoiling the story',async({page,context})=>{
  await page.goto('./');await page.locator('#news-start').click();await review(page);await expect(page.locator('#check-status')).toContainText('כותרת');
  const r=rounds[0];await title(page,r.wrong);await review(page);await expect(page.locator('#check-status')).toContainText('שני מקורות');
  await choose(page,r.proof[0]);await choose(page,r.decoy);await choose(page,r.proof[1]);
  await expect(page.locator('#source-status')).toContainText('כבר בחרתן שני מקורות');
  await expect(page.locator('#proof-list li')).toHaveCount(2);
  await review(page);await expect(page.locator('#check-status')).toContainText('התמונה קיימת בארכיון');
  await title(page,r.claim);await review(page);await expect(page.locator('#check-status')).toContainText('הכותרת מדויקת');
  await choose(page,r.decoy);await choose(page,r.proof[1]);await review(page);await expect(page.locator('#case-accepted')).toBeVisible();
  await expect(page.locator('#check-report')).toBeHidden();expect(requests.get(context)).toHaveLength(0);
});

test('resumes the exact evidence draft and accepted case, without carrying work across groups',async({page})=>{
  await page.goto('./');await page.locator('#news-start').click();await title(page,'old');await choose(page,'desk');
  await page.reload();await expect(page.locator('input[value="old"]')).toBeChecked();await expect(page.locator('#proof-list')).toContainText('צוות הכניסה');
  await choose(page,'photo');await review(page);await page.reload();await expect(page.locator('#case-accepted')).toBeVisible();
  await page.locator('#next-case').click();await expect(page.locator('#case-title')).toContainText('התוכנית השתנתה');
  await page.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','New QA group'));
  await page.reload();await expect(page.locator('#news-start')).toBeVisible();await expect(page.locator('#case')).toBeHidden();
});

test('keeps saved photo, correction and edition drafts across the two-report update',async({page})=>{
  await page.goto('./');
  const loadOldDraft=async draft=>{
    await page.evaluate(draft=>sessionStorage.setItem('nitzanim_v1_station04_newsroom_v1',JSON.stringify({team:'[null,null]',phase:'case',claim:null,proof:[],accepted:false,...draft})),draft);
    await page.reload();
  };
  await loadOldDraft({index:0,claim:'rehearsal',proof:['crew']});
  await expect(page.locator('#case-title')).toContainText('תמונה אמיתית');
  await expect(page.locator('#proof-list li')).toHaveCount(0);
  await loadOldDraft({index:1,claim:'old',proof:['desk']});
  await expect(page.locator('input[value="old"]')).toBeChecked();
  await expect(page.locator('#proof-list')).toContainText('צוות הכניסה');
  await loadOldDraft({index:2,claim:'change',proof:['organizer']});
  await expect(page.locator('#case-title')).toContainText('התוכנית השתנתה');
  await expect(page.locator('input[value="change"]')).toBeChecked();
  await loadOldDraft({index:2,phase:'edition',claim:'change',proof:['organizer','sign'],accepted:true});
  await expect(page.locator('#edition-lines li')).toHaveCount(2);
  await expect(page.locator('#open-pass')).toBeVisible();
});

test('shows the fictional archive and the misleading crop offline, without replacing current evidence',async({page,context})=>{
  await page.goto('./');await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await page.locator('#news-start').click();
  await context.setOffline(true);await page.reload();
  const pictures=page.locator('.photo-sample img');
  await expect(pictures.first()).toBeHidden();
  await page.locator('#sources summary').first().press('Enter');
  await pictures.last().scrollIntoViewIfNeeded();
  await expect.poll(()=>pictures.evaluateAll(images=>images.map(img=>img.complete&&img.naturalWidth>0))).toEqual([true,true]);
  for(const image of await pictures.all())await expect(image).toHaveAttribute('alt',/מדבקה צהובה אלכסונית/);
  await title(page,'old');await choose(page,'photo');await choose(page,'caption');await review(page);
  await expect(page.locator('#check-status')).toContainText('הכותרת מדויקת');
  await choose(page,'caption');await choose(page,'desk');await review(page);
  await expect(page.locator('#accepted-title')).toBeFocused();
});

test('registered race timer keeps ticking, switches at 6/6 and a legacy finish stays available',async({page,context})=>{
  await page.addInitScript(()=>{const p='nitzanim_v1_';if(localStorage.getItem(p+'start_time'))return;localStorage.setItem(p+'team_name','QA newsroom');localStorage.setItem(p+'hub_registered_team','QA newsroom');localStorage.setItem(p+'start_time',String(Date.now()-125000));for(const i of [1,2,3,5,6])localStorage.setItem(p+`station0${i}_complete`,'1');});
  await page.goto('./');const clock=page.locator('#race-elapsed');await expect(clock).not.toBeEmpty();const then=await clock.textContent();await expect(clock).not.toHaveText(then);
  await expect(page.locator('#race-local-finish')).toBeHidden();await page.evaluate(()=>localStorage.setItem('nitzanim_v1_station04_complete','1'));await page.reload();
  await expect(page.locator('#race-clock')).toBeHidden();await expect(page.locator('#race-local-finish')).toContainText('6 מתוך 6');await expect(page.locator('#race-local-finish a')).toHaveAttribute('href',hub+'scoreboard.html');
  await expect(page.locator('#passed')).toBeVisible();expect(requests.get(context)).toHaveLength(0);
});

test('prepared service worker plays and finishes entirely offline with no writes',async({page,context})=>{
  await page.goto('./');await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await page.locator('#news-start').click();await play(page,0,0);
  const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.clearBrowserCache');await cdp.detach();await context.setOffline(true);
  const r=await page.reload();expect(r.fromServiceWorker()).toBe(true);
  await expect(page.locator('#case-title')).toContainText('התוכנית השתנתה');await play(page,1);await page.locator('#open-pass').click();await expect(page.locator('#passed')).toBeVisible();expect(requests.get(context)).toHaveLength(0);
});

for (const outcome of ['acknowledged','unconfirmed','offline']) {
  test(`shows ${outcome} separately from a registered team's local pass`,async({page,context})=>{
    if (outcome==='unconfirmed') rejectProgress.add(context);
    await page.goto('./');await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    await page.locator('[data-race-entry] summary').click();
    await page.locator('[data-race-entry] input').fill('קבוצת בדיקה');
    await page.locator('[data-race-entry] button[type="submit"]').click();
    await expect(page.locator('#race-clock')).toBeVisible();
    await page.locator('#news-start').click();await play(page);
    if (outcome==='offline') await context.setOffline(true);
    await page.locator('#open-pass').click();
    const receipt=page.locator('#race-receipt');
    await expect(receipt).toHaveAttribute('data-state',outcome);
    if (outcome==='acknowledged') await expect(receipt).toContainText('אינו דירוג סופי');
    await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
    await expect(page.locator('.found-letter')).toHaveText('נ');
    await page.reload();await expect(receipt).toHaveAttribute('data-state',outcome);
    await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');
    const writes=requests.get(context).filter(x=>x.path.endsWith('/race_progress'));
    expect(writes).toEqual(outcome==='offline'?[]:[{path:'/rest/v1/race_progress',payload:{team_name:'קבוצת בדיקה',station:4}}]);
  });
}

test('keyboard can open evidence and the closed staff tool always gives the anchored map',async({page,context})=>{
  await page.goto('./');await page.locator('#news-start').press('Enter');
  const first=page.locator('#sources summary').first();await first.press('Enter');await expect(page.locator('[data-proof="photo"]')).toBeVisible();
  await page.locator('[data-proof="photo"]').press('Space');await expect(page.locator('#proof-list')).toContainText('ארכיון בית הספר');
  await page.locator('#station-mark').press('Enter');await expect(page.locator('#staff-dialog')).toBeVisible();
  await expect(page.locator('#staff-dialog .race-return-map')).toHaveAttribute('href',hub+'#stations-heading');
  await expect(page.locator('#staff-wall')).toBeHidden();expect(requests.get(context)).toHaveLength(0);
});

test('paper fallback is printed from initial HTML even without JavaScript',async({browser})=>{
  const c=await browser.newContext({javaScriptEnabled:false});try{
    const p=await c.newPage();await p.goto('./');await expect(p.locator('#print-cases article')).toHaveCount(2);await p.emulateMedia({media:'print'});await expect(p.locator('.print-news')).toBeVisible();await expect(p.locator('.news-front')).toBeHidden();
    await expect(p.locator('#print-cases')).toContainText('ארכיון בית הספר');await expect(p.locator('#print-cases')).toContainText('16:20');
  }finally{await c.close();}
});

test('editorial desk reports no axe violations on entry and on an opened source',async({page})=>{
  await page.goto('./');expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations.map(v=>v.id)).toEqual([]);
  await page.locator('#news-start').click();await page.locator('#sources summary').first().click();expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations.map(v=>v.id)).toEqual([]);
});

test('staff paper fallback and demo are separate, using an isolated test gate',async({page,context})=>{
  await page.route('**/js/race-assist.js',route=>route.fulfill({contentType:'text/javascript',body:'window.RaceAssist={verifyLocalPin:async value=>value==="00000000"};'}));
  await page.goto('./');
  const access=async()=>{await page.locator('#station-mark').press('Enter');await page.locator('#staff-pin').fill('00000000');await page.locator('#staff-form button[type="submit"]').click();await expect(page.locator('#staff-wall')).toBeVisible();};
  await access();await page.locator('#staff-demo').click();await expect(page.locator('#demo-dialog')).toBeVisible();await expect(page.locator('#demo-dialog .race-return-map')).toHaveAttribute('href',hub+'#stations-heading');
  expect(requests.get(context)).toHaveLength(0);await page.locator('#demo-dialog button[type="submit"]').click();
  await expect(page.locator('#finish')).toBeHidden();await access();await page.locator('#staff-unlock').click();
  await expect(page.locator('#next-code')).toHaveText('NIZ-4W7');await expect(page.locator('#news-start')).toBeHidden();await expect.poll(()=>requests.get(context).filter(x=>x.path.endsWith('/race_progress')).length).toBe(1);
});

test('primary action is above the fold and archived bonus routes remain separately reachable online',async({page})=>{
  await page.goto('./');const cta=page.locator('#news-start');await expect(cta).toBeVisible();const box=await cta.boundingBox();expect(box.y+box.height).toBeLessThan(page.viewportSize().height);
  await cta.click();await expect(cta).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
  for(const path of ['target.html','timeline.html','signal.html','studio-pairing.html']){
    await expect(page.locator(`a[href="./${path}"]`)).toHaveCount(0);
    const response=await page.request.get(path);expect(response.ok()).toBe(true);
  }
});
