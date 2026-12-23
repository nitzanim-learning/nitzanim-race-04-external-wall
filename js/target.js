'use strict';
(() => {
  const by = id => document.getElementById(id);
  const courses = [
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
  const distances = [8,15,23];
  const metres = n => `${n} מ׳`;
  let shots = [], shownAnswer = false;
  const section = by('target-game'), summary = by('target-summary'), form = by('target-form');
  const feedback = by('target-result'), zones = by('target-zones'), options = by('target-options');
  const score = () => shots.filter((shot,i)=>shot.metres===courses[i].target).length;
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
  function aim(focus=true){
    const i=shots.length, course=courses[i];
    shownAnswer=false;summary.hidden=true;section.hidden=false;feedback.hidden=true;form.hidden=false;
    by('target-count').textContent=`קליעה ${i+1} מתוך ${courses.length}`;
    by('target-hits').textContent=`פגיעות: ${score()} מתוך ${courses.length}`;
    by('target-question').textContent=course.title;by('target-cue').textContent=course.cue;
    by('target-warning').textContent='';
    options.replaceChildren(...course.choices.map((choice,n)=>{
      const label=el('label','target-option'), radio=el('input');
      radio.type='radio';radio.name='throwChoice';radio.value=String(n);label.append(radio,el('span','',choice.name));
      return label;
    }));
    drawTrack(course);
    if(focus)by('target-question').focus();
  }
  function finish(){
    section.hidden=true;summary.hidden=false;
    by('target-total').textContent=`פגעתן ב־${score()} מתוך ${courses.length} מטרות. זה ניקוד לבונוס בלבד.`;
    by('target-review').replaceChildren(...shots.map((shot,i)=>el('li','',`${courses[i].title}: ${metres(shot.metres)}, מטרה ${metres(courses[i].target)}.`)));
    by('target-summary-title').focus();
  }
  options.addEventListener('change',()=>{by('target-warning').textContent='';});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(shownAnswer||shots.length>=courses.length)return;
    const course=courses[shots.length], selected=options.querySelector(':checked');
    if(!selected){by('target-warning').textContent='בחרו תשובה לפני הזריקה.';options.querySelector('input')?.focus();return;}
    const result=course.choices[Number(selected.value)];
    if(!result)return;
    shownAnswer=true;shots.push(result);drawTrack(course,result);form.hidden=true;feedback.hidden=false;
    const hit=result.metres===course.target, right=course.choices.find(choice=>choice.metres===course.target);
    by('target-hits').textContent=`פגיעות: ${score()} מתוך ${courses.length}`;
    by('target-result-title').textContent=hit?'בול במטרה!':result.metres<course.target?'הכדור נחת קצר מהמטרה':'הכדור עבר את המטרה';
    by('target-result-copy').textContent=hit?result.fact:`${result.fact} למטרה התאימה התשובה: ${right.name}. ${right.fact}`;
    by('target-source').href=course.source;
    by('target-next').textContent=shots.length===courses.length?'לתוצאות הבונוס':'לקליעה הבאה';
    by('target-result-title').focus();
  });
  by('target-next').addEventListener('click',()=>{if(shownAnswer){if(shots.length===courses.length)finish();else aim();}});
  by('target-replay').addEventListener('click',()=>{shots=[];aim();});
  aim(false);
})();
