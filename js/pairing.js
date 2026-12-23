const pairing = document.querySelector('#pairing');
const slots = Array.from(pairing.querySelectorAll('select'));
const output = document.querySelector('#pairing-result');
const notice = document.querySelector('#pairing-saved');
const key = 'nitzanim_v1_station04_studio_pairing_session_v1';
const choices = new Set(['', 'clap', 'double', 'hum']);
const identity = () => {
  try { return JSON.stringify([localStorage.getItem('nitzanim_v1_team_name'), localStorage.getItem('nitzanim_v1_start_time')]); }
  catch { return null; }
};
let owner = identity(), checked = false;
const selection = () => slots.map(control => control.value);
function draw(){
  if (!checked) { output.textContent = ''; return; }
  const [stage, windowSound, square] = selection();
  if (!stage || !windowSound || !square) output.textContent = 'בחרו צליל לכל אחד משלושת המקומות.';
  else if (new Set([stage, windowSound, square]).size !== 3) output.textContent = 'כל צליל הוקלט רק פעם אחת. בדקו איזה צליל מופיע פעמיים.';
  else if (square !== 'clap') output.textContent = 'קראו את שני הפתקים על מחיאת הכף. שניהם פוסלים מקום אחר.';
  else if (stage !== 'double') output.textContent = 'מצאתן את מחיאת הכף! עכשיו בדקו איזה צליל לא הוקלט בבמה.';
  else output.textContent = 'בדיוק! מחיאת הכף הוקלטה ברחבה, הצליל הכפול בבמה והזמזום בחלון.';
}
function store(){
  if (owner === null || owner !== identity()) return;
  try {
    const current = selection();
    if (current.some(Boolean)) sessionStorage.setItem(key, JSON.stringify({owner, current, checked}));
    else sessionStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
}
function restore(){
  if (owner === null) return false;
  let draft;
  try { draft = JSON.parse(sessionStorage.getItem(key) ?? 'null'); } catch { return false; }
  if (!draft || draft.owner !== owner || typeof draft.checked !== 'boolean' || !Array.isArray(draft.current) || draft.current.length !== slots.length || !draft.current.every(value => choices.has(value)) || !draft.current.some(Boolean)) return false;
  slots.forEach((slot, i) => { slot.value = draft.current[i]; });
  checked = draft.checked;
  return true;
}
function restart(){
  slots.forEach(slot => { slot.value = ''; });
  checked = false;notice.hidden = true;draw();store();
}
pairing.addEventListener('submit', event => { event.preventDefault();checked = true;draw();store(); });
pairing.addEventListener('change', () => { checked = false;draw();store(); });
pairing.addEventListener('reset', event => { event.preventDefault();restart(); });
for (const type of ['storage','pageshow']) window.addEventListener(type, () => {
  const latest = identity();if (latest !== owner) { owner = latest;restart(); }
});
if (restore()) notice.hidden = false;else restart();
pairing.hidden = false;
draw();
