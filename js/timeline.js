'use strict';
(() => {
  const cards = [
    { name: 'קטלין קריקו', clue: 'מחקר שסייע לפיתוח חיסוני הקורונה', year: 2023, source: 'https://www.nobelprize.org/prizes/medicine/2023/kariko/facts/' },
    { name: 'מארי קירי', clue: 'מחקר על קרינה בראשית המאה ה־20', year: 1903, source: 'https://www.nobelprize.org/prizes/physics/1903/marie-curie/facts/' },
    { name: 'דורותי הודג׳קין', clue: 'קביעת מבנים של חומרים בעזרת קרני רנטגן באמצע המאה ה־20', year: 1964, source: 'https://www.nobelprize.org/prizes/chemistry/1964/hodgkin/facts/' },
  ];
  const canonical = [...cards].sort((a,b) => a.year-b.year);
  const slots = ['מוקדם ביותר','אחר כך','מאוחר ביותר'];
  const by = id => document.getElementById(id);
  const el = (tag, text) => { const item=document.createElement(tag);item.textContent=text;return item; };
  const sessionKey='nitzanim_v1_station04_timeline_session_v1';
  const identity=()=>{
    try{return JSON.stringify([localStorage.getItem('nitzanim_v1_team_name'),localStorage.getItem('nitzanim_v1_start_time')]);}
    catch{return null;}
  };
  let owner=identity(),complete=false;
  const order = [];
  const placements = [];
  const puzzle = by('timeline-puzzle'), result = by('timeline-result');
  const check = by('timeline-check'), undo = by('timeline-undo'), saved=by('timeline-saved');
  function store(){
    if(owner===null||owner!==identity())return;
    try{
      if(order.length)sessionStorage.setItem(sessionKey,JSON.stringify({owner,order:order.map(card=>cards.indexOf(card)),complete}));
      else sessionStorage.removeItem(sessionKey);
    }catch{ /* Storage is optional. */ }
  }
  function restore(){
    if(owner===null)return false;
    let data;
    try{data=JSON.parse(sessionStorage.getItem(sessionKey)??'null');}catch{return false;}
    if(!data||data.owner!==owner||!Array.isArray(data.order)||data.order.length===0||data.order.length>cards.length||
       data.order.some(i=>!Number.isInteger(i)||i<0||i>=cards.length)||new Set(data.order).size!==data.order.length||
       typeof data.complete!=='boolean'||(data.complete&&data.order.length!==cards.length))return false;
    order.push(...data.order.map(i=>cards[i]));complete=data.complete;return true;
  }
  const controls=cards.map(card=> {
    const button=el('button','');button.type='button';button.className='target-button target-button-secondary';
    const line=el('span','');line.className='timeline-card-title';
    const placement=el('small','');placement.className='timeline-placement';
    line.append(el('strong',card.name),placement);button.append(line,el('span',card.clue));placements.push(placement);
    button.addEventListener('click',()=>{if(order.includes(card)||order.length===3)return;order.push(card);draw(`נוסף למקום ${order.length}: ${card.name}.`);store();});
    return button;
  });
  by('timeline-cards').append(...controls);
  function draw(message='בחרו קודם בפרס המוקדם ביותר.'){
    controls.forEach((button,i)=>{
      const slot=order.indexOf(cards[i]);
      button.setAttribute('aria-disabled',slot>=0?'true':'false');
      placements[i].textContent=slot>=0?`מקום ${slot+1}`:'';
    });
    by('timeline-line').replaceChildren(...slots.map((label,i)=>el('li',`${label}: ${order[i]?.name??'עדיין לא נבחר'}`)));
    check.disabled=order.length!==3;undo.disabled=order.length===0;
    by('timeline-status').textContent=message;
  }
  undo.addEventListener('click',()=>{const removed=order.pop();if(removed){draw(`הבחירה ב${removed.name} בוטלה.`);store();}if(undo.disabled)controls[0].focus();});
  function showResult(focus=true){
    if(order.length!==3)return;
    complete=true;
    const correct=canonical.every((card,i)=>card===order[i]);
    by('timeline-result-title').textContent=correct?'בדיוק! זה הסדר הנכון':'זה הסדר הנכון';
    by('timeline-result-copy').textContent=correct?'סידרתן את שלושת פרסי נובל מהישן לחדש.':`הסדר שבחרתן: ${order.map(card=>card.name).join(', ')}.`;
    by('timeline-answers').replaceChildren(...canonical.map(card=>{
      const line=el('li','');const src=el('a',`למקור על ${card.name}`);src.href=card.source;src.className='target-link';
      line.append(el('strong',`${card.year} · ${card.name}`),el('p',card.clue),src);return line;
    }));
    puzzle.hidden=true;result.hidden=false;if(focus)by('timeline-result-title').focus();
  }
  check.addEventListener('click',()=>{showResult();store();});
  function restart(focus=true){
    order.length=0;complete=false;saved.hidden=true;result.hidden=true;puzzle.hidden=false;draw();store();
    if(focus)by('timeline-heading').focus();
  }
  for(const id of ['timeline-reset','timeline-start-over'])by(id).addEventListener('click',()=>restart());
  for(const event of ['storage','pageshow'])window.addEventListener(event,()=>{
    const latest=identity();if(latest===owner)return;owner=latest;restart(false);
  });
  if(restore()){
    saved.hidden=false;
    if(complete)showResult(false);else{puzzle.hidden=false;draw(`סידרתן ${order.length} מתוך ${cards.length} כרטיסים.`);}
  }else{puzzle.hidden=false;draw();}
})();
