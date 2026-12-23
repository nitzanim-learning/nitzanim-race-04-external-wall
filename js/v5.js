'use strict';
window.StationV5 = (() => {
  const $ = id => document.getElementById(id);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const store = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const team = () => store('nitzanim_v1_team_name')?.trim() || 'קבוצה';
  const el = (tag, text, cls) => {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (cls) item.className = cls;
    return item;
  };
  const vibrate = () => { if (!motion.matches) try { navigator.vibrate?.(32); } catch {} };
  const roles = [
    ['מפתחת', 'מה אפשר לבנות בזמן, ואיך תבדקו שהפתרון הוגן?'],
    ['משתמשת', 'מי מרוויחה מההחלטה, ומי עלולה להישאר בחוץ?'],
    ['רגולטורית', 'מה צריך להסביר לציבור, ומי תהיה אחראית אם משהו ישתבש?'],
    ['הורה', 'איזה סיכון היית מבקשת לצמצם לפני השימוש?']
  ];
  function drawRoles(count) {
    const result = [];
    while (result.length < count) {
      const round = [0,1,2,3];
      for (let i = round.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [round[i], round[j]] = [round[j], round[i]];
      }
      result.push(...round);
    }
    return result.slice(0, count);
  }
  // These are qualitative judgments for discussion, not points or measured data.
  const impact = {
    pilot: ['low','mid','high'], task: ['high','mid','high'], lottery: ['high','mid','low'],
    continuous: ['low','low','high'], 'one-time': ['high','mid','mid'], manual: ['high','mid','low']
  };
  function meter(host, text, option, dimension) {
    if (!text) { host.replaceChildren(); return; }
    const level = impact[option]?.[dimension] || 'mid';
    if (host.dataset.level === level && host.firstElementChild?.textContent === text) return;
    host.dataset.level = level;
    const bar = el('span','','impact-meter');
    bar.setAttribute('aria-hidden','true');
    bar.append(el('span','','impact-liquid'));
    host.replaceChildren(el('span',text),bar);
  }
  function toss(source, target) {
    if (motion.matches || !source || !target || !document.documentElement.animate) return;
    const start = source.getBoundingClientRect(), goal = target.getBoundingClientRect();
    // Keep both visible endpoints on the phone even when the notes are below the fold.
    const width = document.documentElement.clientWidth, height = document.documentElement.clientHeight;
    const clamp = (n, max) => Math.min(Math.max(n,24),max-24);
    const x = clamp(start.x + start.width / 2,width), y = clamp(start.y + start.height / 2,height);
    const dx = clamp(goal.x + goal.width / 2,width) - x;
    const dy = clamp(goal.y + goal.height / 2,height) - y;
    const note = el('span','','v5-flight');
    note.setAttribute('aria-hidden','true');
    note.style.left = `${x}px`; note.style.top = `${y}px`;
    document.body.append(note);
    const frames = Array.from({length: 15}, (_,i) => {
      const t = i / 14, arc = 68 * 4 * t * (1 - t);
      const bounce = t > .80 ? 13 * Math.sin((t - .80) / .20 * Math.PI) : 0;
      return {transform:`translate(${dx*t}px, ${dy*t-arc-bounce}px) rotate(${(1-t)*-30+Math.sin(t*Math.PI)*35}deg) scale(${.80+.2*t})`,opacity: t < .85 ? 1 : 1 - (t-.85)/.15};
    });
    try {
      const animation = note.animate(frames,{duration:670,easing:'linear'});
      const stop = () => animation.cancel();
      const clear = () => { note.remove(); motion.removeEventListener('change',stop); };
      animation.onfinish = clear; animation.oncancel = clear;
      motion.addEventListener('change',stop,{once:true});
    } catch { note.remove(); }
  }
  function startClock() {
    const chip = $('race-clock'), finish = $('race-local-finish'), status = $('race-local-finish-status');
    const message = '6 מתוך 6 שמורות במכשיר. את הזמן לדירוג בדקו בחיבור לרשת:';
    const update = () => {
      const team = store('nitzanim_v1_team_name');
      const raw = team && team === store('nitzanim_v1_hub_registered_team') && store('nitzanim_v1_start_time');
      const then = raw && (/^\d+$/u.test(raw) ? Number(raw) : Date.parse(raw));
      const started = then > 0 && then <= Date.now();
      const allSaved = started && window.RaceFreeEntry?.localCompletionCount?.() === 6;
      chip.hidden = !started || allSaved;
      if (finish && status && finish.hidden === allSaved) {
        finish.hidden = !allSaved;
        status.textContent = allSaved ? message : '';
      }
      const elapsed = $('race-elapsed');
      if (chip.hidden) { elapsed.textContent = ''; return; }
      const seconds = Math.floor((Date.now() - then) / 1000);
      const pad = n => String(n).padStart(2,'0');
      elapsed.textContent = `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
    };
    update(); setInterval(update,1000);
    for (const event of ['race:registration','race:station-complete','pageshow','storage']) window.addEventListener(event, update);
  }
  function openDemo() {
    const staff = $('staff-wall'), dialog = $('demo-dialog');
    const stages = {
      roles: ['מתכוננות לסיבוב','אחת מקלידה וכולן מציעות תשובות. רק בלחיצה על מוכנות נפתחת השאלה ומתחילות 45 השניות. בין הסיבובים מעבירות את הטלפון.'],
      wall: ['תשובה באוויר','ככל שהתשובה פחות צפויה במשחק, הכדור עף רחוק יותר. אחרי הנחיתה משווים את שתי התשובות, המרחקים והנקודות. ניקוד המשחק לא משפיע על המרוץ.'],
      pass: ['המשך המרוץ','בסיום מופיעים קוד המעבר, האות לאיסוף והקישור למפת המרוץ. ההדגמה לא מסמנת השלמה.']
    };
    const buttons = Array.from(dialog.querySelectorAll('[data-demo]'));
    const choose = key => {
      const [title, copy] = stages[key];
      $('demo-step').textContent = title; $('demo-copy').textContent = copy;
      buttons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.demo === key)));
    };
    buttons.forEach(button => button.addEventListener('click',() => choose(button.dataset.demo)));
    $('staff-demo').addEventListener('click', () => { staff.close(); choose('roles'); dialog.showModal(); });
    dialog.addEventListener('close', () => { staff.showModal(); $('staff-demo').focus(); });
  }
  function trivia() {
    const bank = [
      ['מה עוזר לזהות הטיה בכלי קבלה?', ['לבדוק איך התוצאות שונות בין קבוצות','לבדוק רק כמה שניות הכלי עובד'],0],
      ['איזו בחירה מצמצמת מעקב מיותר?', ['לשמור מיקום לאורך כל היום','לבקש מיקום רק כשצריך אותו'],1],
      ['מה מאפשר ערעור על המלצה אוטומטית?', ['לבדוק שוב החלטה שעלולה להיות שגויה','להבטיח שהכלי לעולם לא יטעה'],0]
    ];
    const link = $('next-link'), modal = $('trivia-dialog'), timer = $('trivia-clock'), button = $('trivia-next');
    const start = $('trivia-start');
    if (!start || typeof modal.showModal !== 'function') return;
    start.hidden = false;
    let ticker = 0, leaving = false;
    function navigate() {
      if (leaving) return;
      leaving = true; window.clearInterval(ticker);
      if (modal.open) modal.close();
      const href = link.href;
      if (motion.matches) { window.location.assign(href); return; }
      try { $('station-tunnel').hidden = false; }
      finally { setTimeout(() => window.location.assign(href),330); }
    }
    button.addEventListener('click',navigate);
    modal.addEventListener('close', () => {
      window.clearInterval(ticker);
      if (!leaving) start.focus();
    });
    start.addEventListener('click', () => {
      const [question, answers, correct] = bank[Math.floor(Math.random()*bank.length)];
      $('trivia-question').textContent = question; $('trivia-feedback').textContent = '';
      button.textContent = 'דלגו ועברו'; timer.textContent = '10';
      const choices = answers.map((answer,i) => {
        const option = el('button',answer,'btn ghost'); option.type = 'button';
        option.addEventListener('click', () => {
          $('trivia-feedback').textContent = i === correct ? 'נכון מאוד!' : `התשובה היא: ${answers[correct]}.`;
          button.textContent = 'חזרו למפת המרוץ'; button.focus();
          for (const choice of choices) choice.disabled = true;
        });
        return option;
      });
      $('trivia-answers').replaceChildren(...choices);
      modal.showModal();
      const deadline = Date.now() + 10000;
      ticker = setInterval(() => {
        const remain = Math.max(0,Math.ceil((deadline-Date.now())/1000));
        timer.textContent = String(remain);
        if (!remain) navigate();
      },200);
    });
  }
  function audienceLab() {
    const activity = $('audience-lab');
    if (!activity) return;
    activity.hidden = false;
    const result = $('audience-result'), answers = [...activity.querySelectorAll('[data-audience-choice]')];
    const reset = () => {
      for (const answer of answers) answer.setAttribute('aria-pressed', 'false');
      result.textContent = '';
    };
    activity.addEventListener('toggle', () => { if (!activity.open) reset(); });
    for (const answer of answers) answer.addEventListener('click', () => {
      for (const other of answers) other.setAttribute('aria-pressed', String(other === answer));
      result.textContent = answer.dataset.audienceChoice === 'b'
        ? 'נכון. בקבוצה ב׳ רק 2 מתוך 8 בחרו בתופים. התשובה לא השתנתה, אבל בקהל הזה היא פחות צפויה. הסבירו זו לזו מה השתנה.'
        : 'בקבוצה א׳ תופים הם דווקא בחירה נפוצה: 6 מתוך 8 בחרו בהם. באיזו קבוצה פחות משתתפות נתנו את התשובה הזאת? נסו שוב.';
    });
  }
  function listenWorkshop() {
    const panel = $('listen-workshop');
    if (!panel) return;
    $('listen-fallback').hidden = true;
    panel.hidden = false;
    const people = $('listen-people'), questions = $('listen-questions'), status = $('listen-feedback');
    const next = $('listen-next'), handoff = $('listen-handoff'), startStatus = $('listen-start-status');
    const replies = {
      time: 'כך תבדקו אם מועד אחר יאפשר לה להשתתף.',
      device: 'כך תבדקו אם יש לה מקום וציוד לתרגל גם בלי מחשב בבית.',
      start: 'כך תבדקו איזו הדרכה תעזור לה להתחיל בלי ניסיון קודם.'
    };
    const chosen = set => set.querySelector('input:checked');
    const reset = () => {
      for (const input of panel.querySelectorAll('input')) input.checked = false;
      people.disabled = false; handoff.hidden = false; next.hidden = true; status.textContent = ''; startStatus.textContent = '';
    };
    const closeWorkshop = panel.closest('details').querySelector('[data-practice-skip]');
    closeWorkshop.addEventListener('click', reset);
    people.addEventListener('change', () => { startStatus.textContent = ''; });
    questions.addEventListener('change', () => { status.textContent = ''; });
    handoff.addEventListener('click', () => {
      const person = chosen(people);
      if (!person) { startStatus.textContent = 'בחרי קודם את מי תרצי לשמוע.'; return; }
      $('listen-person').textContent = person.labels[0].textContent.trim();
      startStatus.textContent = ''; status.textContent = ''; people.disabled = true; handoff.hidden = true; next.hidden = false;
      $('listen-heading').focus();
    });
    $('listen-check').addEventListener('click', () => {
      const question = chosen(questions);
      if (!question) { status.textContent = 'בחרי קודם שאלה.'; return; }
      const person = chosen(people);
      status.textContent = person.value === question.value ? replies[person.value]
        : 'זו שאלה שיכולה לעזור למישהי אחרת. נסי שאלה שמתייחסת לקושי שהמציגה תיארה.';
    });
    $('listen-reset').addEventListener('click', () => { reset(); people.querySelector('input').focus(); });
  }
  document.addEventListener('DOMContentLoaded', () => {
    const nickname = store('nitzanim_v1_team_name')?.trim();
    if (nickname) $('nitzi-greeting').textContent = `ניצי: היי, ${nickname}! ברוכות הבאות לקיר הקולות.`;
    startClock(); openDemo(); trivia(); listenWorkshop(); audienceLab();
    const paperPrint = $('paper-print');
    if (paperPrint) { paperPrint.hidden = false; paperPrint.addEventListener('click', () => window.print()); }
    try {
      if (sessionStorage.getItem('nitzanim_station04_splash_seen')) return;
      sessionStorage.setItem('nitzanim_station04_splash_seen','true');
    } catch { return; }
    if (motion.matches) return;
    const splash = $('station-splash'), close = () => { splash.hidden = true; };
    splash.addEventListener('click',close,{once:true});
    splash.hidden = false; setTimeout(close,1050);
  });
  return {team,roles,drawRoles,meter,toss,vibrate};
})();
