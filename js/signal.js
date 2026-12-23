const form = document.querySelector('#signal-form');
const result = document.querySelector('#signal-result');
const count = document.querySelector('#signal-count');
const candidateIds = ['a', 'b', 'c', 'd'];
const remaining = () => {
  const excluded = new Set(Array.from(form.querySelectorAll('input:checked'), checkbox => checkbox.value));
  return candidateIds.filter(id => !excluded.has(id));
};
const countText = total => total === 0 ? 'לא נשארו הקלטות. אפשר לבטל סימון.' : total === 1 ? 'נשארה הקלטה אחת.' : `נותרו ${total} הקלטות.`;
const feedback = new Map([
  ['a','כמעט: ב"במה" שומעים רק דוברת אחת. אפשר לבטל פסילה ולבדוק שוב.'],
  ['b','כמעט: "חלון" מתחילה לפני הצלצול. אפשר לבטל פסילה ולבדוק שוב.'],
  ['c','כמעט: ב"מסדרון" הסוף חסר. אפשר לבטל פסילה ולבדוק שוב.'],
  ['d','מצאתן! ב"רחבה" שתי דוברות, אחרי הצלצול, וההקלטה נשמרה עד הסוף.'],
]);
form.addEventListener('submit', event => {
  event.preventDefault();
  const list = remaining();
  result.textContent = list.length === 1 ? feedback.get(list[0]) : list.length === 0 ? 'אפשר לבטל סימון של אחת ההקלטות.' : 'עוד לא נשארה הקלטה אחת. בדקו איזה רמז עדיין לא השתמשתן בו.';
});
form.addEventListener('change', () => { result.textContent = ''; count.textContent = countText(remaining().length); });
form.addEventListener('reset', () => { result.textContent = ''; count.textContent = countText(candidateIds.length); });
form.hidden = false;
