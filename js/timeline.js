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
  const order = [];
  const placements = [];
  const puzzle = by('timeline-puzzle'), result = by('timeline-result');
  const check = by('timeline-check'), undo = by('timeline-undo');
  const controls=cards.map(card=> {
    const button=el('button','');button.type='button';button.className='target-button target-button-secondary';
    const line=el('span','');line.className='timeline-card-title';
    const placement=el('small','');placement.className='timeline-placement';
    line.append(el('strong',card.name),placement);button.append(line,el('span',card.clue));placements.push(placement);
    button.addEventListener('click',()=>{if(order.includes(card)||order.length===3)return;order.push(card);draw(`נוסף למקום ${order.length}: ${card.name}.`);});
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
  undo.addEventListener('click',()=>{const removed=order.pop();if(removed)draw(`הבחירה ב${removed.name} בוטלה.`);if(undo.disabled)controls[0].focus();});
  check.addEventListener('click',()=>{
    if(order.length!==3)return;
    const correct=canonical.every((card,i)=>card===order[i]);
    by('timeline-result-title').textContent=correct?'בדיוק! זה הסדר הנכון':'זה הסדר הנכון';
    by('timeline-result-copy').textContent=correct?'סידרתן את שלושת פרסי נובל מהישן לחדש.':`הסדר שבחרתן: ${order.map(card=>card.name).join(', ')}.`;
    by('timeline-answers').replaceChildren(...canonical.map(card=>{
      const line=el('li','');const src=el('a',`למקור על ${card.name}`);src.href=card.source;src.className='target-link';
      line.append(el('strong',`${card.year} · ${card.name}`),el('p',card.clue),src);return line;
    }));
    puzzle.hidden=true;result.hidden=false;by('timeline-result-title').focus();
  });
  by('timeline-reset').addEventListener('click',()=>{order.length=0;result.hidden=true;puzzle.hidden=false;draw();by('timeline-heading').focus();});
  puzzle.hidden=false;draw();
})();
