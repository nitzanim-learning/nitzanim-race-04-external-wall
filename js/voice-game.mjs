const $ = id => document.getElementById(id);
const simpleMotion = matchMedia('(prefers-reduced-motion: reduce)');
const guardrails = {
  fairness: [
    ['לבדוק כמה מהר הכלי סיים למיין','המהירות לבדה לא מראה מי נשארה בחוץ.',false],
    ['לבדוק הבדלים לפי נגישות לחוגים ולאפשר ערעור','כך אפשר לזהות מי נדחקה החוצה ולתקן החלטה.',true],
    ['להסתיר מהתלמידות איך נקבעה התוצאה','כשלא יודעים מה קרה, קשה לערער או לתקן הטיה.',false],
  ],
  convenience: [
    ['לשמור את המיקום הקבוע כדי ללמוד הרגלים','זה אוסף מידע שאינו נחוץ לכל חיפוש מסלול.',false],
    ['לאפשר מסלול ידני או מיקום חד־פעמי בלי מעקב קבוע','כך גם מי שאינה רוצה לשתף מיקום יכולה להשתמש בשירות.',true],
    ['לבטל גישה למי שחוסכת בסוללה','כך מי שזקוקה למסלול תישאר בלי חלופה.',false],
  ],
};
const impacts=['equity','privacy','innovation'];
const dims={equity:'שוויון',privacy:'פרטיות',innovation:'מה אפשר לבנות'};
let content=[], scenario, position=0, groupSize=2, tally=[], lastRange=-1, view=null, viewMode='3d', phase='setup', answered=false;
let onComplete=()=>{};
const motionWord=['קרוב','אמצע','רחוק'];
function showFallback(){view=null;viewMode='2d';$('voice-field').dataset.ready='2d';$('voice-mode').hidden=true;$('voice-status').textContent='תצוגה דו־ממדית פעילה. השאלות והכללים זהים.';}
function setMode(mode){viewMode=mode;$('voice-field').dataset.ready=mode;$('voice-mode').setAttribute('aria-pressed',String(mode==='2d'));$('voice-mode').textContent=mode==='3d'?'תצוגה דו־ממדית':'תצוגה תלת־ממדית';if(mode==='3d'&&view){view.resize();if(lastRange>=0)view.toss(lastRange,false);}}
async function prepareScene(){
  if(!globalThis.WebGL2RenderingContext){showFallback();return;}
  try{const {createScene}=await import('./voice-scene.mjs');view=createScene($('voice-canvas'),$('voice-field'),showFallback);setMode(viewMode);$('voice-field').dataset.renderer='three';}
  catch{showFallback();}
}
function option(value,label){const opt=document.createElement('option');opt.value=value;opt.textContent=label;return opt;}
function addButton(text,act){const b=document.createElement('button');b.className='btn ghost';b.type='button';b.textContent=text;b.addEventListener('click',act);return b;}
function renderTurn(){
  if(position>=groupSize){renderResult();return;}
  phase='handoff';answered=false;
  $('voice-turn').hidden=false;$('voice-prompt').hidden=true;$('voice-result').hidden=true;
  $('voice-count').textContent=`תור ${position+1} מתוך ${groupSize}`;
  $('voice-question').textContent=scenario.title;$('voice-context').textContent=scenario.situation;
  $('voice-reveal').hidden=false;$('voice-reveal').textContent='פתחי את קלף הקול שלך';$('voice-question').focus();
}
function reveal(){
  if(phase==='landed'){position++;renderTurn();return;}
  if(phase!=='handoff')return;
  phase='choose';const perspective=scenario.perspectives[position%scenario.perspectives.length];
  $('voice-clue').textContent=perspective;
  $('voice-context').textContent=`${scenario.situation} ${scenario.twist}`;
  $('voice-prompt').hidden=false;$('voice-reveal').hidden=true;
  $('voice-options').replaceChildren(...scenario.options.map((item,i)=>addButton(item.label,()=>throwVoice(i))));
  $('voice-options').querySelector('button')?.focus();
}
function throwVoice(index){
  if(phase!=='choose'||answered)return;
  answered=true;const previous=tally[index]++;
  const max=Math.max(...tally);
  lastRange=previous===0?2:previous+1<max?1:0;
  $('voice-field').querySelectorAll('.voice-static b').forEach((x,i)=>x.classList.toggle('active',i===lastRange));
  if(viewMode==='3d')view?.toss(lastRange,!simpleMotion.matches);
  const key=impacts[position%impacts.length];
  $('voice-range').textContent=`הזריקה הגיעה ${motionWord[lastRange]}. ${previous===0?'זו הפעם הראשונה שהקול הזה נשמע בסבב.':'הקול הזה כבר נשמע בסבב.'}`;
  $('voice-status').textContent=`${dims[key]}: ${scenario.options[index].impact[key]}`;
  $('voice-prompt').hidden=true;$('voice-context').textContent='אמרי לקבוצה מה השפיע על הבחירה שלך. אחר כך העבירי את המכשיר.';
  phase='landed';$('voice-reveal').textContent=position+1===groupSize?'ראו אילו קולות נשמעו':'העבירי לחברה הבאה';$('voice-reveal').hidden=false;$('voice-reveal').focus();
}
function renderResult(){
  phase='reflect';$('voice-turn').hidden=true;$('voice-result').hidden=false;
  $('voice-turn-summary').textContent=`כל ${groupSize} המשתתפות קיבלו תור.`;
  $('voice-tally').replaceChildren(...scenario.options.map((o,i)=>{const li=document.createElement('li');li.textContent=`${o.label}: ${tally[i]>0?'הקול נשמע':'עדיין לא נשמע'}`;return li;}));
  $('voice-missing').textContent=tally.includes(0)?'בחרו קול שלא נשמע. מה אפשר ללמוד ממנו לפני שמחליטות?':'שמעתן את שלוש העמדות. מי עדיין עלולה להישאר בחוץ?';
  $('voice-status').textContent='';$('voice-guard-feedback').textContent='';$('voice-finish').disabled=true;
  $('voice-guard').replaceChildren(option('','בחרו ביחד'),...guardrails[scenario.id].map(([label],i)=>option(String(i),label)));
  $('voice-result-title').focus();
}
function start(){
  if(phase!=='setup')return;
  scenario=content.find(item=>item.id===$('voice-case').value);
  if(!scenario)return;
  groupSize=Number($('voice-team').value);position=0;tally=Array(scenario.options.length).fill(0);
  $('voice-setup').hidden=true;view?.reset();renderTurn();
}
function wire(){
  const gate=window.NitzanimGatekeeper, station=window.StationV4, v5=window.StationV5;
  const state=gate.read();let config=gate.fallback, done=false, loaded=false, pendingProgress=false;
  const openStaff=()=>{ $('staff-wall').showModal(); };
  gate.init(openStaff);
  $('staff-close').addEventListener('click',()=>$('staff-wall').close());
  $('staff-unlock').addEventListener('click',()=>{$('staff-wall').close();complete(true);});
  async function reportCompletion(){
    if(done&&pendingProgress&&loaded&&navigator.onLine&&config.apiUrl&&config.publishableKey){
      pendingProgress=false;
      try{await fetch(new URL('/rest/v1/race_progress',config.apiUrl),{method:'POST',headers:{apikey:config.publishableKey,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({team_name:window.RaceFreeEntry?.progressTeam()||'קבוצה',station:4})});}catch{ /* Existing local completion does not depend on the report. */ }
    }
  }
  function revealFinish(focus){
    $('tasks').hidden=true;$('finish').hidden=false;$('passed').hidden=false;$('next-code').textContent=config.nextCode;
    if(focus)$('pass-summary').focus();
  }
  function complete(staff=false){
    if(done)return;
    done=true;state.checks=[true,true,true];state.unlocked=true;state.staff=staff;gate.save(state);
    const recorded=station.complete();pendingProgress=true;
    station.stage($('passed'),()=>revealFinish(true));station.play('victory');station.celebrate();v5.vibrate();
    dispatchEvent(new Event('race:station-complete'));void reportCompletion();
    if(!recorded)station.toast('המעבר נפתח, אבל המכשיר לא שמר את סימון ההשלמה.');
  }
  onComplete=complete;
  $('voice-team').replaceChildren(...Array.from({length:19},(_,i)=>option(String(i+2),`${i+2} משתתפות`)));
  $('voice-start').addEventListener('click',start);$('voice-mode').addEventListener('click',()=>setMode(viewMode==='3d'?'2d':'3d'));
  $('voice-reveal').addEventListener('click',reveal);
  $('voice-guard').addEventListener('change',()=>{
    const g=$('voice-guard').value;const result=g!==''&&guardrails[scenario.id][Number(g)];
    $('voice-guard-feedback').textContent=result?.[1]||'';$('voice-finish').disabled=!result?.[2];
  });
  $('voice-finish').addEventListener('click',()=>{if(phase==='reflect'&&!$('voice-finish').disabled)onComplete();});
  window.RaceAssist?.mount($('tasks'),{current:()=>!done&&phase!=='setup'?`${phase}:${position}`:null,advance:()=>{
    if(phase==='handoff')reveal();else if(phase==='landed')reveal();else return 'אפשר לעזור לקרוא את הקלף, בלי לבחור או לענות במקום המשתתפת.';
  },description:()=> 'הסיוע פותח את הקלף או מעביר למשתתפת הבאה אחרי תשובה. הוא לא עונה במקום הקבוצה.'});
  if(state.unlocked){done=true;revealFinish(false);}
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
  if(!done)void prepareScene();
  fetch('./data/dilemmas-v3.json').then(r=>{if(!r.ok)throw Error('dilemmas');return r.json();}).then(data=>{
    content=data.dilemmas.filter(x=>guardrails[x.id]);
    $('voice-case').replaceChildren(...content.map(item=>option(item.id,item.title)));$('voice-start').disabled=content.length===0;
  }).catch(()=>{$('voice-status').textContent='הדילמות לא נטענו. פתחו את התחנה פעם אחת עם רשת או השתמשו בהנחיה המודפסת עם המדריכה.';});
  fetch('./data/config.json').then(r=>r.ok?r.json():{}).then(raw=>{
    const safeOrigin=(()=>{try{const u=new URL(raw.apiUrl);return u.protocol==='https:'&&u.hostname.endsWith('.supabase.co')?u.origin:'';}catch{return '';}})();
    config={...config,nextCode:/^NIZ-4[A-Z0-9]{2}$/.test(raw.nextCode)?raw.nextCode:config.nextCode,apiUrl:safeOrigin,publishableKey:typeof raw.publishableKey==='string'?raw.publishableKey:''};
  }).catch(()=>{}).finally(()=>{loaded=true;if(done)$('next-code').textContent=config.nextCode;void reportCompletion();});
}
wire();
