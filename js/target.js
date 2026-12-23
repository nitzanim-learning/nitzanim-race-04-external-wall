'use strict';
(() => {
  const by = id => document.getElementById(id);
  const opening = [
    {
      title: 'קליעת פתיחה · אולימפיאדת פריז', target: 15,
      cue: 'כוונו ל־15 מטר: באיזה מענפי פריז 2024 המשתתפות קולעות חץ למטרה?',
      choices: [
        {name: 'שחייה', metres: 8, fact: 'בשחייה מתחרות לפי הזמן שבו מסיימות את המרחק.'},
        {name: 'קשתות', metres: 15, fact: 'בקשתות משתתפות מכוונות חצים למטרה.'},
        {name: 'הוקי שדה', metres: 23, fact: 'בהוקי שדה משתמשות במקל כדי לכוון כדור לשער.'},
      ], source: 'https://www.olympics.com/en/news/olympic-games-paris-2024-sports-calendar-released',
    }, {
      title: 'קליעת מעבדה · פיזיקה', target: 8,
      cue: 'כוונו ל־8 מטר: מי חקרה רדיואקטיביות וזכתה בפרס נובל גם בפיזיקה וגם בכימיה?',
      choices: [
        {name: 'דונה סטריקלנד', metres: 23, fact: 'דונה סטריקלנד זכתה בפרס בפיזיקה על שיטה ליצירת פולסי לייזר קצרים וחזקים.'},
        {name: 'מארי קירי', metres: 8, fact: 'מארי קירי חלקה את פרס הפיזיקה על חקר הקרינה, ובהמשך קיבלה גם את פרס הכימיה.'},
        {name: 'מריה גופרט־מאייר', metres: 15, fact: 'מריה גופרט־מאייר חלקה את פרס הפיזיקה על גילויים במבנה גרעין האטום.'},
      ], source: 'https://www.nobelprize.org/prizes/lists/nobel-prize-awarded-women/',
    }, {
      title: 'קליעת סיום · רפואה', target: 23,
      cue: 'כוונו ל־23 מטר: מי זכתה בפרס נובל על גילוי דרך חדשה לטפל במלריה?',
      choices: [
        {name: 'טו יו יו', metres: 23, fact: 'טו יו יו גילתה טיפול חדש נגד מלריה.'},
        {name: 'גרטרוד בל עליון', metres: 15, fact: 'גרטרוד בל עליון חלקה פרס על גילויים בעקרונות חשובים לטיפול באמצעות תרופות.'},
        {name: 'קטלין קריקו', metres: 8, fact: 'קטלין קריקו חלקה פרס על גילויים שסייעו בפיתוח חיסוני mRNA נגד קורונה.'},
      ], source: 'https://www.nobelprize.org/prizes/lists/nobel-prize-awarded-women/',
    },
  ];
  const relay = [
    {
      title: 'קליעה ראשונה · הופעת בכורה', target: 23,
      cue: 'כוונו ל־23 מטר: איזה ענף נכנס לראשונה למשחקים האולימפיים לבוגרות ולבוגרים בפריז 2024?',
      choices: [
        {name: 'טיפוס ספורטיבי', metres: 8, fact: 'טיפוס ספורטיבי כבר נכלל במשחקי טוקיו 2020.'},
        {name: 'ברייקינג', metres: 23, fact: 'ברייקינג הופיע במשחקים האולימפיים לנוער ב־2018 ובמשחקי הבוגרות והבוגרים לראשונה בפריז 2024.'},
        {name: 'סקייטבורד', metres: 15, fact: 'סקייטבורד כבר נכלל במשחקי טוקיו 2020.'},
      ], source: 'https://www.olympics.com/en/news/breaking-sport-climbing-surfing-skateboarding-paris-2024',
    }, {
      title: 'קליעה שנייה · קולות בספרות', target: 15,
      cue: 'כוונו ל־15 מטר: איזו זוכת נובל לספרות שילבה ראיונות בספריה כדי לתאר את החיים בברית המועצות ואחריה?',
      choices: [
        {name: 'סבטלנה אלכסייביץ׳', metres: 15, fact: 'סבטלנה אלכסייביץ׳ שילבה ראיונות וסיפורים אישיים כדי להביא מגוון קולות מברית המועצות ואחריה.'},
        {name: 'טוני מוריסון', metres: 23, fact: 'טוני מוריסון כתבה על חייהם וההיסטוריה של אפרו־אמריקאים.'},
        {name: 'הרטה מילר', metres: 8, fact: 'הרטה מילר כתבה בין השאר על חוויות המיעוט דובר הגרמנית ברומניה.'},
      ], source: 'https://www.nobelprize.org/prizes/literature/2015/alexievich/facts/',
    }, {
      title: 'קליעה שלישית · סביבה ושלום', target: 8,
      cue: 'כוונו ל־8 מטר: איזו זוכת נובל לשלום עודדה נשים בקניה לשתול עצים כחלק מהמאבק בכריתת יערות?',
      choices: [
        {name: 'מלאלה יוספזאי', metres: 15, fact: 'מלאלה יוספזאי זכתה במשותף בפרס נובל לשלום על המאבק לזכות של כל ילדה וילד לחינוך.'},
        {name: 'ג׳ודי ויליאמס', metres: 23, fact: 'ג׳ודי ויליאמס הובילה קמפיין בין־לאומי לאיסור מוקשים נגד אדם.'},
        {name: 'ונגרי מאטאיי', metres: 8, fact: 'ונגרי מאטאיי ייסדה תנועה שעודדה נשים לשתול עצים כדי להגן על הסביבה ועל הפרנסה המקומית.'},
      ], source: 'https://www.nobelprize.org/prizes/peace/2004/maathai/facts/',
    },
  ];
  const tracks = [{name:'מסלול פתיחה', rounds:opening}, {name:'מסלול מסירה', rounds:relay}];
  const distances = [8,15,23];
  const metres = n => `${n} מ׳`;
  const sessionKey = 'nitzanim_v1_station04_target_session_v1';
  const identity = () => {
    try { return JSON.stringify([localStorage.getItem('nitzanim_v1_team_name'),localStorage.getItem('nitzanim_v1_start_time')]); }
    catch { return null; }
  };
  let track = 0, shots = [], phase = 'aim', revealed = false, selected = null;
  let original = null;
  let sessionOwner = identity();
  const missed = (course,inputs) => course.reduce((indices,r,i)=>{
    if(inputs[i]?.metres!==r.target)indices.push(i);
    return indices;
  },[]);
  const retryIndices = () => missed(tracks[track].rounds,original);
  const rounds = () => original ? retryIndices().map(i=>tracks[track].rounds[i]) : tracks[track].rounds;
  const section = by('target-game'), summary = by('target-summary'), form = by('target-form');
  const feedback = by('target-result'), zones = by('target-zones'), options = by('target-options');
  const score = () => shots.filter((shot,i)=>shot.metres===rounds()[i].target).length;
  const rightAnswer = course => course.choices.find(choice=>choice.metres===course.target);
  const choiceIndex = (r,value) => Number.isInteger(value)&&value>=0&&value<r.choices.length;
  const save = () => {
    if(sessionOwner===null||sessionOwner!==identity())return;
    const snapshot={owner:sessionOwner,track,phase,revealed,selected,shots:shots.map((shot,i)=>rounds()[i].choices.indexOf(shot)),
      original:original?.map((shot,i)=>tracks[track].rounds[i].choices.indexOf(shot))??null};
    try { sessionStorage.setItem(sessionKey,JSON.stringify(snapshot)); } catch { /* Play still works without storage. */ }
  };
  const restore = () => {
    if(sessionOwner===null)return false;
    let cached;
    try { cached=JSON.parse(sessionStorage.getItem(sessionKey)??'null'); } catch { return false; }
    if(!cached||cached.owner!==sessionOwner||!Number.isInteger(cached.track)||!tracks[cached.track]||!['aim','feedback','summary'].includes(cached.phase))return false;
    const full=tracks[cached.track].rounds, inputs=cached.shots;
    let prior=null, courseList=full;
    if(cached.original!=null){
      if(!Array.isArray(cached.original)||cached.original.length!==full.length||!cached.original.every((value,i)=>choiceIndex(full[i],value)))return false;
      prior=cached.original.map((value,i)=>full[i].choices[value]);
      courseList=missed(full,prior).map(i=>full[i]);
      if(courseList.length===0)return false;
    }
    if(!Array.isArray(inputs)||inputs.length>courseList.length||!inputs.every((value,i)=>choiceIndex(courseList[i],value)))return false;
    if(cached.phase==='aim'&&inputs.length===courseList.length)return false;
    if(cached.phase==='feedback'&&inputs.length===0)return false;
    if(cached.phase==='summary'&&inputs.length!==courseList.length)return false;
    track=cached.track;original=prior;shots=inputs.map((value,i)=>courseList[i].choices[value]);phase=cached.phase;
    revealed=phase==='aim'&&track===1&&cached.revealed===true;
    selected=phase==='aim'&&(track===0||revealed)&&choiceIndex(courseList[inputs.length],cached.selected)?cached.selected:null;
    return original!==null||track!==0||inputs.length>0||revealed||selected!==null;
  };
  const el = (tag,css,value) => {
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(value)node.textContent=value;
    return node;
  };
  const drawTrack = (course, result) => {
    zones.replaceChildren(...distances.map(distance=>{
      const zone=el('li','target-zone'), isTarget=distance===course.target, landed=result?.metres===distance;
      zone.toggleAttribute('data-target',isTarget);zone.toggleAttribute('data-landed',landed);
      const marker=el('span','zone-marker',landed?'●':'');marker.setAttribute('aria-hidden','true');
      const label=el('span','zone-label',[isTarget?'מטרה':'',landed?'הכדור שלכן':''].filter(Boolean).join(' · '));
      zone.append(marker,el('bdi','zone-range',metres(distance)),label);
      return zone;
    }));
    by('target-track-caption').textContent=result?`מטרה: ${metres(course.target)}. הכדור נחת ב־${metres(result.metres)}.`:`המטרה בסיבוב הזה: ${metres(course.target)}.`;
  };
  function drawQuestion(i){
    const course=rounds()[i];
    by('target-route').textContent=original?'ניסיון נוסף: רק קליעות שהחטאתן':tracks[track].name;
    by('target-count').textContent=`קליעה ${i+1} מתוך ${rounds().length}`;
    by('target-hits').textContent=`פגיעות: ${score()} מתוך ${rounds().length}`;
    by('target-question').textContent=course.title;
    by('target-cue').textContent=course.cue;
    by('target-coach').textContent=i===0?'בזוג: אחת מקריאה את הרמז, השנייה מציעה תשובה לפני שחושפות. משחקת לבד? נסי לענות בקול לפני החשיפה.':'אם אתן משחקות בתור, החליפו מי קוראת את הרמז ומי מציעה תשובה.';
    by('target-warning').textContent='';
    by('target-leave-retry').hidden=!original;
  }
  function aim(focus=true){
    const i=shots.length, course=rounds()[i], needsReveal=track===1&&!revealed;
    phase='aim';summary.hidden=true;section.hidden=false;feedback.hidden=true;form.hidden=needsReveal;
    by('target-think').hidden=!needsReveal;drawQuestion(i);
    options.replaceChildren(...course.choices.map((choice,n)=>{
      const label=el('label','target-option'), radio=el('input');
      radio.type='radio';radio.name='throwChoice';radio.value=String(n);radio.checked=n===selected;
      label.append(radio,el('span','',choice.name));return label;
    }));
    drawTrack(course);
    if(focus)by('target-question').focus();
  }
  function finish(focus=true){
    phase='summary';section.hidden=true;summary.hidden=false;
    by('target-summary-title').textContent=original?'סיימתן את הניסיון הנוסף':`סיימתן: ${tracks[track].name}`;
    by('target-total').textContent=original?`פגעתן ב־${score()} מתוך ${rounds().length} בניסיון הנוסף. התוצאה המקורית לא השתנתה.`:`פגעתן ב־${score()} מתוך ${rounds().length} מטרות. זה ניקוד לבונוס בלבד.`;
    const missedCount=original?0:missed(rounds(),shots).length;
    const retry=by('target-retry-missed');
    retry.hidden=missedCount===0;
    retry.textContent=missedCount===1?'נסו שוב את הקליעה שהחטאתן':`נסו שוב רק את ${missedCount} הקליעות שהחטאתן`;
    by('target-original').hidden=!original;
    by('target-alternate').hidden=Boolean(original);
    by('target-replay').hidden=Boolean(original);
    by('target-alternate').textContent=`ל${tracks[1-track].name}`;
    by('target-review').replaceChildren(...shots.map((shot,i)=>{
      const course=rounds()[i], right=rightAnswer(course), row=el('li');
      row.append(el('strong','',course.title),el('p','',shot===right?`פגיעה: ${right.name}.`:`בחרתן ${shot.name}. התשובה: ${right.name}.`),el('p','',right.fact));
      return row;
    }));
    if(focus)by('target-summary-title').focus();
  }
  function showFeedback(focus=true){
    phase='feedback';summary.hidden=true;section.hidden=false;
    const i=shots.length-1, course=rounds()[i], result=shots[i];
    drawQuestion(i);drawTrack(course,result);form.hidden=true;by('target-think').hidden=true;feedback.hidden=false;
    const hit=result.metres===course.target, right=rightAnswer(course);
    by('target-result-title').textContent=hit?'בול במטרה!':result.metres<course.target?'הכדור נחת קצר מהמטרה':'הכדור עבר את המטרה';
    by('target-result-copy').textContent=hit?result.fact:`${result.fact} למטרה התאימה התשובה: ${right.name}. ${right.fact}`;
    by('target-source').href=course.source;
    by('target-next').textContent=shots.length===rounds().length?'לתוצאות הבונוס':'לקליעה הבאה';
    if(focus)by('target-result-title').focus();
  }
  function resetAim(){selected=null;revealed=false;aim();save();}
  by('target-reveal').addEventListener('click',()=>{
    if(track!==1||phase!=='aim'||!form.hidden)return;
    revealed=true;by('target-think').hidden=true;form.hidden=false;
    options.querySelector('input')?.focus();save();
  });
  options.addEventListener('change',()=>{
    if(phase!=='aim'||form.hidden)return;
    const value=options.querySelector(':checked')?.value;
    selected=value===undefined?null:Number(value);by('target-warning').textContent='';save();
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(phase!=='aim'||form.hidden||shots.length>=rounds().length)return;
    const course=rounds()[shots.length];
    if(!choiceIndex(course,selected)){
      by('target-warning').textContent='בחרו תשובה לפני הזריקה.';options.querySelector('input')?.focus();return;
    }
    shots.push(course.choices[selected]);selected=null;revealed=false;
    showFeedback();save();
  });
  by('target-next').addEventListener('click',()=>{
    if(phase!=='feedback')return;
    if(shots.length===rounds().length){finish();save();}else resetAim();
  });
  const savedPanel=by('target-saved');
  function keepOwnerCurrent(){
    const owner=identity();
    if(sessionOwner===owner)return;
    sessionOwner=owner;track=0;original=null;shots=[];selected=null;revealed=false;
    if(savedPanel)savedPanel.hidden=true;
    aim(false);save();
  }
  for(const event of ['storage','pageshow'])window.addEventListener(event,keepOwnerCurrent);
  by('target-restart')?.addEventListener('click',()=>{savedPanel.hidden=true;track=0;original=null;shots=[];resetAim();});
  by('target-retry-missed').addEventListener('click',()=>{
    if(phase!=='summary'||original||missed(rounds(),shots).length===0)return;
    if(savedPanel)savedPanel.hidden=true;
    original=shots;shots=[];resetAim();
  });
  function returnToOriginal(){
    if(!original)return;
    shots=original;original=null;finish();save();
  }
  for(const id of ['target-original','target-leave-retry'])by(id).addEventListener('click',returnToOriginal);
  by('target-replay').addEventListener('click',()=>{if(savedPanel)savedPanel.hidden=true;original=null;shots=[];resetAim();});
  by('target-alternate').addEventListener('click',()=>{if(savedPanel)savedPanel.hidden=true;track=1-track;original=null;shots=[];resetAim();});
  if(restore()){
    if(savedPanel)savedPanel.hidden=false;
    if(phase==='feedback')showFeedback(false);else if(phase==='summary')finish(false);else aim(false);
  }else aim(false);
})();
