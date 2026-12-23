const form = document.querySelector('#signal-form');
const result = document.querySelector('#signal-result');
const count = document.querySelector('#signal-count');
const saved = document.querySelector('#signal-saved');
const disclosures = Array.from(document.querySelectorAll('.signal-clues details, .signal-recap, .signal-hint'));
const checkboxes = Array.from(form.querySelectorAll('input[type=checkbox]'));
const candidateIds = checkboxes.map(box => box.value);
const key = 'nitzanim_v1_station04_signal_session_v1';
const identity = () => {
  try { return JSON.stringify([localStorage.getItem('nitzanim_v1_team_name'), localStorage.getItem('nitzanim_v1_start_time')]); }
  catch { return null; }
};
let owner = identity(), checked = false;
const marks = () => checkboxes.filter(box => box.checked).map(box => box.value);
const countText = total => total === 0 ? 'לא נשארו הקלטות. אפשר לבטל סימון.' : total === 1 ? 'נשארה הקלטה אחת.' : `נותרו ${total} הקלטות.`;
const feedback = new Map([
  ['a','כמעט: ב"במה" שומעים רק דוברת אחת. אפשר לבטל פסילה ולבדוק שוב.'],
  ['b','כמעט: "חלון" מתחילה לפני הצלצול. אפשר לבטל פסילה ולבדוק שוב.'],
  ['c','כמעט: ב"מסדרון" הסוף חסר. אפשר לבטל פסילה ולבדוק שוב.'],
  ['d','מצאתן! ב"רחבה" שתי דוברות, אחרי הצלצול, וההקלטה נשמרה עד הסוף.'],
]);
function draw(){
  const list = candidateIds.filter(id => !marks().includes(id));
  count.textContent = countText(list.length);
  result.textContent = !checked ? '' : list.length === 1 ? feedback.get(list[0]) : list.length === 0 ? 'אפשר לבטל סימון של אחת ההקלטות.' : 'עוד לא נשארה הקלטה אחת. בדקו איזה רמז עדיין לא השתמשתן בו.';
}
function store(){
  if (owner === null || owner !== identity()) return;
  const marked = marks();
  const open = disclosures.map((item, i) => item.open ? i : -1).filter(i => i !== -1);
  try {
    if (marked.length || open.length || checked) sessionStorage.setItem(key, JSON.stringify({owner, marked, open, checked}));
    else sessionStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
}
function restore(){
  if (owner === null) return false;
  let data;
  try { data = JSON.parse(sessionStorage.getItem(key) ?? 'null'); } catch { return false; }
  const valid = (values, allowed) => Array.isArray(values) && values.length <= allowed.length && new Set(values).size === values.length && values.every(value => allowed.includes(value));
  if (!data || data.owner !== owner || typeof data.checked !== 'boolean' || !valid(data.marked, candidateIds) || !valid(data.open, disclosures.map((_, i) => i))) return false;
  if (!data.marked.length && !data.open.length && !data.checked) return false;
  checkboxes.forEach(box => { box.checked = data.marked.includes(box.value); });
  disclosures.forEach((item, i) => { item.open = data.open.includes(i); });
  checked = data.checked;
  return true;
}
function restart(focus){
  checkboxes.forEach(box => { box.checked = false; });
  disclosures.forEach(item => { item.open = false; });
  checked = false;saved.hidden = true;draw();store();
  if (focus) document.querySelector('#clues').focus();
}
form.addEventListener('submit', event => { event.preventDefault();checked = true;draw();store(); });
form.addEventListener('change', () => { checked = false;draw();store(); });
form.addEventListener('reset', event => {
  event.preventDefault();checkboxes.forEach(box => { box.checked = false; });checked = false;draw();store();
});
saved.querySelector('button').addEventListener('click', () => restart(true));
const resumed = restore();
if (!resumed) restart(false);
saved.hidden = !resumed;
for (const item of disclosures) item.addEventListener('toggle', () => store());
for (const type of ['storage','pageshow']) window.addEventListener(type, () => {
  const latest = identity();if (owner !== latest) {owner = latest;restart(false);}
});
form.hidden = false;
draw();
