'use strict';
/* Event convenience only: source is public. Never reuse this PIN. */
window.NitzanimGatekeeper = (() => {
  const fallback = {title:'קיר הקולות של ניצנים',provider:'local',apiUrl:'',publishableKey:'',adminUrl:'',
    completionKeyword:'מעזות ביחד',nextStationUrl:'https://nitzanim-learning.github.io/nitzanim-race-05-social-circle/',nextCode:'NIZ-4W7'};
  const key = 'nitzanim_v1_station04';
  const $ = id => document.getElementById(id);
  const normalize = text => String(text).normalize('NFKD').replace(/\p{M}/gu,'').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/gu,'').toLowerCase().replace(/[\s\p{Dash_Punctuation}\u2212]+/gu,'');
  function read() { try { const result = JSON.parse(localStorage.getItem(key)); if (result && Array.isArray(result.checks) && result.checks.length===3) return {checks:result.checks.map(x=>x===true),unlocked:result.unlocked===true,staff:result.staff===true}; } catch {} return {checks:[false,false,false],unlocked:false,staff:false}; }
  function save(state) { try { localStorage.setItem(key,JSON.stringify(state)); } catch {} }
  let hold = 0, point = null;
  function init(openStaff) {
    const logo = $('station-mark'), modal = $('staff-dialog'), pin = $('staff-pin');
    const stop = () => { clearTimeout(hold); hold=0; point=null; logo.classList.remove('holding'); };
    const open = () => { stop(); if (modal.open) return; $('staff-message').textContent=''; pin.value=''; modal.showModal(); };
    logo.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button!==0) return; stop(); point=[e.clientX,e.clientY]; logo.classList.add('holding'); hold=setTimeout(open,1500); });
    logo.addEventListener('pointermove', e => { if (point && Math.hypot(e.clientX-point[0],e.clientY-point[1])>14) stop(); });
    for (const type of ['pointerup','pointercancel','pointerleave','blur','keyup']) logo.addEventListener(type,stop);
    logo.addEventListener('contextmenu', e => e.preventDefault());
    logo.setAttribute('aria-haspopup','dialog');
    logo.addEventListener('keydown', e => { if (e.key!=='Enter' && e.key!==' ') return; e.preventDefault(); if (!e.repeat) { open(); pin.focus(); } });
    $('staff-cancel').addEventListener('click',()=>modal.close());
    $('staff-form').addEventListener('submit',async e=>{
      e.preventDefault();
      let valid=false;
      try { valid=await window.RaceAssist?.verifyLocalPin(pin.value); } catch { /* Keep the tools closed. */ }
      if(!modal.open)return;
      if(!valid){$('staff-message').textContent='הקוד לא מתאים. נסו שוב.';pin.select();return;}
      pin.value='';modal.close();openStaff();
    });
  }
  return {fallback,normalize,read,save,init};
})();
