/* HUMANARIUM: anonymous play stats, sent to PostHog so we can see where players get stuck.
   No names, no cookies, no saved ID: every visit gets a new random number that is forgotten when the page closes.
   Only loaded by playtest.html, never by the actual game (index.html). It only ever reads the game, and it can never break it. */
'use strict';
const Stats = {
  key: 'phc_nvn8HP2VUB6rkjXXVYngVKVrDcf5bTaeHUFLGDSwvJ5j', // the public, send-only project key: it cannot read anything
  url: 'https://us.i.posthog.com/batch/', hosts: ['witherbloom-studios.github.io'],
  q: [], was: null, secs: 0, told: 0, errs: 0,
  ok() { return SET.stats !== false && this.hosts.includes(location.hostname) && !navigator.webdriver && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl; },
  uuid7() { const b = crypto.getRandomValues(new Uint8Array(16)); let t = Date.now(); for (let i = 5; i >= 0; i--) { b[i] = t % 256; t = Math.floor(t / 256); } b[6] = b[6] & 15 | 112; b[8] = b[8] & 63 | 128; const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); },
  send(event, more) {
    if (!this.ok()) { this.q = []; return; } if (!this.id) this.id = this.uuid7();
    let from = ''; try { from = document.referrer ? new URL(document.referrer).hostname : '$direct'; } catch (e) { }
    this.q.push({ event, distinct_id: this.id, timestamp: new Date().toISOString(), properties: { $process_person_profile: false, $geoip_disable: true, $session_id: this.id, $host: location.hostname, $pathname: location.pathname, $current_url: location.origin + location.pathname, $referring_domain: from, game: 'humanarium', build: 'playtest', device: matchMedia('(pointer:coarse)').matches ? 'touch' : 'computer', ...more } });
    if (this.q.length >= 20) this.flush();
  },
  flush(last) {
    if (!this.q.length) return; const batch = this.q; this.q = []; if (!this.ok()) return; const body = JSON.stringify({ api_key: this.key, batch });
    if (last && navigator.sendBeacon && navigator.sendBeacon(this.url, new Blob([body], { type: 'text/plain' }))) return;
    fetch(this.url, { method: 'POST', body, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }).catch(() => { });
  },
  /* where they are in the game: counts only, never the names they typed */
  now() { return { day: S.day || 1, needs_solved: (S.solved || []).length, habits_spotted: (S.quirks || []).length, rooms: S.rooms || 1, home_level: S.tier || 0, humans: 1 + (S.friend ? 1 : 0) + (S.mates || []).length, on_wall: !!S.wall, ended: !!S.ended }; },
  look() { // compare with two seconds ago
    const peek = typeof Peek !== 'undefined' && Peek.on; if (peek && !this.pk) this.send('used_their_eyes'); this.pk = peek; if (peek) { if (!document.hidden) this.secs += 2; return; }
    if (G0.mode === 'title') { this.was = null; return; } if (G0.mode !== 'play' || !S || !S.name) return; if (!document.hidden) this.secs += 2;
    const n = this.now(), w = this.was; this.was = n;
    if (!w) return this.send(n.day === 1 && !n.needs_solved && S.t < .15 ? 'new_game_started' : 'game_continued', n);
    if (n.needs_solved > w.needs_solved) this.send('need_solved', { ...n, need: String(S.solved[S.solved.length - 1]) });
    if (n.day > w.day) this.send('day_finished', { ...n, finished_day: n.day - 1 });
    if (n.rooms > w.rooms) this.send('room_added', n);
    if (n.home_level > w.home_level) this.send('home_upgraded', n);
    if (n.humans > w.humans) this.send('human_adopted', n);
    if (n.ended && !w.ended) this.send('ending_reached', n);
    if (n.on_wall && !w.on_wall) this.send('wall_reached', n);
  },
  oops(msg, src, line) { if (this.errs++ >= 5) return; this.send('game_error', { message: String(msg || 'unknown').slice(0, 200), file: String(src || '').split('?')[0].split('/').pop(), line: line || 0, ...(this.was || {}) }); },
  /* one extra switch at the bottom of Settings, only in the playtest */
  toggle() {
    const open = Set1.open; Set1.open = function () {
      open.call(Set1); const e = el('button', 'tog'), draw = () => { const on = SET.stats !== false; e.className = 'tog' + (on ? ' on' : ''); e.setAttribute('aria-checked', on); };
      e.innerHTML = '<span><b>Share play stats</b><small>Helps us fix the hard parts. No names and no cookies.</small></span><i></i>'; e.setAttribute('role', 'switch'); draw();
      e.onclick = () => { SET.stats = SET.stats === false; Set1.save(); Snd.tap(); draw(); }; $('#sheetbody').before(e); e.id = 'st-tog'; e.style.cssText = 'width:auto;flex:none;margin:0 18px 8px'; const old = document.querySelectorAll('#st-tog'); old.forEach(o => o !== e && o.remove());
      new MutationObserver((m, ob) => { if ($('#sheet h2').textContent !== 'Settings' || !$('#sheet').classList.contains('on')) { e.remove(); ob.disconnect(); } }).observe($('#sheet'), { attributes: true, subtree: true, childList: true, characterData: true });
    };
  },
  init() {
    this.toggle();
    const safe = f => (...a) => { try { f(...a); } catch (e) { } };
    addEventListener('error', safe(e => { if (e.message) this.oops(e.message, e.filename, e.lineno); }));
    addEventListener('unhandledrejection', safe(e => this.oops(e.reason && e.reason.message || e.reason)));
    document.addEventListener('visibilitychange', safe(() => { if (!document.hidden) return; if (this.secs > this.told) { this.told = this.secs; this.send('left_game', { seconds_played: this.secs, ...(this.was || {}) }); } this.flush(1); }));
    document.getElementById('t-go').addEventListener('click', safe(() => this.send('play_pressed', { has_save: !!(Title.sv) })), true);
    safe(() => this.send('$pageview', { $title: document.title }))();
    setInterval(safe(() => this.look()), 2000); setInterval(safe(() => this.flush()), 10000);
  }
};
try { Stats.init(); } catch (e) { }
