'use strict';
document.addEventListener('DOMContentLoaded', async () => {
  const $=id=>document.getElementById(id);
  const {fallback,normalize,read,save,init}=window.NitzanimGatekeeper;
  const v4=window.StationV4, v5=window.StationV5;
  const progressOn=true;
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
  function localWrite(){try{localStorage.setItem(storage,JSON.stringify(board));return true;}catch{storageWorks=false;boardReady=false;updateSubmit();mode('אי אפשר לשמור פתקים במכשיר זה. פנו למדריכה.',false);return false;}}
  const showFeedback=(text,success=false)=>{postFeedback.textContent=text;postFeedback.classList.toggle('success',success);if(success)v4.play(true);};
  const mode=(text,live)=>{boardModeKnown=true;$('wall-status').textContent=text;$('wall-status').dataset.live=String(live);$('wall-skeleton').hidden=true;updateSubmit();syncFlow();};
  const tidy=text=>String(text??'').trim().replace(/\s+/gu,' ');
  const allowed=(person,advice)=>{
    const text=tidy(`${person} ${advice}`).normalize('NFKC');
    return !/(https?:|www\.|@|(?:[+\d][\s().-]*){7}|(?:^|[\s!,.?])(?:זונה|כלבה|מטומטמת|תתאבדי|fuck|bitch)(?=$|[\s!,.?]))/iu.test(text);
  };
  function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
  const decisionUI=$('dilemma-box');
  const draftKey=`${storage}_dilemma_draft`;
  const noteInput=$('wall-advice'), teamInput=$('wall-team'), submit=$('wall-submit');
  const flowTitle=$('tasks-title'), action=$('flow-action'), stepBadge=$('flow-step');
  const startDiscussion=$('start-discussion'), reveal=$('reveal-twist'), keywordSubmit=$('keyword-submit');
  let assistedFlow=false;
  let screen='choose', savedPhase=null, interacted=false, resumedChecks=state.checks.some(Boolean), noteSaved=false, boardModeKnown=false, victoryPlayed=false;
  const steps={choose:1,decide:2,write:3,read:4,check:4};
  function syncKeyword(){
    const missing=['בחרו עמדה','כתבו פתק עם נימוק','קראו שני פתקים ושוחחו'].filter((_,i)=>!checks[i].checked);
    const feedback=missing.length?`חסר: ${missing.join(' · ')}. אחר כך סמנו בצ׳ק-ליסט.`:!normalize($('keyword').value)?'הקלידו את מילת המפתח מהפתק או מהמדריכה.':'';
    keywordSubmit.disabled=!!feedback;
    $('keyword-lock-note').hidden=!feedback;
    $('keyword-lock-note').textContent=feedback;
  }
  function hasOwnNote(){return !!teamInput.value&&board.notes.some(note=>String(note.team)===teamInput.value);}
  function syncFlow(){
    $('tasks').hidden=screen==='done';
    $('stage-choose').hidden=screen!=='choose';
    $('dilemma-detail').hidden=screen!=='decide'||!selectedCase();
    $('dilemma-box').hidden=!content||!['choose','decide'].includes(screen);
    $('dilemma-fallback').hidden=!!content||loadingDilemmas||!['choose','decide'].includes(screen);
    $('dilemma-skeleton').hidden=!loadingDilemmas||screen!=='choose';
    $('wall').hidden=!['write','read'].includes(screen);
    $('wall-form').hidden=$('write-navigation').hidden=screen!=='write';
    $('wall-reading').hidden=screen!=='read';
    $('to-reading').hidden=!noteSaved&&!hasOwnNote();
    $('checklist').hidden=$('gate').hidden=screen!=='check';
    $('finish').hidden=screen!=='done';
    const captions={choose:'בחרו דילמה אחת.',decide:'קראו את הדילמה ובחרו עמדה ראשונה.',write:'כתבו פתק עם ההחלטה והנימוק שלכן.',read:'קראו שני פתקים על הקיר או אצל המדריכה.',check:'סמנו את שלוש הפעולות שעשיתן.'};
    if(screen==='decide'){
      if(isLocked()) captions.decide='הושלם: ההחלטה נעולה. עברו לכתיבת הפתק.';
      else if(draft.revealed&&!finalOption()) captions.decide='קראו את העדכון ובחרו את העמדה הסופית.';
      else if(draft.revealed&&!draft.size) captions.decide='בחרו כמה חברות יש בצוות.';
      else if(draft.revealed&&!rolesDone()) captions.decide=drawn?'אמרי משפט בשם הדמות שקיבלת.':'כל אחת בתורה שולפת תפקיד.';
      else if(draft.revealed&&!allAgree()) captions.decide='כל אחת מסמנת את ההסכמה שלה.';
      else if(draft.revealed) captions.decide='נעלו את ההחלטה בהסכמת כולן.';
      else if(draft.initial) captions.decide='קראו את העדכון של הרגע האחרון.';
    }
    if(screen==='write'){
      if(noteSaved||hasOwnNote()) captions.write='הושלם: יש פתק לקבוצה. עברו לקריאת פתקים.';
      else if(!boardModeKnown) captions.write='מחכות לטעינת קיר הפתקים.';
      else if(!boardReady) captions.write=shared?'רעננו את הקיר לפני שתתלו פתק.':'פנו למדריכה כדי לשמור פתק.';
      else if(!teamInput.value) captions.write='בחרו את מספר הקבוצה שלכן.';
      else if(!submit.disabled) captions.write='תלו את הפתק על הקיר.';
      else if(!writePending) captions.write='כתבו משפט שמסביר למה בחרתן כך.';
      else captions.write='מחכות שהפתק יישמר.';
    }
    if(screen==='read') captions.read='קראו שני פתקים של קבוצות אחרות.';
    if(screen==='check'&&checks.every(c=>c.checked)) captions.check='פתחו את פתק הרמז והקלידו את מילת המפתח.';
    if(screen!=='done'){
      stepBadge.textContent=`${steps[screen]} / 4`;
      if(action.textContent!==captions[screen]) action.textContent=captions[screen];
    }
    $('reading-alt').hidden=board.notes.filter(note=>!note.hidden&&Number(note.team)!==Number(teamInput.value)).length>=2;
    startDiscussion.disabled=!selectedCase();
    $('choice-lock-note').hidden=!startDiscussion.disabled;
    $('to-note').hidden=!isLocked();
    $('back-to-choice').hidden=isLocked();
    $('twist-lock-note').hidden=!reveal.disabled||draft.revealed;
    syncKeyword();
    updateAssist();
  }
  function go(next,focus=false){
    const changed=screen!==next;
    screen=next;syncFlow();
    if(changed)resetHints();
    if(focus){
      const heading=next==='done'?$('pass-summary'):flowTitle;
      heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});
    }
  }
  function restoreFlow(){
    if(interacted||state.unlocked)return;
    // The selected card and the last screen are separate: clicking a card does not open it.
    if(savedPhase==='choose')go('choose');
    else if(savedPhase==='decide'&&selectedCase())go('decide');
    else if(['write','read','check'].includes(savedPhase)&&(isLocked()||assistedFlow))go(savedPhase);
    else if(resumedChecks)go('check');
    else if(isLocked())go(hasOwnNote()?'read':'write');
    else if(draft.initial&&selectedCase())go('decide'); // Older drafts without a phase.
    else go('choose');
  }
  function participant(next){interacted=true;go(next,true);saveDraft();}
  startDiscussion.addEventListener('click',()=>{if(selectedCase())participant('decide');});
  $('back-to-choice').addEventListener('click',()=>participant('choose'));
  $('to-note').addEventListener('click',()=>{if(isLocked()) participant('write');});
  $('back-to-discussion').addEventListener('click',()=>participant('decide'));
  $('to-reading').addEventListener('click',()=>{if(noteSaved||hasOwnNote()) participant('read');});
  $('back-to-note').addEventListener('click',()=>participant(isLocked()?'write':(selectedCase()?'decide':'choose')));
  $('read-finished').addEventListener('click',()=>participant('check'));
  const sizeInput=$('team-size'), agreementList=$('agreement-list'), lock=$('lock-choice'), revise=$('revise-choice');
  const dimensions=['privacy','equity','innovation'], maxTeamSize=30;
  const makeDraft=caseId=>({caseId,initial:'',final:'',revealed:false,size:0,approvals:[],locked:false,roles:[],spoke:0});
  let content=null, draft=makeDraft(''), draftTeam='', loadingDilemmas=false;
  const sizeValid=n=>Number.isInteger(n)&&n>=1&&n<=maxTeamSize;
  const rolesDone=()=>sizeValid(draft.size)&&draft.spoke===draft.size;
  const allAgree=()=>rolesDone()&&draft.approvals.length===draft.size&&draft.approvals.every(a=>a===true);
  const isLocked=()=>draft.locked&&draft.revealed&&!!finalOption()&&allAgree();
  function clearAgreement(){draft.approvals=Array(draft.size).fill(false);draft.locked=false;}
  function clearRoles(){draft.roles=[];draft.spoke=0;clearAgreement();}
  const draw=$('role-draw'), spoke=$('role-spoke'), roleCard=$('role-card');
  let drawn=false;
  for(let i=1;i<=maxTeamSize;i++){const option=node('option',String(i));option.value=String(i);sizeInput.append(option);}
  const selectedCase=()=>content?.dilemmas.find(d=>d.id===draft.caseId);
  const caseTitle=d=>({fairness:'מי תתקבל למעבדת הקוד?',convenience:'מסלול הביתה: נוחות או פרטיות?'})[d.id]||d.title;
  const finalOption=()=>selectedCase()?.options.find(o=>o.id===draft.final);
  const decisionLabel=()=>isLocked()?`${selectedCase().title}: ${finalOption().label}`:'';
  function saveDraft(){
    if(!decisionUI)return;
    try{localStorage.setItem(draftKey,JSON.stringify({...draft,phase:screen,assistedFlow,reason:noteInput.value,team:teamInput.value}));}catch{}
  }
  function updateSubmit(){
    const reason=writePending?'מחכות לאישור שהפתק נשמר.':!boardModeKnown?'מחכות לטעינת הקיר.':!boardReady?'הקיר לא זמין לפרסום כרגע. רעננו את הקיר.':!isLocked()?'נעלו את ההחלטה בהסכמת כולן.':!teamInput.value?'בחרו את מספר הקבוצה.':tidy(noteInput.value).length<12?'כתבו נימוק של לפחות 12 תווים.':'';
    submit.disabled=!!reason;
    $('wall-lock-note').hidden=!reason;
    $('wall-lock-note').textContent=reason;
  }
  function radios(container,name,options,chosen,onPick){
    container.replaceChildren(...options.map(option=>{
      const label=node('label'), input=node('input');
      input.type='radio';input.name=name;input.value=option.id;input.checked=option.id===chosen;
      const picked=node('span','נבחר','selected-word');picked.setAttribute('aria-hidden','true');
      const copy=node('span',option.label);copy.append(' ',picked);
      input.addEventListener('change',()=>onPick(option.id));label.append(input,copy);return label;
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
    $('consensus-status').textContent=locked?'הושלם: כולן הסכימו.':(draft.size?(rolesDone()?`${draft.approvals.filter(Boolean).length} מתוך ${draft.size} אישרו. `+(allAgree()?'אפשר לנעול.':'כל מי שעוד לא אישרה צריכה לסמן הסכמה.'):`${draft.spoke} מתוך ${draft.size} הציגו טיעון. השלימו את סבב התפקידים.`):'בחרו את גודל הצוות כדי להתחיל.');
    syncSummary();syncFlow();
  }
  function paintRoles(){
    $('role-round').hidden=!draft.size;
    draw.hidden=spoke.hidden=true;
    if(!draft.size){roleCard.textContent='';return;}
    if(rolesDone()){
      roleCard.textContent='כל חברות הצוות הציגו טיעון. עכשיו כל אחת מסמנת את ההסכמה שלה.';
      return;
    }
    draw.hidden=drawn;spoke.hidden=!drawn;
    if(!drawn){
      draw.textContent=`חברה ${draft.spoke+1}: שלפי תפקיד`;
      roleCard.textContent='';return;
    }
    const [title,hint]=v5.roles[draft.roles[draft.spoke]];
    roleCard.textContent=`חברה ${draft.spoke+1} · ${title}: ${hint}`;
  }
  draw.addEventListener('click',()=>{
    if(!draft.size||rolesDone()||draft.locked)return;
    if(draft.roles.length!==draft.size){draft.roles=v5.drawRoles(draft.size);saveDraft();}
    drawn=true;paintRoles();syncFlow();spoke.focus();
  });
  spoke.addEventListener('click',()=>{
    if(!drawn||rolesDone()||draft.locked)return;
    draft.spoke++;drawn=false;paintAgreement();saveDraft();
    if(rolesDone())agreementList.querySelector('input')?.focus();else draw.focus();
  });
  function paintAgreement(){
    sizeInput.value=draft.size?String(draft.size):'';
    $('agreements').hidden=!rolesDone();
    paintRoles();
    agreementList.replaceChildren(...draft.approvals.map((agreed,i)=>{
      const label=node('label'), input=node('input');
      input.type='checkbox';input.checked=agreed;
      input.addEventListener('change',()=>{if(!rolesDone())return;draft.approvals[i]=input.checked;syncConsensus();saveDraft();});
      label.append(input,node('span',`חברה ${i+1} מסכימה`));return label;
    }));
    syncConsensus();
  }
  function paintOutcome(){
    const impact=finalOption()?.impact;
    dimensions.forEach((key,index)=>v5.meter($(`impact-${key}`),impact?.[key]||'',draft.final,index));
    paintAgreement();
  }
  sizeInput.addEventListener('change',()=>{draft.size=Number(sizeInput.value);drawn=false;clearRoles();paintAgreement();saveDraft();});
  lock.addEventListener('click',()=>{
    if(!draft.revealed||!finalOption()||!allAgree())return;
    draft.locked=true;syncConsensus();saveDraft();$('to-note').focus();v4.play(true);v5.vibrate();
  });
  revise.addEventListener('click',()=>{
    clearAgreement();paintAgreement();saveDraft();
    $('final-choices').querySelector('input:checked')?.focus();
  });
  function paintCase(){
    const selected=selectedCase(), detail=$('dilemma-detail'), reveal=$('reveal-twist'), twist=$('twist-panel');
    detail.hidden=!selected;if(!selected){paintOutcome();return;}
    $('dilemma-title').textContent=caseTitle(selected);$('dilemma-situation').textContent=selected.situation;
    $('initial-context').dataset.revealed=String(draft.revealed);
    $('initial-context').open=!draft.revealed;
    $('dilemma-perspectives').replaceChildren(...selected.perspectives.map(p=>node('li',p)));
    $('dilemma-twist').textContent=selected.twist;twist.hidden=!draft.revealed;
    reveal.disabled=!draft.initial;reveal.hidden=draft.revealed;reveal.setAttribute('aria-expanded',String(draft.revealed));
    radios($('initial-choices'),'initial-stance',selected.options,draft.initial,id=>{
      draft.initial=id;reveal.disabled=false;drawn=false;
      if(draft.revealed){
        draft.final='';clearRoles();
        $('final-choices').querySelectorAll('input').forEach(input=>input.checked=false);
        paintOutcome();
      }
      saveDraft();syncFlow();
    });
    radios($('final-choices'),'final-stance',selected.options,draft.final,id=>{
      draft.final=id;drawn=false;clearRoles();paintOutcome();saveDraft();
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
          savedPhase=Object.hasOwn(steps,stored.phase)?stored.phase:null;
          assistedFlow=stored.assistedFlow===true;
          if(has(stored.initial))draft.initial=stored.initial;
          draft.revealed=stored.revealed===true&&!!draft.initial;
          if(draft.revealed&&has(stored.final))draft.final=stored.final;
          draft.size=sizeValid(stored.size)?stored.size:0;
          clearAgreement();
          if(Array.isArray(stored.roles)&&stored.roles.length===draft.size&&stored.roles.every(role=>Number.isInteger(role)&&role>=0&&role<v5.roles.length)){
            draft.roles=stored.roles;
            draft.spoke=Number.isInteger(stored.spoke)?Math.max(0,Math.min(stored.spoke,draft.size)):0;
          }
          if(draft.final&&rolesDone()&&Array.isArray(stored.approvals)&&stored.approvals.length===draft.size){
            draft.approvals=stored.approvals.map(value=>value===true);
            draft.locked=stored.locked===true&&allAgree();
          }
          noteInput.value=typeof stored.reason==='string'?stored.reason.slice(0,240):'';
          if(Array.from(teamInput.options).some(option=>option.value===stored.team))teamInput.value=draftTeam=stored.team;
        }
      }catch{}
      radios($('dilemma-choices'),'dilemma-case',data.dilemmas.map(d=>({id:d.id,label:caseTitle(d)})),draft.caseId,id=>{
        const size=draft.size;drawn=false;draft=makeDraft(id);draft.size=size;clearAgreement();noteInput.value='';saveDraft();paintCase();
      });
      $('reveal-twist').addEventListener('click',()=>{
        if(!draft.initial||draft.revealed)return;
        draft.revealed=true;saveDraft();
        v4.stage($('twist-panel'),()=>{paintCase();$('twist-panel').focus();});v4.play();
      });
      noteInput.addEventListener('input',()=>{saveDraft();updateSubmit();syncFlow();});
      teamInput.addEventListener('change',()=>{
        const nextTeam=teamInput.value;
        if(draftTeam&&draftTeam!==nextTeam){
          drawn=false;clearRoles();noteInput.value='';noteSaved=false;paintAgreement();
          v4.toast('מספר הקבוצה השתנה. הקבוצה החדשה צריכה לשלוף תפקידים ולאשר מחדש.');
          participant('decide');
        }
        draftTeam=nextTeam;saveDraft();updateSubmit();syncFlow();
      });
      paintCase();restoreFlow();
    }catch{}finally{clearTimeout(deadline);loadingDilemmas=false;updateSubmit();syncFlow();}
  }
  function resetNote(form){
    if(!decisionUI){form.reset();return;}
    noteInput.value='';
    saveDraft();
  }
  function persistReport(team){reported.add(team);try{sessionStorage.setItem(`${storage}_reported`,JSON.stringify([...reported]));}catch{}}
  try{for(const n of JSON.parse(sessionStorage.getItem(`${storage}_reported`)||'[]'))reported.add(n);}catch{}
  let knownNotes=null;
  const wallChannel='BroadcastChannel' in window ? new window.BroadcastChannel('nitzanim-station04-wall-refresh') : null;
  wallChannel?.addEventListener('message',()=>{ if(shared&&!document.hidden)refresh(); });
  function render(showNew=false, tossTeam=0){
    const notes=board.notes.filter(n=>!n.hidden).slice().sort((a,b)=>b.team-a.team);
    $('wall-empty').hidden=notes.length>0;
    $('clue-card').hidden=!board.clue;
    $('clue-text').textContent=board.clue;
    const fragment=document.createDocumentFragment();
    let tossed=null;
    for(const n of notes){
      const item=node('li','','note');
      if(n.team===tossTeam)tossed=item;
      if(n.team===tossTeam||(showNew&&knownNotes&&!knownNotes.has(n.team)))item.dataset.new='true';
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
    syncFlow();restoreFlow();
    knownNotes=new Set(notes.map(note=>note.team));
    if(tossTeam)v5.toss(submit,tossed||$('wall-list-title')||$('wall-list'));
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
  let lastBoard='', refreshSequence=0;
  async function refresh(tossTeam=0){
    if(!shared)return;
    const sequence=++refreshSequence;
    if(!navigator.onLine){boardReady=false;updateSubmit();mode('הקיר המשותף לא זמין כרגע. רעננו את הקיר.',false);return;}
    try{
      const data=await api('wall_read');
      if(!data||!Array.isArray(data.notes))throw Error('response');
      if(sequence!==refreshSequence)return;
      board={notes:data.notes,clue:typeof data.clue==='string'?data.clue:''};
      const signature=JSON.stringify(board);
      if(lastBoard!==signature||tossTeam){
        try{localStorage.setItem(`${storage}_snapshot`,signature);}catch{}
        render(!!lastBoard,tossTeam);
        lastBoard=signature;
      }
      boardReady=true;updateSubmit();mode('קיר משותף: כל מי שפותחת את התחנה יכולה לקרוא את הפתקים.',true);
    } catch {
      if(sequence!==refreshSequence)return;
      boardReady=false;updateSubmit();mode('הקיר המשותף לא זמין כרגע. רעננו את הקיר לפני פרסום פתק.',false);
      if(tossTeam)v5.toss(submit,$('wall-list'));
    }
  }
  const progressHeaders=()=>({apikey:config.publishableKey,'Content-Type':'application/json'});
  const attempted=new Set();
  async function sendProgress(){
    window.dispatchEvent(new Event('race:station-complete'));
    if(!progressOn||!shared||!navigator.onLine)return;
    const name=window.RaceFreeEntry?.progressTeam() || 'קבוצה';
    if(attempted.has(name))return;
    attempted.add(name);
    try{
      const response=await fetch(`${config.apiUrl}/rest/v1/race_progress`,{method:'POST',headers:{...progressHeaders(),Prefer:'return=minimal'},body:JSON.stringify({team_name:name,station:4})});
      if(response.ok)readProgress();else attempted.delete(name);
    }catch{attempted.delete(name);}
  }
  let readingProgress=false;
  async function readProgress(){
    const counter=$('race-global');
    if(!progressOn||!shared||!navigator.onLine){counter.hidden=true;return;}
    if(readingProgress||document.hidden)return;
    readingProgress=true;
    try{
      const teams=new Map();
      for(let offset=0;offset<10000;offset+=500){
        const result=await fetch(`${config.apiUrl}/rest/v1/race_progress?select=team_name,station&order=id.asc&limit=500&offset=${offset}`,{headers:progressHeaders()});
        if(!result.ok)throw Error('progress');
        const rows=await result.json();
        for(const {team_name:name,station} of rows){
          if(typeof name!=='string'||!Number.isInteger(station)||station<1||station>6)continue;
          if(!teams.has(name))teams.set(name,new Set());
          teams.get(name).add(station);
        }
        if(rows.length<500){
          const count=[...teams.values()].filter(stations=>stations.size===6).length;
          counter.textContent=`${count} קבוצות כבר סיימו את המרוץ`;
          counter.hidden=!navigator.onLine;return;
        }
      }
      counter.hidden=true;
    }catch{counter.hidden=true;}finally{readingProgress=false;}
  }
  function updatePass(focus=false){
    if(!state.unlocked)return;
    $('keyword-form').hidden=state.unlocked;$('passed').hidden=!state.unlocked;
    $('next-code').textContent=state.unlocked?config.nextCode:'';
    // The completion link points to the map; no station is the default successor.
    if(state.unlocked)go('done',focus);else syncFlow();
  }
  function unlock(staff=false){
    const alreadyUnlocked=state.unlocked;
    state.staff=staff;state.unlocked=true;save(state);
    const recorded=v4.complete();
    v4.stage($('passed'),()=>updatePass(true));
    if(!alreadyUnlocked&&!victoryPlayed){victoryPlayed=true;v4.play('victory');}
    v4.celebrate();v5.vibrate();
    if(!alreadyUnlocked)sendProgress();
    updateAssist();
    if(!recorded)v4.toast('המעבר נפתח, אבל המכשיר לא שמר את סימון ההשלמה.');
  }
  checks.forEach((check,i)=>{check.checked=state.checks[i];check.addEventListener('change',()=>{
    state.checks[i]=check.checked;if(state.unlocked&&!state.staff&&!state.checks.every(Boolean)){state.unlocked=false;go('check');updatePass();}
    keywordFeedback.textContent='';save(state);syncFlow();
  });});
  const keyword=$('keyword');
  keyword.addEventListener('input',syncKeyword);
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
    if(!boardReady){showFeedback('הקיר לא זמין כרגע. רעננו את הקיר לפני פרסום פתק.');return;}
    const team=Number(teamInput.value), person=tidy(decisionUI?decisionLabel():$('wall-person').value), advice=tidy(noteInput.value);
    if(decisionUI&&!isLocked()){showFeedback('חזרו לחלק הראשון ונעלו את ההחלטה בהסכמת כולן.');$('dilemma-box').scrollIntoView({block:'start'});return;}
    if(!Number.isInteger(team)||team<1||team>30||!person||!advice){showFeedback('מלאו את מספר הקבוצה ואת הנימוק שלכן.');return;}
    if(decisionUI&&advice.length<12){showFeedback('כתבו משפט קצר שמסביר למי הבחירה עוזרת ומה החיסרון שלה.');noteInput.focus();return;}
    if(!allowed(person,advice)){showFeedback('הסירו קישורים, פרטי קשר או ניסוח פוגעני ונסו שוב.');return;}
    const duplicate='לקבוצה הזו כבר יש פתק. פנו למדריכה אם צריך לתקן אותו.';
    if(!shared){
      if(board.notes.some(note=>note.team===team)){showFeedback(duplicate);syncFlow();return;}
      board.notes.push({team,person,advice});if(!localWrite()){board.notes.pop();showFeedback('הפתק לא נשמר. פנו למדריכה.');return;}
      noteSaved=true;render(true,team);showFeedback('הפתק נתלה בלוח במכשיר הזה.',true);resetNote(e.target);updateSubmit();syncFlow();$('to-reading').focus();return;
    }
    writePending=true;updateSubmit();syncFlow();showFeedback('תולות את הפתק…');
    try{const response=await api('wall_submit',{p_team:team,p_person:person,p_advice:advice});
      if(response==='duplicate'){noteSaved=true;showFeedback(duplicate);syncFlow();return;}
      if(response!=='saved'){showFeedback('הפתק לא נקלט. בדקו את הטקסט ונסו שוב.');return;}
      noteSaved=true;resetNote(e.target);showFeedback('הפתק נתלה בלוח המשותף.',true);syncFlow();$('to-reading').focus();wallChannel?.postMessage('update');await refresh(team);
    }catch{showFeedback('לא התקבל אישור שמירה. רעננו את הלוח לפני שתנסו לפרסם שוב.');}
    finally{writePending=false;updateSubmit();syncFlow();}
  });
  const hintData={
    choose:['הסתכלו על שמות הדילמות. באיזה מצב יש לכן שתי דעות שונות?', 'סמנו דילמה אחת ואז לחצו על ״פתחו את הדילמה״.'],
    decide:['בחרו עמדה ראשונה, גם אם עוד לא כולן מסכימות. אחרי העדכון תוכלו לשנות אותה.', 'אם כבר קראתן את העדכון, בדקו שלכל אחת היה תור לדבר ושהיא סימנה את ההסכמה שלה.'],
    write:['התחילו ב״בחרנו כך כי…״ והוסיפו מי תושפע מהבחירה שלכן.', 'בדקו שבחרתן את מספר הקבוצה ושיש בפתק נימוק, בלי שמות ובלי פרטים מזהים.'],
    read:['חפשו פתק מקבוצה אחרת שנימקה בחירה שונה משלכן.', 'אם עדיין אין שני פתקים של קבוצות אחרות, קראו עם המדריכה פתקי דוגמה ושוחחו עליהן.'],
    check:['בדקו שסימנתן את שלוש הפעולות שעשיתן לפני שאתן מחפשות את הרמז.', 'פתחו את פתק הרמז מהמדריכות. אם הוא לא מופיע, בקשו מהמדריכה עזרה במקום לנחש.']
  };
  const hint=node('div','','flow-helper');hint.id='station-hint';hint.hidden=true;
  const hintButton=node('button','צריכות רמז?','btn ghost');hintButton.type='button';hintButton.setAttribute('aria-controls','station-hint-copy');
  const hintCopy=node('p');hintCopy.id='station-hint-copy';hintCopy.setAttribute('role','status');
  hint.append(hintButton,hintCopy);
  let hintTimer,hintIndex=0;
  function armHint(){
    clearTimeout(hintTimer);
    if(!(screen in hintData)||!hint.hidden)return;
    hintTimer=setTimeout(()=>{hint.hidden=false;},180000);
  }
  function resetHints(){
    hint.hidden=true;hintIndex=0;hintCopy.textContent='';hintButton.removeAttribute('aria-disabled');hintButton.textContent='צריכות רמז?';
    const group={choose:'tasks',decide:'tasks',write:'wall',read:'wall',check:'gate'}[screen];
    if(group)$(group).append(hint);
    armHint();
  }
  hintButton.addEventListener('click',()=>{
    const messages=hintData[screen];if(!messages||hintIndex>=messages.length)return;
    hintCopy.textContent=messages[hintIndex++];
    if(hintIndex===messages.length){hintButton.setAttribute('aria-disabled','true');hintButton.textContent='קיבלתן שני רמזים';}
    else hintButton.textContent='רמז נוסף';
  });
  for(const group of ['tasks','wall','gate','checklist'])for(const kind of ['click','input'])$(group).addEventListener(kind,event=>{if(!hint.contains(event.target))armHint();});
  const assistTargets=[['tasks',['choose','decide']],['wall',['write','read']],['gate',['check']]];
  const assistButtons=assistTargets.map(([id,screens])=>[window.RaceAssist?.mount($(id),{
    current:()=>!state.unlocked&&screens.includes(screen)?screen:null,
    advance:current=>{
      if(current==='choose'){
        if(!selectedCase()&&!content?.dilemmas.length)return 'הדילמות עדיין לא נטענו. אפשר לנסות שוב בעוד רגע, או להשתמש בהנחיות הנייר.';
        if(!selectedCase()){draft=makeDraft(content.dilemmas[0].id);paintCase();}
      }
      if(current==='check'){unlock(true);return;}
      assistedFlow=true;
      participant(({choose:'decide',decide:'write',write:'read',read:'check'})[current]);
    },
    description:()=> 'האישור עובר לשלב הבא בלי ליצור פתק, להסכים בשם הקבוצה או להעניק נקודות.',
  }),screens]);
  function updateAssist(){
    for(const [button,screens] of assistButtons)if(button)button.hidden=state.unlocked||!screens.includes(screen);
  }
  // Keep the hints close to the current task and out of the first screen until needed.
  resetHints();
  updateSubmit();updatePass();restoreFlow();$('wall-skeleton').hidden=false;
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
    $('wall-refresh').hidden=false;$('wall-refresh').addEventListener('click',()=>{refresh();readProgress();});
    try{const stored=JSON.parse(localStorage.getItem(`${storage}_snapshot`));if(stored&&Array.isArray(stored.notes))board=stored;}catch{}
    render();
    addEventListener('offline',()=>{refresh();readProgress();});addEventListener('online',()=>{refresh();readProgress();});
    await refresh();
    readProgress();
    setInterval(()=>{if(!document.hidden)refresh();},15000);
    setInterval(readProgress,30000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();readProgress();}});
  }else{
    board=localRead();try{localStorage.setItem(`${storage}_probe`,'1');localStorage.removeItem(`${storage}_probe`);}catch{storageWorks=false;}
    mode(storageWorks?'קיר מקומי: הפתקים נשמרים רק במכשיר הזה. השתמשו באותו מכשיר לכל הקבוצות.':'אי אפשר לשמור פתקים במכשיר זה. פנו למדריכה.',false);
    boardReady=storageWorks;render();addEventListener('storage',event=>{if(event.key===storage){board=localRead();render();}});
  }
  addEventListener('online',()=>{if(!content)loadDilemmas();});
  updateSubmit();await contentReady;
});
