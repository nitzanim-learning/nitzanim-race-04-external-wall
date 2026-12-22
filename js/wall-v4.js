'use strict';
document.addEventListener('DOMContentLoaded', async () => {
  const $=id=>document.getElementById(id);
  const {fallback,normalize,read,save,init}=window.NitzanimGatekeeper;
  const v4=window.StationV4;
  const storage='nitzanim_v1_station04_wall';
  const state=read();
  let config={...fallback}, board={notes:[],clue:''}, shared=false, storageWorks=true, writePending=false, boardReady=false;
  const reported=new Set();
  const checks=['task-person','task-advice','task-read'].map($);
  const postFeedback=$('post-feedback'), keywordFeedback=$('keyword-feedback'), staffDialog=$('staff-wall');
  const safeUrl=value=>{try{const u=new URL(value); return u.protocol==='https:'&&!u.username&&!u.password ? u.href : '';}catch{return '';}};
  function localRead(){
    try {const raw=JSON.parse(localStorage.getItem(storage)); if(raw&&Array.isArray(raw.notes))return {notes:raw.notes,clue:typeof raw.clue==='string'?raw.clue:''};}
    catch {storageWorks=false;}
    return {notes:[],clue:''};
  }
  function localWrite(){try{localStorage.setItem(storage,JSON.stringify(board));return true;}catch{storageWorks=false;boardReady=false;updateSubmit();mode('אי אפשר לשמור פתקים במכשיר זה. עברו ללוח מנייר.',false);return false;}}
  const showFeedback=(text,success=false)=>{postFeedback.textContent=text;postFeedback.classList.toggle('success',success);if(success)v4.play(true);};
  const mode=(text,live)=>{$('wall-status').textContent=text;$('wall-status').dataset.live=String(live);$('wall-skeleton').hidden=true;};
  const tidy=text=>String(text??'').trim().replace(/\s+/gu,' ');
  const allowed=(person,advice)=>{
    const text=tidy(`${person} ${advice}`).normalize('NFKC');
    return !/(https?:|www\.|@|(?:[+\d][\s().-]*){7}|(?:^|[\s!,.?])(?:זונה|כלבה|מטומטמת|תתאבדי|fuck|bitch)(?=$|[\s!,.?]))/iu.test(text);
  };
  function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
  const decisionUI=$('dilemma-box');
  const draftKey=`${storage}_dilemma_draft`;
  const noteInput=$('wall-advice'), teamInput=$('wall-team'), submit=$('wall-submit');
  const sizeInput=$('team-size'), agreementList=$('agreement-list'), lock=$('lock-choice'), revise=$('revise-choice');
  const dimensions=['privacy','equity','innovation'], maxTeamSize=30;
  const makeDraft=caseId=>({caseId,initial:'',final:'',revealed:false,size:0,approvals:[],locked:false});
  let content=null, draft=makeDraft(''), draftTeam='', loadingDilemmas=false;
  const sizeValid=n=>Number.isInteger(n)&&n>=1&&n<=maxTeamSize;
  const allAgree=()=>sizeValid(draft.size)&&draft.approvals.length===draft.size&&draft.approvals.every(a=>a===true);
  const isLocked=()=>draft.locked&&draft.revealed&&!!finalOption()&&allAgree();
  function clearAgreement(){draft.approvals=Array(draft.size).fill(false);draft.locked=false;}
  for(let i=1;i<=maxTeamSize;i++){const option=node('option',String(i));option.value=String(i);sizeInput.append(option);}
  const selectedCase=()=>content?.dilemmas.find(d=>d.id===draft.caseId);
  const finalOption=()=>selectedCase()?.options.find(o=>o.id===draft.final);
  const decisionLabel=()=>isLocked()?`${selectedCase().title}: ${finalOption().label}`:'';
  function saveDraft(){
    if(!decisionUI)return;
    try{localStorage.setItem(draftKey,JSON.stringify({...draft,reason:noteInput.value,team:teamInput.value}));}catch{}
  }
  function updateSubmit(){submit.disabled=writePending||!boardReady||(!!decisionUI&&!isLocked());}
  function radios(container,name,options,chosen,onPick){
    container.replaceChildren(...options.map(option=>{
      const label=node('label'), input=node('input');
      input.type='radio';input.name=name;input.value=option.id;input.checked=option.id===chosen;
      input.addEventListener('change',()=>onPick(option.id));label.append(input,node('span',option.label));return label;
    }));
  }
  function syncSummary(){
    $('decision-summary').textContent=decisionLabel()||(finalOption()?'עוד לא ננעלה החלטה. כל חברות הצוות צריכות לסמן הסכמה.':'בחרו עמדה ונעלו אותה בהסכמה בחלק הראשון.');
    updateSubmit();
  }
  function syncConsensus(){
    const chosen=draft.revealed&&!!finalOption(), locked=isLocked();
    $('impact-panel').hidden=!chosen;$('consensus-panel').hidden=!chosen;
    document.querySelectorAll('input[name="dilemma-case"],input[name="initial-stance"]').forEach(input=>input.disabled=locked);
    $('final-field').disabled=locked;$('agreements').disabled=locked;sizeInput.disabled=locked;
    lock.hidden=locked;lock.disabled=locked||!allAgree();revise.hidden=!locked;
    $('consensus-status').textContent=locked?'ההחלטה ננעלה בהסכמת כולן. אפשר לעבור לקיר.':(draft.size?`${draft.approvals.filter(Boolean).length} מתוך ${draft.size} אישרו. `+(allAgree()?'אפשר לנעול.':'נדרשת הסכמה של כולן.'):'בחרו את גודל הצוות כדי להתחיל.');
    syncSummary();
  }
  function paintAgreement(){
    sizeInput.value=draft.size?String(draft.size):'';
    $('agreements').hidden=!draft.size;
    agreementList.replaceChildren(...draft.approvals.map((agreed,i)=>{
      const label=node('label'), input=node('input');
      input.type='checkbox';input.checked=agreed;
      input.addEventListener('change',()=>{draft.approvals[i]=input.checked;syncConsensus();saveDraft();});
      label.append(input,node('span',`חברה ${i+1} מסכימה`));return label;
    }));
    syncConsensus();
  }
  function paintOutcome(){
    const impact=finalOption()?.impact;
    dimensions.forEach(key=>{$(`impact-${key}`).textContent=impact?.[key]||'';});
    paintAgreement();
  }
  sizeInput.addEventListener('change',()=>{draft.size=Number(sizeInput.value);clearAgreement();paintAgreement();saveDraft();});
  lock.addEventListener('click',()=>{
    if(!draft.revealed||!finalOption()||!allAgree())return;
    draft.locked=true;syncConsensus();saveDraft();revise.focus();v4.play(true);
  });
  revise.addEventListener('click',()=>{
    clearAgreement();paintAgreement();saveDraft();
    $('final-choices').querySelector('input:checked')?.focus();
  });
  function paintCase(){
    const selected=selectedCase(), detail=$('dilemma-detail'), reveal=$('reveal-twist'), twist=$('twist-panel');
    detail.hidden=!selected;if(!selected){paintOutcome();return;}
    $('dilemma-title').textContent=selected.title;$('dilemma-situation').textContent=selected.situation;
    $('dilemma-perspectives').replaceChildren(...selected.perspectives.map(p=>node('li',p)));
    $('dilemma-twist').textContent=selected.twist;twist.hidden=!draft.revealed;
    reveal.disabled=!draft.initial;reveal.hidden=draft.revealed;reveal.setAttribute('aria-expanded',String(draft.revealed));
    radios($('initial-choices'),'initial-stance',selected.options,draft.initial,id=>{
      draft.initial=id;reveal.disabled=false;
      if(draft.revealed){
        draft.final='';clearAgreement();
        $('final-choices').querySelectorAll('input').forEach(input=>input.checked=false);
        paintOutcome();
      }
      saveDraft();
    });
    radios($('final-choices'),'final-stance',selected.options,draft.final,id=>{
      draft.final=id;clearAgreement();paintOutcome();saveDraft();
    });
    paintOutcome();
  }
  async function loadDilemmas(){
    if(!decisionUI||content||loadingDilemmas)return;
    loadingDilemmas=true;$('dilemma-skeleton').hidden=false;$('dilemma-fallback').hidden=true;
    const controller=new AbortController(), deadline=setTimeout(()=>controller.abort(),2500);
    try{
      const response=await fetch('./data/dilemmas-v3.json',{signal:controller.signal});
      if(!response.ok)return;
      const data=await response.json();
      if(!Array.isArray(data.dilemmas)||data.dilemmas.length<2||!data.value?.statement||!data.value.title||!data.discussion||
        !data.dilemmas.every(d=>Array.isArray(d.options)&&d.options.length>=2&&d.options.every(o=>
          dimensions.every(key=>typeof o.impact?.[key]==='string'&&o.impact[key].trim()))))return;
      content=data;
      $('value-title').textContent=data.value.title;$('value-statement').textContent=data.value.statement;
      $('discussion-question').textContent=data.discussion;
      try{
        const stored=JSON.parse(localStorage.getItem(draftKey)||sessionStorage.getItem(draftKey)||'null');
        const selected=data.dilemmas.find(d=>d.id===stored?.caseId);
        if(selected){
          const has=id=>selected.options.some(o=>o.id===id);
          draft=makeDraft(selected.id);
          if(has(stored.initial))draft.initial=stored.initial;
          draft.revealed=stored.revealed===true&&!!draft.initial;
          if(draft.revealed&&has(stored.final))draft.final=stored.final;
          draft.size=sizeValid(stored.size)?stored.size:0;
          clearAgreement();
          if(draft.final&&Array.isArray(stored.approvals)&&stored.approvals.length===draft.size){
            draft.approvals=stored.approvals.map(value=>value===true);
            draft.locked=stored.locked===true&&allAgree();
          }
          noteInput.value=typeof stored.reason==='string'?stored.reason.slice(0,240):'';
          if(Array.from(teamInput.options).some(option=>option.value===stored.team))teamInput.value=draftTeam=stored.team;
        }
      }catch{}
      radios($('dilemma-choices'),'dilemma-case',data.dilemmas.map(d=>({id:d.id,label:d.title})),draft.caseId,id=>{
        const size=draft.size;draft=makeDraft(id);draft.size=size;clearAgreement();noteInput.value='';saveDraft();paintCase();
      });
      $('reveal-twist').addEventListener('click',()=>{
        if(!draft.initial||draft.revealed)return;
        draft.revealed=true;saveDraft();
        v4.stage($('twist-panel'),()=>{paintCase();$('twist-panel').focus();});v4.play();
      });
      noteInput.addEventListener('input',saveDraft);
      teamInput.addEventListener('change',()=>{
        const nextTeam=teamInput.value;
        if(draftTeam&&draftTeam!==nextTeam){
          clearAgreement();noteInput.value='';paintAgreement();
          v4.toast('מספר הקבוצה השתנה. כל חברות הקבוצה החדשה צריכות לאשר מחדש.');
        }
        draftTeam=nextTeam;saveDraft();
      });
      paintCase();decisionUI.hidden=false;$('dilemma-fallback').hidden=true;
    }catch{}finally{clearTimeout(deadline);loadingDilemmas=false;$('dilemma-skeleton').hidden=true;$('dilemma-fallback').hidden=!!content;updateSubmit();}
  }
  function resetNote(form){
    if(!decisionUI){form.reset();return;}
    noteInput.value='';
    saveDraft();
  }
  function persistReport(team){reported.add(team);try{sessionStorage.setItem(`${storage}_reported`,JSON.stringify([...reported]));}catch{}}
  try{for(const n of JSON.parse(sessionStorage.getItem(`${storage}_reported`)||'[]'))reported.add(n);}catch{}
  function render(){
    const notes=board.notes.filter(n=>!n.hidden).slice().sort((a,b)=>b.team-a.team);
    $('wall-empty').hidden=notes.length>0;
    $('clue-card').hidden=!board.clue;
    $('clue-text').textContent=board.clue;
    const fragment=document.createDocumentFragment();
    for(const n of notes){
      const item=node('li','','note');
      item.append(node('p',`קבוצה ${n.team}`,'team'),node('h4',n.person),node('p',n.advice));
      const didReport=reported.has(n.team)||(!shared&&n.reported);
      const report=node('button',didReport?'הדיווח התקבל':'דווחו למדריכה');
      report.type='button';report.disabled=!!didReport;report.setAttribute('aria-label',`${report.textContent}, פתק קבוצה ${n.team}`);
      report.addEventListener('click',async()=>{
        report.disabled=true;
        try{
          if(shared)await api('wall_report',{p_team:n.team});
          else {n.reported=true;if(!localWrite()){n.reported=false;throw Error('storage');}}
          persistReport(n.team);report.textContent='הדיווח התקבל';report.setAttribute('aria-label',`הדיווח התקבל, פתק קבוצה ${n.team}`);renderStaff();
        }catch{report.disabled=false;report.textContent='לא הצלחנו לדווח. נסו שוב';report.setAttribute('aria-label',`לא הצלחנו לדווח על פתק קבוצה ${n.team}. נסו שוב`);}
      });
      item.append(report);fragment.append(item);
    }
    $('wall-list').replaceChildren(fragment);
    renderStaff();
  }
  function renderStaff(){
    $('local-moderation').hidden=shared; $('remote-moderation').hidden=!shared;
    if(shared){const link=$('admin-link');link.hidden=!config.adminUrl;if(config.adminUrl){link.href=config.adminUrl;link.target='_blank';link.rel='noopener noreferrer';}return;}
    const list=$('staff-notes');list.replaceChildren();$('staff-empty').hidden=board.notes.length>0;
    for(const n of board.notes.slice().sort((a,b)=>Number(!!b.reported)-Number(!!a.reported)||a.team-b.team)){
      const row=node('li');const text=node('span',`קבוצה ${n.team}: ${n.person}${n.reported?' · דווח':''}${n.hidden?' · מוסתר':''}`);
      const hide=node('button',n.hidden?'הצגי':'הסתירי','small-button');hide.type='button';
      hide.addEventListener('click',()=>{n.hidden=!n.hidden;if(!localWrite())n.hidden=!n.hidden;render();});
      row.append(text,hide);list.append(row);
    }
  }
  async function api(name,body={}){
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),6000);
    try{
      const response=await fetch(`${config.apiUrl}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:config.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
      if(!response.ok) throw Error('request');
      return await response.json();
    }finally{clearTimeout(timeout);}
  }
  async function refresh(){
    if(!shared)return;
    if(!navigator.onLine){boardReady=false;updateSubmit();mode('אין קליטה. אם נשמר עותק, הוא מוצג כאן. כתבו על נייר עד שהחיבור יחזור.',false);return;}
    try{const data=await api('wall_read');if(!data||!Array.isArray(data.notes))throw Error('response');board={notes:data.notes,clue:typeof data.clue==='string'?data.clue:''};try{localStorage.setItem(`${storage}_snapshot`, JSON.stringify(board));}catch{} boardReady=true;updateSubmit();mode('לוח משותף לכל הקבוצות · מתעדכן אוטומטית',true);render();}
    catch{boardReady=false;updateSubmit();mode('הלוח המשותף לא זמין כרגע. אי אפשר לתלות בו פתק. כתבו על נייר, או רעננו את הקיר אחרי שהחיבור יחזור.',false);}
  }
  function updatePass(focus=false){
    if(!state.unlocked)return;
    $('keyword-form').hidden=true;$('passed').hidden=false;$('next-code').textContent=config.nextCode;$('next-link').href=config.nextStationUrl;
    if(focus)$('pass-summary').focus();
  }
  function unlock(staff=false){
    state.staff=staff;state.unlocked=true;save(state);
    const recorded=v4.complete();
    v4.stage($('passed'),()=>updatePass(true));
    v4.play(true);v4.celebrate();
    if(!recorded)v4.toast('המעבר נפתח, אבל המכשיר לא שמר את סימון ההשלמה.');
  }
  checks.forEach((check,i)=>{check.checked=state.checks[i];check.addEventListener('change',()=>{state.checks[i]=check.checked;if(state.unlocked&&!state.staff&&!state.checks.every(Boolean)){state.unlocked=false;$('keyword-form').hidden=false;$('passed').hidden=true;}keywordFeedback.textContent='';save(state);});});
  $('keyword-form').addEventListener('submit',e=>{
    e.preventDefault();
    if(checks.some(c=>!c.checked)){keywordFeedback.textContent='לפני המעבר, השלימו וסמנו את כל הפעולות בצ׳ק-ליסט.';return;}
    const word=normalize($('keyword').value);
    if(!word){keywordFeedback.textContent='הקלידו את מילת המפתח שמצאתן.';$('keyword').focus();return;}
    if(word!==normalize(config.completionKeyword)){keywordFeedback.textContent='זו עדיין לא מילת המפתח. חפשו את פתק הרמז ונסו שוב.';return;}
    keywordFeedback.textContent='';unlock();
  });
  init(()=>{$('staff-clue').value=board.clue;$('clue-feedback').textContent='';renderStaff();staffDialog.showModal();});
  $('staff-unlock').addEventListener('click',()=>{staffDialog.close();unlock(true);});
  $('staff-close').addEventListener('click',()=>staffDialog.close());
  $('clue-form').addEventListener('submit',e=>{
    e.preventDefault();if(shared)return;
    const value=tidy($('staff-clue').value), message=$('clue-feedback');
    if(normalize(value)!==normalize(config.completionKeyword)){message.textContent='הביטוי לא תואם לרמז שהוגדר לתחנה. בדקי בכרטיס המדריכה.';return;}
    const previous=board.clue;board.clue=value;
    if(!localWrite()){board.clue=previous;message.textContent='לא ניתן לשמור את הרמז במכשיר זה.';return;}
    message.textContent='הרמז נתלה בלוח.';render();
  });
  $('remove-clue').addEventListener('click',()=>{if(shared)return;const previous=board.clue;board.clue='';if(!localWrite()){board.clue=previous;return;}$('staff-clue').value='';$('clue-feedback').textContent='הרמז הוסר מהלוח.';render();});
  for(let i=1;i<=30;i++){const option=node('option',`קבוצה ${i}`);option.value=String(i);$('wall-team').append(option);}
  $('wall-form').addEventListener('submit',async e=>{
    e.preventDefault();if(writePending)return;
    if(!boardReady){showFeedback('הלוח לא זמין. העבירו את הפתק למדריכה על נייר.');return;}
    const team=Number(teamInput.value), person=tidy(decisionUI?decisionLabel():$('wall-person').value), advice=tidy(noteInput.value);
    if(decisionUI&&!isLocked()){showFeedback('חזרו לחלק הראשון ונעלו את ההחלטה בהסכמת כולן.');$('dilemma-box').scrollIntoView({block:'start'});return;}
    if(!Number.isInteger(team)||team<1||team>30||!person||!advice){showFeedback('מלאו את מספר הקבוצה ואת הנימוק שלכן.');return;}
    if(decisionUI&&advice.length<12){showFeedback('כתבו משפט קצר שמסביר למי הבחירה עוזרת ומה החיסרון שלה.');noteInput.focus();return;}
    if(!allowed(person,advice)){showFeedback('הסירו קישורים, פרטי קשר או ניסוח פוגעני ונסו שוב.');return;}
    const duplicate='לקבוצה הזו כבר יש פתק. פנו למדריכה אם צריך לתקן אותו.';
    if(!shared){
      if(board.notes.some(note=>note.team===team)){showFeedback(duplicate);return;}
      board.notes.push({team,person,advice});if(!localWrite()){board.notes.pop();showFeedback('הפתק לא נשמר. כתבו אותו על נייר.');return;}
      render();showFeedback('הפתק נתלה בלוח במכשיר הזה.',true);resetNote(e.target);return;
    }
    writePending=true;$('wall-submit').disabled=true;showFeedback('תולות את הפתק…');
    try{const response=await api('wall_submit',{p_team:team,p_person:person,p_advice:advice});
      if(response==='duplicate'){showFeedback(duplicate);return;}
      if(response!=='saved'){showFeedback('הפתק לא נקלט. בדקו את הטקסט ונסו שוב.');return;}
      resetNote(e.target);showFeedback('הפתק נתלה בלוח המשותף.',true);await refresh();
    }catch{showFeedback('לא התקבל אישור שמירה. רעננו את הלוח לפני שתנסו לפרסם שוב.');}
    finally{writePending=false;updateSubmit();}
  });
  updateSubmit();updatePass();$('wall-skeleton').hidden=false;
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
  const contentReady=loadDilemmas();
  const controller=new AbortController(), clock=setTimeout(()=>controller.abort(),2500);
  try{
    const response=await fetch('./data/config.json',{cache:'no-store',signal:controller.signal});
    const candidate=response.ok?await response.json():{};
    for(const key of ['title','completionKeyword'])if(typeof candidate[key]==='string'&&candidate[key].trim())config[key]=candidate[key].trim();
    config.nextStationUrl=safeUrl(candidate.nextStationUrl)||fallback.nextStationUrl;
    if(/^NIZ-4[A-Z0-9]{2}$/.test(candidate.nextCode))config.nextCode=candidate.nextCode;
    if(candidate.provider==='supabase'){
      const url=safeUrl(candidate.apiUrl);
      if(url&&new URL(url).hostname.endsWith('.supabase.co')&&typeof candidate.publishableKey==='string'&&candidate.publishableKey) {shared=true;config.apiUrl=new URL(url).origin;config.publishableKey=candidate.publishableKey;config.adminUrl=safeUrl(candidate.adminUrl);}
    }
  }catch{}finally{clearTimeout(clock);}
  document.title=`${config.title} | תחנה 04`;updatePass();
  if(shared){
    $('wall-refresh').hidden=false;$('wall-refresh').addEventListener('click',refresh);
    try{const stored=JSON.parse(localStorage.getItem(`${storage}_snapshot`));if(stored&&Array.isArray(stored.notes))board=stored;}catch{}
    render();
    $('backup-copy').textContent='בלי חיבור לקיר המשותף, נעלו את ההחלטה בהסכמת כולן, כתבו את הפתק על נייר וקראו שני פתקים בעמדת המדריכה. בדקו עם המדריכה מה מילת המפתח.';
    addEventListener('offline',refresh);addEventListener('online',refresh);
    await refresh();
    setInterval(()=>{if(!document.hidden)refresh();},15000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  }else{
    board=localRead();try{localStorage.setItem(`${storage}_probe`,'1');localStorage.removeItem(`${storage}_probe`);}catch{storageWorks=false;}
    mode(storageWorks?'לוח מקומי · הפתקים נשמרים רק במכשיר הזה. השתמשו באותו מכשיר לכל הקבוצות.':'אי אפשר לשמור פתקים במכשיר זה. עברו ללוח מנייר.',false);
    boardReady=storageWorks;render();addEventListener('storage',event=>{if(event.key===storage){board=localRead();render();}});
  }
  addEventListener('online',()=>{if(!content)loadDilemmas();});
  updateSubmit();await contentReady;
});
