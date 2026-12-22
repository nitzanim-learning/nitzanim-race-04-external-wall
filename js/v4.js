'use strict';
window.StationV4 = (() => {
  const current = '04';
  const names = ['כספת הסנכרון', 'צילום קבוצתי', 'מניפסט AI', 'קיר הקולות', 'המעגל החברתי', 'מעבדת פייתון'];
  const slugs = ['sync-vault', 'group-photo', 'local-ai-manifesto', 'external-wall', 'social-circle', 'python-lab'];
  const $ = id => document.getElementById(id);
  const key = number => `nitzanim_v1_station${number}_complete`;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let audio, sound = false, toastTimer;
  const ns = 'http://www.w3.org/2000/svg';

  function drawRoute() {
    const rows = $('route-stations'), status = $('route-status');
    const ids = slugs.map((_, i) => `0${i + 1}`);
    let completed, error = false;
    try { completed = ids.map(id => localStorage.getItem(key(id)) === 'true'); }
    catch { error = true; completed = ids.map(() => false); }
    const count = completed.filter(Boolean).length;
    $('route-count').textContent = error ? '' : `· ${count} מתוך 6`;
    status.dataset.state = error ? 'error' : count ? 'ready' : 'empty';
    status.textContent = error ? 'לא ניתן לקרוא את ההתקדמות במכשיר הזה. אפשר להמשיך בתחנה.' : count ? 'ההתקדמות נשמרת במכשיר הזה.' : 'עוד אין תחנות שהושלמו במכשיר הזה.';
    rows.replaceChildren(...ids.map((id, i) => {
      const li = document.createElement('li');
      const canOpen = id === current || (completed[i] && id < current);
      const node = document.createElement(canOpen ? 'a' : 'span');
      node.className = 'route-node';
      node.dataset.done = String(completed[i]);
      if (id === current) { node.setAttribute('aria-current', 'step'); node.href = '#tasks'; }
      else if (canOpen) node.href = `https://nitzanim-learning.github.io/nitzanim-race-${id}-${slugs[i]}/`;
      const symbol = document.createElementNS(ns, 'svg');
      symbol.setAttribute('aria-hidden', 'true'); symbol.setAttribute('viewBox', '0 0 24 24');
      const shape = document.createElementNS(ns, 'path');
      shape.setAttribute('d', completed[i] ? 'M4 12l5 5L20 6' : id === current ? 'M12 3l9 9-9 9-9-9z' : 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16');
      shape.setAttribute('fill', 'none'); shape.setAttribute('stroke', 'currentColor'); shape.setAttribute('stroke-width', '2');
      shape.setAttribute('stroke-linecap', 'round'); shape.setAttribute('stroke-linejoin', 'round'); symbol.append(shape);
      const number = document.createElement('bdi'), label = document.createElement('span'), state = document.createElement('span');
      number.className = 'route-no'; number.textContent = id;
      label.textContent = names[i]; state.className = 'route-state';
      state.textContent = completed[i] ? 'הושלמה' : id === current ? 'כאן אתן' : error ? 'אין מידע' : 'טרם הושלמה';
      node.append(symbol, number, label, state); li.append(node); return li;
    }));
    $('route-skeleton').hidden = true; rows.hidden = false; $('route-body').setAttribute('aria-busy', 'false');
  }

  function toast(message) {
    const notice = $('station-toast');
    clearTimeout(toastTimer); notice.textContent = message;
    toastTimer = setTimeout(() => { notice.textContent = ''; }, 3300);
  }

  function play(success = false) {
    if (!sound || reduce.matches || audio?.state !== 'running') return;
    const victory = success === 'victory';
    const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : success ? [440, 554, 659] : [440, 588];
    notes.forEach((frequency, i) => {
      const t = audio.currentTime + i * (victory ? .095 : .08), oscillator = audio.createOscillator(), envelope = audio.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(.0001, t); envelope.gain.exponentialRampToValueAtTime(.065, t + .025);
      const length = victory && i === notes.length - 1 ? .24 : .15;
      envelope.gain.exponentialRampToValueAtTime(.0001, t + length - .01);
      oscillator.connect(envelope).connect(audio.destination);
      oscillator.start(t); oscillator.stop(t + length);
    });
  }

  function celebrate() {
    if (reduce.matches || document.hidden || !('IntersectionObserver' in window)) return;
    const canvas = $('celebration');
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      canvas.hidden = false;
      const {width, height} = canvas.getBoundingClientRect();
      const ctx = canvas.getContext('2d');
      if (!ctx || !width || !height) { canvas.hidden = true; return; }
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = width * ratio; canvas.height = height * ratio;
      ctx.scale(ratio, ratio);
      const start = performance.now();
      const colors = ['#174e38', '#ffd1e3', '#ffe194', '#a82d51'];
      function frame(now) {
        const time = (now - start) / 650;
        if (time >= 1 || reduce.matches || document.hidden) { canvas.hidden = true; return; }
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < 18; i++) {
          const angle = i * 2.4;
          ctx.fillStyle = colors[i % colors.length]; ctx.globalAlpha = 1 - time;
          ctx.fillRect(width * .5 + Math.cos(angle) * time * width * .46,
            height * .52 + Math.sin(angle) * time * height * .55, 5 + i % 4, 4);
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    watcher.observe(canvas.parentElement);
    setTimeout(() => watcher.disconnect(), 1800);
  }

  function animateStage(element) {
    if (reduce.matches || !element.isConnected || !element.getClientRects().length) return;
    element.classList.remove('stage-change');
    element.getBoundingClientRect();
    element.classList.add('stage-change');
  }

  function stage(element, change) {
    if (!reduce.matches && typeof document.startViewTransition === 'function') {
      const transition = document.startViewTransition(change);
      // A viewport resize can cancel the animation without canceling the step.
      void transition.ready.catch(async error => {
        if (error.name !== 'InvalidStateError' && error.name !== 'AbortError') throw error;
        await transition.updateCallbackDone;
        animateStage(element);
      });
    } else {
      change();
      animateStage(element);
    }
  }

  function complete() {
    try { localStorage.setItem(key(current), 'true'); }
    catch { return false; }
    drawRoute(); return true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    drawRoute();
    addEventListener('pageshow', event => { if (event.persisted) drawRoute(); });
    addEventListener('storage', event => { if (event.key === null || /^nitzanim_v1_station0[1-6]_complete$/.test(event.key)) drawRoute(); });
    const toggle = $('sound-toggle');
    const updateSound = () => { toggle.textContent = `צלילים: ${sound ? 'מופעלים' : 'כבויים'}`; toggle.setAttribute('aria-pressed', String(sound)); };
    toggle.hidden = !('AudioContext' in window);
    reduce.addEventListener('change', () => { if (reduce.matches) { sound = false; updateSound(); audio?.suspend().catch(() => {}); } });
    toggle.addEventListener('click', async () => {
      if (reduce.matches) { toast('הצלילים כבויים לפי הגדרות הנגישות של המכשיר.'); return; }
      sound = !sound; updateSound();
      try {
        if (sound) { audio ??= new AudioContext(); await audio.resume(); play(); }
        else await audio?.suspend();
      } catch { sound = false; updateSound(); toast('לא ניתן להפעיל צלילים במכשיר הזה.'); }
    });
    const discussion = $('discussion-dialog');
    $('discussion-open').addEventListener('click', () => {
      $('discussion-modal-copy').textContent = $('discussion-question').textContent;
      discussion.showModal(); play();
    });
  });
  return {celebrate, complete, play, stage, toast};
})();
