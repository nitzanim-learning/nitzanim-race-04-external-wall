'use strict';
document.addEventListener('DOMContentLoaded', async () => {
  const $=id=>document.getElementById(id);
  const {fallback,normalize,read,save,init}=window.NitzanimGatekeeper;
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
  const showFeedback=(text,success=false)=>{postFeedback.textContent=text;postFeedback.classList.toggle('success',success);};
  const mode=(text,live)=>{$('wall-status').textContent=text;$('wall-status').dataset.live=String(live);};
  const tidy=text=>String(text??'').trim().replace(/\s+/gu,' ');
  const allowed=(person,advice)=>{
    const text=tidy(`${person} ${advice}`).normalize('NFKC');
    return !/(https?:|www\.|@|(?:[+\d][\s().-]*){7}|(?:^|[\s!,.?])(?:זונה|כלבה|מטומטמת|תתאבדי|fuck|bitch)(?=$|[\s!,.?]))/iu.test(text);
  };
  function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
  const decisionUI=$('dilemma-box');
  const draftKey=`${storage}_dilemma_draft`;
  const noteInput=$('wall-advice'), teamInput=$('wall-team'), submit=$('wall-submit');
  let content=null, draft={caseId:'',initial:'',final:'',revealed:false};
  const selectedCase=()=>content?.dilemmas.find(d=>d.id===draft.caseId);
  const finalLabel=()=>selectedCase()?.options.find(o=>o.id===draft.final)?.label;
  const decisionLabel=()=>finalLabel()?`${selectedCase().title}: ${finalLabel()}`:'';
  function saveDraft(){
    if(!decisionUI)return;
    try{sessionStorage.setItem(draftKey,JSON.stringify({...draft,reason:noteInput.value,team:teamInput.value}));}catch{}
  }
  function updateSubmit(){submit.disabled=writePending||!boardReady||(!!decisionUI&&!content);}
  function radios(container,name,options,chosen,onPick){
    container.replaceChildren(...options.map(option=>{
      const label=node('label'), input=node('input');
      input.type='radio';input.name=name;input.value=option.id;input.checked=option.id===chosen;
      input.addEventListener('change',()=>onPick(option.id));label.append(input,node('span',option.label));return label;
    }));
  }
  function syncSummary(){$('decision-summary').textContent=decisionLabel()||'בחרו עמדה סופית בחלק הראשון.';}
  function paintCase(){
    const selected=selectedCase(), detail=$('dilemma-detail'), reveal=$('reveal-twist'), twist=$('twist-panel');
    detail.hidden=!selected;syncSummary();if(!selected)return;
    $('dilemma-title').textContent=selected.title;$('dilemma-situation').textContent=selected.situation;
    $('dilemma-perspectives').replaceChildren(...selected.perspectives.map(p=>node('li',p)));
    $('dilemma-twist').textContent=selected.twist;twist.hidden=!draft.revealed;
    reveal.disabled=!draft.initial;reveal.hidden=draft.revealed;reveal.setAttribute('aria-expanded',String(draft.revealed));
    radios($('initial-choices'),'initial-stance',selected.options,draft.initial,id=>{
      draft.initial=id;reveal.disabled=false;saveDraft();
    });
    radios($('final-choices'),'final-stance',selected.options,draft.final,id=>{
      draft.final=id;syncSummary();saveDraft();
    });
  }
  async function loadDilemmas(){
    if(!decisionUI)return;
    const controller=new AbortController(), deadline=setTimeout(()=>controller.abort(),2500);
    try{
      const response=await fetch('./data/dilemmas.json',{signal:controller.signal});
      if(!response.ok)return;
      const data=await response.json();
      if(!Array.isArray(data.dilemmas)||data.dilemmas.length<2||!data.value?.statement||!data.value.title||!data.discussion)return;
      content=data;
      $('value-title').textContent=data.value.title;$('value-statement').textContent=data.value.statement;
      $('discussion-question').textContent=data.discussion;
      try{
        const stored=JSON.parse(sessionStorage.getItem(draftKey)||'null');
        const selected=data.dilemmas.find(d=>d.id===stored?.caseId);
        if(selected){
          const has=id=>selected.options.some(o=>o.id===id);
          draft={caseId:selected.id,initial:has(stored.initial)?stored.initial:'',final:'',revealed:stored.revealed===true&&has(stored.initial)};
          if(draft.revealed&&has(stored.final))draft.final=stored.final;
          noteInput.value=typeof stored.reason==='string'?stored.reason.slice(0,240):'';
          if(Array.from(teamInput.options).some(option=>option.value===stored.team))teamInput.value=stored.team;
        }
      }catch{}
      radios($('dilemma-choices'),'dilemma-case',data.dilemmas.map(d=>({id:d.id,label:d.title})),draft.caseId,id=>{
        draft={caseId:id,initial:'',final:'',revealed:false};noteInput.value='';saveDraft();paintCase();
      });
      $('reveal-twist').addEventListener('click',()=>{
        if(!draft.initial)return;draft.revealed=true;saveDraft();paintCase();$('twist-panel').focus();
      });
      noteInput.addEventListener('input',saveDraft);teamInput.addEventListener('change',saveDraft);
      paintCase();decisionUI.hidden=false;$('dilemma-fallback').hidden=true;
    }catch{}finally{clearTimeout(deadline);updateSubmit();}
  }
  function resetNote(form){
    if(!decisionUI){form.reset();return;}
    noteInput.value='';
    try{sessionStorage.removeItem(draftKey);}catch{}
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
    if(shared){const link=$('admin-link');link.hidden=!config.adminUrl;if(config.adminUrl)link.href=config.adminUrl;return;}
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
  function unlock(staff=false){state.staff=staff;state.unlocked=true;save(state);updatePass(true);}
  checks.forEach((check,i)=>{check.checked=state.checks[i];check.addEventListener('change',()=>{state.checks[i]=check.checked;if(state.unlocked&&!state.staff&&!state.checks.every(Boolean)){state.unlocked=false;$('keyword-form').hidden=false;$('passed').hidden=true;}keywordFeedback.textContent='';save(state);});});
  $('keyword-form').addEventListener('submit',e=>{
    e.preventDefault();
    if(checks.some(c=>!c.checked)){keywordFeedback.textContent='לפני המעבר, השלימו וסמנו את כל הפעולות בצ׳ק-ליסט.';return;}
    const word=normalize($('keyword').value);
    if(!word){keywordFeedback.textContent='הקלידו את מילת המפתח שמצאתן.';$('keyword').focus();return;}
    if(word!==normalize(config.completionKeyword)){keywordFeedback.textContent='זו עדיין לא מילת המפתח. חפשו את פתק הרמז ונסו שוב.';return;}
    keywordFeedback.textContent='';unlock();
  });
  const resetButton=$('reset-activity'), resetPanel=$('reset-confirmation');
  function showReset(open){
    if(!resetButton)return;
    resetPanel.hidden=!open;resetButton.setAttribute('aria-expanded',String(open));
  }
  if(resetButton){
    resetButton.hidden=false;
    resetButton.addEventListener('click',()=>{
      showReset(resetPanel.hidden);$('reset-result').textContent='';
      if(!resetPanel.hidden)$('reset-cancel').focus();
    });
    $('reset-cancel').addEventListener('click',()=>{showReset(false);resetButton.focus();});
    $('reset-accept').addEventListener('click',()=>{
      if(!staffDialog.open||resetPanel.hidden)return;
      if(writePending){$('reset-result').textContent='ממתינות לאישור שמירת הפתק. נסי שוב בעוד רגע.';return;}
      let cleared=true;
      try{localStorage.removeItem('nitzanim_v1_station04');}catch{cleared=false;}
      try{sessionStorage.removeItem(draftKey);sessionStorage.removeItem(`${storage}_reported`);}catch{cleared=false;}
      state.checks.fill(false);state.unlocked=false;state.staff=false;
      checks.forEach(check=>{check.checked=false;});
      $('keyword-form').reset();$('keyword-form').hidden=false;$('passed').hidden=true;
      keywordFeedback.textContent='';showFeedback('');$('wall-form').reset();
      reported.clear();draft={caseId:'',initial:'',final:'',revealed:false};
      if(content){$('dilemma-choices').querySelectorAll('input').forEach(input=>{input.checked=false;});paintCase();}
      render();showReset(false);resetButton.focus();
      $('reset-result').textContent=cleared?'הפעילות אופסה במכשיר הזה. הפתקים והרמז נשארו על הקיר.':'הפעילות אופסה במסך, אבל הדפדפן לא אפשר למחוק את המצב השמור. אל תשתמשי במכשיר הזה לצוות הבא.';
    });
  }
  init(()=>{
    $('staff-clue').value=board.clue;$('clue-feedback').textContent='';
    if(resetButton){showReset(false);$('reset-result').textContent='';}
    renderStaff();staffDialog.showModal();
  });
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
    if(decisionUI&&(!draft.revealed||!person)){showFeedback('בחרו עמדה סופית אחרי שחשפתן את העדכון.');$('dilemma-box').scrollIntoView({block:'start'});return;}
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
  updateSubmit();updatePass();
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
    $('backup-copy').textContent='בלי חיבור לקיר המשותף, כתבו על נייר וקראו שני פתקים בעמדת המדריכה. בדקו עם המדריכה מה מילת המפתח.';
    addEventListener('offline',refresh);addEventListener('online',()=>{refresh();if(!content)loadDilemmas();});
    await refresh();
    setInterval(()=>{if(!document.hidden)refresh();},15000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  }else{
    board=localRead();try{localStorage.setItem(`${storage}_probe`,'1');localStorage.removeItem(`${storage}_probe`);}catch{storageWorks=false;}
    mode(storageWorks?'לוח מקומי · הפתקים נשמרים רק במכשיר הזה. השתמשו באותו מכשיר לכל הקבוצות.':'אי אפשר לשמור פתקים במכשיר זה. עברו ללוח מנייר.',false);
    boardReady=storageWorks;render();addEventListener('storage',event=>{if(event.key===storage){board=localRead();render();}});
  }
  updateSubmit();await contentReady;
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
});
