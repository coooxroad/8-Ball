/* ================= music: the lobby's tune, and a song when a match ends =================
   Three tracks bundled with the app (music/*.mp3, see web/music): the lobby's, on a loop while on the home screens; the
   winner's when a match ends with the player winning - and always between friends, whoever won; the
   loser's when the computer wins. Faded in and out, kept quiet under the game's own sounds, and only played with 음악 on
   in the settings.
   They play through the game's own sound (SND.music, audio.js), not as audio elements: a phone's browser hands an audio
   element the phone's sound for itself, so a music app (Spotify) stops the moment the lobby's tune starts and stays
   stopped. The game's sound mixes with it instead, and it goes quiet with the game's sound when the page is left.
   A track is decoded at a lower rate (24 kHz) to keep it small in memory, and only the one being heard is kept. Where
   the files cannot be read that way (the Android app opens the page as a file), the old audio elements play them. */
const MUSIC = (() => {
  const TRACKS = { lobby: { src: 'music/lobby.mp3', loop: true, vol: 0.42 }, win: { src: 'music/win.mp3', vol: 0.62 }, lose: { src: 'music/lose.mp3', vol: 0.55 } };
  const RATE = 24000;
  let cur = null;                                                    // the track that should be heard now (null: none)
  let want = null;                                                   // a track waiting for the first tap (a browser wants one before any sound)
  const on = () => prefs.music !== false;

  /* ---- through the game's sound ---- */
  const bufs = {};                                                   // track -> Promise of its decoded sound
  const voices = {};                                                 // track -> { src, g, t0, from } while it plays
  const at = {};                                                     // where the lobby's tune was left (s), to carry on from there
  let elements = location.protocol === 'file:';                     // the files cannot be fetched: the audio elements instead
  function decode(k) {
    if (bufs[k]) return bufs[k];
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    return (bufs[k] = fetch(TRACKS[k].src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(a => new Promise((ok, no) => { const p = new Off(2, 1, RATE).decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); }))
      .catch(e => { delete bufs[k]; throw e; }));
  }
  function release(k) { const v = voices[k]; if (!v) return; delete voices[k]; try { v.src.stop(); } catch (e) {} v.src.disconnect(); v.g.disconnect(); }
  function fadeOut(k, ms) {
    const v = voices[k], m = SND.music; if (!v || !m) return;
    if (TRACKS[k].loop) at[k] = ((m.ac.currentTime - v.t0) + v.from) % v.src.buffer.duration;
    const t = m.ac.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + ms / 1000);
    v.out = setTimeout(() => { if (voices[k] === v) { release(k); if (cur !== k) delete bufs[k]; } }, ms + 60);
  }
  function startAudio(k, fromTop) {
    const m = SND.music; if (!m) { want = k; return; }
    const v = voices[k];
    if (v) {                                                         // still fading out: bring it back up instead
      clearTimeout(v.out); const t = m.ac.currentTime;
      v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(TRACKS[k].vol, t + 0.9);
      if (!fromTop) return; release(k);
    }
    decode(k).then(b => {
      if (cur !== k || !on()) { if (cur !== k && !voices[k]) delete bufs[k]; return; }
      if (voices[k]) return;
      const src = m.ac.createBufferSource(), g = m.ac.createGain(), t = m.ac.currentTime, from = fromTop ? 0 : (at[k] || 0) % b.duration;
      src.buffer = b; src.loop = !!TRACKS[k].loop; src.connect(g); g.connect(m.out);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(TRACKS[k].vol, t + 0.9);
      src.start(t, from); voices[k] = { src, g, t0: t, from };
      src.onended = () => { if (voices[k] && voices[k].src === src) { delete voices[k]; if (cur !== k) delete bufs[k]; } };
    }, () => { if (cur === k && !elements) { elements = true; startEl(k, fromTop); } });
  }

  /* ---- the audio elements (where the files cannot be fetched) ---- */
  const els = {}, fades = new Map();
  const get = k => els[k] || (els[k] = Object.assign(new Audio(TRACKS[k].src), { loop: !!TRACKS[k].loop, preload: 'auto', volume: 0 }));
  // ease an element's volume to `to` over ms, then call done
  function fade(a, to, ms, done) {
    clearInterval(fades.get(a)); const from = a.volume, t0 = performance.now();
    const id = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(id); fades.delete(a); if (done) done(); } }, 40);
    fades.set(a, id);
  }
  function startEl(k, fromTop) {
    const a = get(k); if (fromTop) { try { a.currentTime = 0; } catch (e) {} }
    const p = a.play(); if (p && p.catch) p.catch(() => { want = k; });   // (a browser that wants a tap first: try again on the next one)
    fade(a, TRACKS[k].vol, 900);
  }
  const pauseEls = () => { for (const a of Object.values(els)) { clearInterval(fades.get(a)); fades.delete(a); a.pause(); } };

  function start(k, fromTop) { if (document.hidden) return; if (elements) startEl(k, fromTop); else startAudio(k, fromTop); }
  function quiet(k, ms) {
    fadeOut(k, ms);
    const a = els[k]; if (a && !a.paused) fade(a, 0, ms, () => a.pause());
  }
  // play track k (the others fade out); a song for the end of a match starts from the top, the lobby's carries on
  function play(k) {
    if (cur === k) return; cur = k;
    for (const n of Object.keys(TRACKS)) if (n !== k) quiet(n, 700);
    if (k && on()) start(k, k !== 'lobby');
  }
  function stop() { play(null); }
  // what each screen sounds like: the home screens have the lobby's tune; the game and the highlight reel
  // have none; the result keeps whatever the end of the match started
  function screen(s) { if (s === 'home') play('lobby'); else if (s !== 'result') stop(); }
  // the switch in the settings
  function setOn(v) { if (!v) { for (const n of Object.keys(TRACKS)) quiet(n, 400); } else if (cur) { const k = cur; cur = null; play(k); } }
  // Out of sight is out of hearing: the game's sound sleeps by itself while the page is hidden (audio.js) and picks up
  // where it was; the audio elements are paused here, and started again when the page is seen.
  function sleep() { pauseEls(); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sleep();
    else if (elements && cur && on()) startEl(cur, false);
  });
  window.addEventListener('pagehide', sleep);
  document.addEventListener('freeze', sleep);
  window.addEventListener('pointerdown', () => {
    if (!want || want !== cur || !on()) return;
    SND.init(); want = null; start(cur, false);
  }, true);
  // the Android app calls this when it goes to the background (MainActivity.onPause), before the page knows it is hidden
  window.cueSleep = () => { SND.sleep(); sleep(); };
  // ... and this when it is back in front (MainActivity.onResume); the page being seen again does the same
  window.cueWake = () => { if (document.hidden) return; if (SND.music) SND.init(); if (elements && cur && on()) startEl(cur, false); };
  return { play, stop, screen, setOn, get current() { return cur; } };
})();
