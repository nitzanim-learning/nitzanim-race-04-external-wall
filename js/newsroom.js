'use strict';
(() => {
  const cases = window.NewsroomCases;
  const gate = window.NitzanimGatekeeper;
  const $ = id => document.getElementById(id);
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const progressKey = 'nitzanim_v1_station04_newsroom_v1';
  const ownerKey = `${progressKey}_owner`;
  const recoveryKey = `${progressKey}_recovery`;
  const finishLock = `${progressKey}_finish`;
  const canCoordinateTabs = () => typeof navigator.locks?.request === 'function';
  const draftLifetime = 30 * 60 * 1000;
  const completeKey = 'nitzanim_v1_station04_complete';
  const receiptKey = 'nitzanim_v1_station04_report_receipt';
  const stored = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const identity = () => JSON.stringify([stored('nitzanim_v1_team_name'),stored('nitzanim_v1_start_time')]);
  const blank = (index = 0) => ({team:identity(),phase:'case',index,claim:null,proof:[],accepted:false});
  const legacyOrder = ['scope','context','correction'];
  const enabled = known => [true,false].includes(known);
  const readState = raw => {
    try {
      const s = JSON.parse(raw);
      if (!s || s.team !== identity() || !Number.isInteger(s.index) || !['case','edition'].includes(s.phase) || !enabled(s.accepted)) return null;
      // Old drafts only stored a position. Keep retained cases by ID, not their new position.
      const caseId = s.caseId ?? legacyOrder[s.index];
      if (caseId === 'scope') return blank();
      const index = cases.findIndex(record => record.id === caseId);
      if (index < 0) return null;
      const record = cases[index];
      if (s.claim !== null && !record.claims.some(claim => claim.id === s.claim)) return null;
      if (!Array.isArray(s.proof) || s.proof.length > 2 || new Set(s.proof).size !== s.proof.length || s.proof.some(id => !record.sources.some(src => src.id === id))) return null;
      if (s.accepted && (s.claim !== record.correct || !record.proof.every(id => s.proof.includes(id)))) return null;
      if (s.phase === 'edition' && (!s.accepted || index !== cases.length - 1)) return null;
      return {...s,index};
    } catch { return null; }
  };
  const sessionValue = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
  const savedDone = () => ['1','true'].includes(stored(completeKey));
  const registeredTeam = () => window.RaceFreeEntry?.progressTeam() || 'קבוצה';
  let state = readState(sessionValue(progressKey));
  let recoveryOwner = sessionValue(ownerKey);
  let config = gate.fallback, loaded = false, pendingProgress = false;
  const stationState = gate.read();
  let reportIdentity = null, reportTeam = null, receipt = null;
  let done = stationState.unlocked || savedDone();
  const resume = $('news-resume');
  const start = $('news-start');
  function readBackup() {
    if (!canCoordinateTabs() || registeredTeam() === 'קבוצה') return null;
    try {
      const item = JSON.parse(stored(recoveryKey));
      if (!item || typeof item.owner !== 'string' || !Number.isFinite(item.time) || typeof item.raw !== 'string') return null;
      const draft = readState(item.raw);
      return draft ? {...item,draft} : null;
    } catch { return null; }
  }
  function recoverable() {
    if (done || savedDone() || state) return null;
    const item = readBackup();
    if (!item || item.time > Date.now() || Date.now() - item.time > draftLifetime) return null;
    const draft = item.draft;
    return draft.index || draft.claim !== null || draft.proof.length ? draft : null;
  }
  function syncStart() {
    const draft = Boolean(resume && recoverable());
    if (resume) resume.hidden = !draft;
    start.hidden = Boolean(done || savedDone() || state);
    start.textContent = draft ? 'התחילו מחדש' : 'פתחו את התיק';
    start.classList.toggle('ghost',draft);
  }
  function save(takeOwnership=false) {
    const raw = JSON.stringify({...state,caseId:cases[state.index].id});
    try { sessionStorage.setItem(progressKey,raw); } catch { /* This tab can still play. */ }
    if (!canCoordinateTabs() || registeredTeam() === 'קבוצה' || done || savedDone() || state.team !== identity()) return;
    const other = readBackup();
    if (other && other.owner !== recoveryOwner && !takeOwnership) return;
    try {
      if (takeOwnership || !recoveryOwner) recoveryOwner = crypto.randomUUID();
      localStorage.setItem(recoveryKey,JSON.stringify({owner:recoveryOwner,time:Date.now(),raw}));
    } catch { return; }
    try { sessionStorage.setItem(ownerKey,recoveryOwner); } catch { /* Recovery can be unavailable in restricted storage. */ }
  }
  const reviewReturn = $('review-source');
  let reviewSource = null;
  const setStatus = (text,kind='',source=null) => {
    $('check-status').textContent = text;
    $('check-status').dataset.kind = kind;
    reviewSource = source;
    if (reviewReturn) reviewReturn.hidden = !source;
  };
  const showPanel = id => { for (const view of ['news-intro','case','edition']) $(view).hidden = view !== id; };
  const focus = id => $(id).focus({preventScroll:false});
  const progress = count => { $('desk-count').textContent=`${count} מתוך ${cases.length} דיווחים נבדקו`; $('desk-count').hidden=false; };
  const formattedTime = time => {
    const node = element('bdi',time);
    if (/^\d{2}:\d{2}$/u.test(time)) node.dir='ltr';
    return node;
  };
  const current = () => cases[state.index];
  const claimText = rec => rec.claims.find(c => c.id === rec.correct).text;
  const headlineJump = element('button','עברו לבחירת כותרת','btn ghost source-jump');
  headlineJump.type = 'button';
  headlineJump.addEventListener('click', () => {
    const title = $('compose-title');
    title.scrollIntoView({block:'start',behavior:'instant'});
    title.focus({preventScroll:true});
  });

  function renderProof() {
    const rec = current();
    $('proof-empty').hidden = Boolean(state.proof.length);
    const items = state.proof.map(id => element('li',rec.sources.find(s=>s.id===id).title));
    $('proof-list').replaceChildren(...items);
    $('source-count').textContent = `${state.proof.length} מתוך 2 נבחרו`;
    for (const button of $('sources').querySelectorAll('[data-proof]')) {
      const picked = state.proof.includes(button.dataset.proof);
      button.textContent = picked ? 'מקור מצורף' : 'צרפו כמקור';
      const name = rec.sources.find(s=>s.id===button.dataset.proof).title;
      button.setAttribute('aria-label',`${name}: צירוף למהדורה`);
      button.setAttribute('aria-pressed',String(picked));
      button.disabled = state.accepted;
      if (state.proof.length === 2 && !state.accepted && button.dataset.proof === state.proof[1]) {
        if (headlineJump.previousElementSibling !== button) button.after(headlineJump);
      }
    }
    if (state.proof.length !== 2 || state.accepted) headlineJump.remove();
  }
  function chooseProof(id) {
    if (state.accepted) return;
    const title = current().sources.find(source => source.id === id).title;
    if (state.proof.includes(id)) {
      state.proof = state.proof.filter(source => source !== id);
      $('source-status').textContent = `המקור ״${title}״ הוסר.`;
    } else if (state.proof.length === 2) {
      $('source-status').textContent = 'כבר בחרתן שני מקורות. להסרה, לחצו שוב על המקור המצורף.';
      return;
    } else {
      state.proof.push(id);
      $('source-status').textContent = `המקור ״${title}״ צורף.`;
    }
    setStatus('');renderProof();save();
  }
  function showAccepted(moveFocus=false) {
    const rec = current();
    $('case-accepted').hidden = false;
    $('claims').disabled = true;
    $('check-report').hidden = true;
    $('case-hint').hidden = true;
    $('accepted-title').textContent = claimText(rec);
    $('accepted-why').textContent = rec.why;
    $('next-case').textContent = state.index === cases.length - 1 ? 'למהדורה שלכן' : 'המשיכו לדיווח הבא';
    progress(state.index + 1);
    const row = $('case-track').children[state.index];
    row.dataset.state = 'done';
    renderProof();
    if (moveFocus) focus('accepted-title');
  }
  function photoComparison() {
    const comparison = element('div','','photo-comparison');
    const legend = element('p','השוו בין ההמחשות. איזה פרט נשאר זהה גם אחרי החיתוך?','quiet photo-prompt');
    comparison.append(legend);
    for (const sample of [
      {file:'gate-archive',caption:'ארכיון בית הספר · לפני שבוע',alt:'שער סגור. מימין למנעול מדבקה צהובה אלכסונית. לצדי השער רואים קיר ולוח.'},
      {file:'gate-repost',caption:'השיתוף החדש · ״צולם היום!״',alt:'תקריב של מנעול שער סגור. מימין למנעול מדבקה צהובה אלכסונית. הקיר והלוח מחוץ לתמונה.'},
    ]) {
      const still = element('figure','','photo-sample'), image = element('img');
      image.src=`./css/evidence/${sample.file}.svg`;image.alt=sample.alt;image.width=320;image.height=140;image.loading='lazy';
      still.append(image,element('figcaption',sample.caption));comparison.append(still);
    }
    return comparison;
  }
  function renderCase(moveFocus=true) {
    showPanel('case');
    const rec = current();
    progress(state.index + Number(state.accepted));
    const track = cases.map((item,index) => {
      const row=element('li',item.tab);
      row.dataset.state = index < state.index ? 'done' : index === state.index ? 'current' : 'waiting';
      if (index === state.index) row.setAttribute('aria-current','step');
      return row;
    });
    $('case-track').replaceChildren(...track);
    $('case-meta').replaceChildren(`דיווח ${state.index+1} · `,formattedTime(rec.filed));
    $('case-title').textContent=rec.label;
    $('case-report').textContent=rec.report;
    $('hint-text').textContent=rec.hint;
    $('case-hint').open=false; $('case-hint').hidden=false;
    const sourceNodes = rec.sources.map(source => {
      const card = element('details','', 'source');
      const summary = element('summary');
      const title = element('span',source.title,'source-name');
      const meta = element('span',`${source.kind} · `,'source-meta');
      meta.append(formattedTime(source.time));
      summary.append(title,meta);
      const body = element('div','', 'source-body'), button = element('button','צרפו כמקור','btn ghost attach');
      button.type='button';button.dataset.proof=source.id;
      button.addEventListener('click',() => chooseProof(source.id));
      if (source.compare) body.append(photoComparison());
      body.append(element('p',source.body),button);card.append(summary,body);
      return card;
    });
    $('sources').replaceChildren(...sourceNodes);
    const options = rec.claims.map(option => {
      const label = element('label','', 'claim'), input=element('input');
      input.type='radio';input.name='headline';input.value=option.id;input.checked=state.claim===option.id;
      input.addEventListener('change',() => { state.claim=option.id;setStatus('');save(); });
      label.append(input,element('span',option.text));return label;
    });
    const legend=$('claims').querySelector('legend');
    $('claims').replaceChildren(legend,...options);$('claims').disabled=false;
    $('case-accepted').hidden = true;$('check-report').hidden=false;
    $('source-status').textContent='';setStatus('');renderProof();
    if(state.accepted)showAccepted(moveFocus);
    else if(moveFocus) focus('case-title');
  }
  function review() {
    if (!state || state.accepted) return;
    const rec=current();
    if(!state.claim) { setStatus('בחרו קודם כותרת לדיווח.', 'retry');return; }
    if (state.proof.length !== 2) {setStatus('צרפו שני מקורות שבאמת תומכים בכותרת.','retry');return;}
    if(state.claim !== rec.correct) {setStatus(rec.claims.find(c=>c.id===state.claim).reason,'retry');return;}
    const toReview = state.proof.filter(id => !rec.proof.includes(id));
    if (toReview.length) {
      const feedback = toReview.map(id => rec.sources.find(source => source.id === id).review).filter(Boolean).join(' ') || rec.hint;
      setStatus(`הכותרת מדויקת. ${feedback}`,'retry',toReview[0]);
      return;
    }
    state.accepted=true;save();setStatus('הדיווח נבדק והוא מוכן למהדורה.','ready');showAccepted(true);
  }
  function renderEdition(moveFocus=true) {
    showPanel('edition');progress(cases.length);
    $('edition-lines').replaceChildren(...cases.map(rec => {
      const row=element('li'), info=element('p',rec.edit,'quiet');
      const head=element('h4',claimText(rec));const meta=element('p',`${rec.tab} · `,'eyebrow');
      meta.append(formattedTime(rec.filed));row.append(meta,head,info);return row;
    }));
    if (moveFocus) focus('edition-title');
  }
  function next() {
    if (!state?.accepted) return;
    if (state.index === cases.length-1) { state.phase='edition';save();renderEdition();return; }
    state=blank(state.index+1);save();renderCase();
  }
  const receiptText = {
    pending:'ממתינות לאישור מהשרת. קוד המעבר כבר זמין.',
    acknowledged:'השרת אישר שקיבל את הדיווח על השלמת התחנה. האישור אינו דירוג סופי.',
    offline:'הדיווח לא נשלח כי לא היה חיבור לרשת. הראו למדריכה את הקוד.',
    unconfirmed:'לא התקבל אישור מהשרת. הראו למדריכה את הקוד ובדקו אם התחנה מופיעה בלוח.',
    local:'ההשלמה הזו לא תתווסף לזמן הקבוצה. אם נרשמתן בטלפון אחר, השלימו מהטלפון שנרשם.',
  };
  function renderReceipt() {
    if (!done) return;
    const official = registeredTeam() !== 'קבוצה';
    let state = official ? 'unconfirmed' : 'local';
    if (official) {
      if (receipt?.identity === identity()) state = receipt.state;
      else {
        try {
          const prior = JSON.parse(stored(receiptKey));
          if (prior?.identity === identity() && ['acknowledged','offline','unconfirmed'].includes(prior.state)) state = prior.state;
        } catch { /* A missing receipt cannot confirm a write. */ }
      }
    }
    const output = $('race-receipt');
    if (output.dataset.state !== state) {
      output.dataset.state = state;
      output.textContent = receiptText[state];
    }
    $('race-receipt-board').hidden = !['acknowledged','unconfirmed'].includes(state);
  }
  function recordReceipt(state) {
    if (reportTeam === 'קבוצה' || reportIdentity !== identity()) return;
    receipt = { identity:reportIdentity,state };
    try { localStorage.setItem(receiptKey,JSON.stringify(receipt)); } catch { /* Display the in-page result even without storage. */ }
    renderReceipt();
  }
  async function reportCompletion() {
    if (!done || !pendingProgress) return;
    if (!navigator.onLine) { recordReceipt('offline'); return; }
    if (!loaded) return;
    if (!config.apiUrl || !config.publishableKey || reportIdentity !== identity()) {
      pendingProgress=false;recordReceipt('unconfirmed');return;
    }
    pendingProgress=false;
    recordReceipt('pending');
    try {
      const response = await fetch(new URL('/rest/v1/race_progress',config.apiUrl),{method:'POST',headers:{apikey:config.publishableKey,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({team_name:reportTeam,station:4}),signal:AbortSignal.timeout(10000),redirect:'error'});
      recordReceipt(response.ok?'acknowledged':'unconfirmed');
    } catch { recordReceipt('unconfirmed'); }
  }
  function showFinish(moveFocus=true) {
    start.hidden=true;if(resume)resume.hidden=true;$('tasks').hidden=true;$('finish').hidden=false;$('passed').hidden=false;$('next-code').textContent=config.nextCode;
    if(moveFocus)focus('pass-summary');
    renderReceipt();
  }
  let completionRequested = false;
  function complete(staff=false) {
    if (done || completionRequested) return;
    if (!canCoordinateTabs() || registeredTeam() === 'קבוצה') { finishStation(staff); return; }
    const requestedTeam = identity();
    completionRequested = true;
    void navigator.locks.request(finishLock, () => {
      if (identity() === requestedTeam) finishStation(staff);
    }).catch(() => {
      if (identity() === requestedTeam) finishStation(staff,false);
    }).finally(() => { completionRequested = false; });
  }
  function finishStation(staff,canReport=true) {
    if(done)return;
    if(savedDone()) { done=true;showFinish();return; }
    done=true;stationState.checks=[true,true,true];stationState.unlocked=true;stationState.staff=staff;gate.save(stationState);
    let recorded=false;
    try { localStorage.setItem(completeKey,'true'); recorded=true; } catch { /* Keep the visible code. */ }
    try { if(readBackup())localStorage.removeItem(recoveryKey); } catch { /* A completed station never shows a recovery offer. */ }
    reportIdentity=identity();reportTeam=registeredTeam();
    if (reportTeam !== 'קבוצה') receipt={identity:reportIdentity,state:navigator.onLine?'pending':'offline'};
    pendingProgress=canReport && (!canCoordinateTabs() || reportTeam === 'קבוצה' || recorded);
    if (!pendingProgress) recordReceipt('unconfirmed');
    showFinish();window.dispatchEvent(new Event('race:station-complete'));void reportCompletion();
    if(!recorded)$('station-toast').textContent='המעבר נפתח, אבל המכשיר לא שמר את סימון ההשלמה.';
  }
  function startClock() {
    const chip=$('race-clock'), finish=$('race-local-finish'), status=$('race-local-finish-status');
    const message='6 מתוך 6 שמורות במכשיר. את הזמן לדירוג בדקו בחיבור לרשת:';
    const update=()=>{
      const team=stored('nitzanim_v1_team_name');
      const raw=team && team===stored('nitzanim_v1_hub_registered_team') && stored('nitzanim_v1_start_time');
      const then=raw && (/^\d+$/u.test(raw) ? Number(raw) : Date.parse(raw));
      const started=then>0 && then<=Date.now();
      const allSaved=started && window.RaceFreeEntry?.localCompletionCount?.()===6;
      chip.hidden=!started || allSaved;
      if(finish.hidden===allSaved){finish.hidden=!allSaved;status.textContent=allSaved?message:'';}
      const elapsed=$('race-elapsed');
      if(chip.hidden){elapsed.textContent='';return;}
      const seconds=Math.floor((Date.now()-then)/1000), pad=n=>String(n).padStart(2,'0');
      elapsed.textContent=`${pad(Math.floor(seconds/60))}:${pad(seconds%60)}`;
    };
    update();setInterval(update,1000);
    for(const event of ['race:registration','race:station-complete','pageshow','storage'])window.addEventListener(event,update);
  }
  const map=document.querySelector('.race-return-nav > .race-return-map');
  for (const dialog of document.querySelectorAll('dialog')) dialog.append(map.cloneNode(true));
  gate.init(()=>$('staff-wall').showModal());
  $('staff-close').addEventListener('click',()=>$('staff-wall').close());
  $('staff-unlock').addEventListener('click',()=>{$('staff-wall').close();complete(true);});
  $('staff-demo').addEventListener('click',()=>{$('staff-wall').close();$('demo-dialog').showModal();});
  start.addEventListener('click',()=>{if(done||savedDone()||state)return;state=blank();save(true);syncStart();renderCase();});
  resume?.addEventListener('click',() => {
    const draft = recoverable();
    if (!draft) { syncStart(); if(!start.hidden)start.focus(); return; }
    state=draft;save(true);syncStart();
    if (state.phase === 'edition') renderEdition(); else renderCase();
  });
  $('paper-print').addEventListener('click',()=>window.print());
  $('check-report').addEventListener('click',review);
  reviewReturn?.addEventListener('click', () => {
    if (!reviewSource) return;
    const button = [...$('sources').querySelectorAll('[data-proof]')].find(node => node.dataset.proof === reviewSource);
    if (button) {
      button.closest('details').open = true;
      button.focus();
    }
  });
  $('next-case').addEventListener('click',next);
  $('open-pass').addEventListener('click',()=>{if(state?.phase==='edition'&&state.accepted)complete();});
  syncStart();$('paper-print').hidden=false;
  startClock();
  for (const event of ['race:registration','pageshow','storage']) window.addEventListener(event,()=>{renderReceipt();syncStart();});
  if(done)showFinish(false);
  else if(state?.phase==='edition')renderEdition(false);
  else if(state)renderCase(false);
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
  fetch('./data/config.json').then(r=>r.ok?r.json():{}).then(raw=>{
    const safeOrigin=(()=>{try{const u=new URL(raw.apiUrl);return u.protocol==='https:'&&u.hostname.endsWith('.supabase.co')?u.origin:'';}catch{return '';}})();
    config={...config,nextCode:/^NIZ-4[A-Z0-9]{2}$/.test(raw.nextCode)?raw.nextCode:config.nextCode,apiUrl:safeOrigin,publishableKey:typeof raw.publishableKey==='string'?raw.publishableKey:''};
  }).catch(()=>{}).finally(()=>{loaded=true;if(done)$('next-code').textContent=config.nextCode;void reportCompletion();});
})();
