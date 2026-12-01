/* Musik latar dari YouTube untuk halaman publik.
   Data: Firestore pengurus/musik  { aktif, acak, volume, items:[{id, judul}] }  (diatur admin di admin-musik.html)

   Catatan browser: Chrome/Safari/Firefox MELARANG suara otomatis sebelum pengunjung berinteraksi.
   Cara kerja di sini: coba putar dengan suara; kalau diblokir, musik jalan dalam keadaan bisu dan
   suaranya menyala pada sentuhan/klik/tombol pertama. Pilihan "jeda" dari pengunjung diingat 7 hari.
   Posisi lagu disimpan per tab, jadi berpindah halaman melanjutkan lagu yang sama. */
(function () {
  if (window.MUSIK) return;
  var FRAMED = false; try { FRAMED = window.self !== window.top; } catch (e) { FRAMED = true; }
  if (FRAMED) return;                      // di dalam bingkai: pemutar milik halaman induk (lihat "Mode tanpa putus" di bawah)
  var SKRIP = (document.currentScript && document.currentScript.src) || '';
  var BASE = SKRIP ? SKRIP.replace(/js\/musik\.js.*$/, '') : (location.origin + location.pathname.replace(/[^\/]*$/, ''));
  var SS = 'mz_state_v1', LS = 'mz_pref_v1', HARI7 = 7 * 24 * 3600 * 1000;
  var gestureFn = null, cfg = null, list = [], idx = 0, player = null, ready = false, wantPlay = true, gestureArmed = false, startedMuted = false;
  var el = {}, tick = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sget(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function userOff() { try { var p = JSON.parse(localStorage.getItem(LS) || 'null'); return !!(p && p.off && Date.now() - p.t < HARI7); } catch (e) { return false; } }
  function setUserOff(v) { try { if (v) localStorage.setItem(LS, JSON.stringify({ off: 1, t: Date.now() })); else localStorage.removeItem(LS); } catch (e) {} }

  function gabung(d) {
    d = d || {};
    var items = Array.isArray(d.items) ? d.items.filter(function (x) { return x && /^[\w-]{11}$/.test(x.id || ''); }).slice(0, 10) : [];
    var v = Number(d.volume); if (!(v >= 0 && v <= 100)) v = 50;
    return { aktif: d.aktif === true && items.length > 0, acak: d.acak === true, volume: v, items: items };
  }

  /* ---------- urutan lagu (acak dibuat sekali per tab) ---------- */
  function buatUrutan(n, acak) {
    var s = sget(SS), key = n + (acak ? 'r' : 's');
    if (s && s.key === key && Array.isArray(s.order) && s.order.length === n) return s.order;
    var o = [], i, j, t;
    for (i = 0; i < n; i++) o.push(i);
    if (acak) for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = o[i]; o[i] = o[j]; o[j] = t; }
    return o;
  }
  var order = [], pos = 0;
  function simpanPosisi() {
    if (!player || !ready) return;
    var t = 0; try { t = player.getCurrentTime() || 0; } catch (e) {}
    sset(SS, { key: list.length + (cfg.acak ? 'r' : 's'), order: order, pos: pos, t: Math.floor(t), vol: curVol() });
  }
  function curVol() { try { return player.getVolume(); } catch (e) { return cfg.volume; } }

  /* ---------- tampilan ---------- */
  function bangunUI() {
    var w = document.createElement('div');
    w.className = 'mz'; w.id = 'mzWidget';
    w.innerHTML =
      '<div class="mz-panel" id="mzPanel" hidden>' +
        '<div class="mz-now"><span class="mz-eq" aria-hidden="true"><i></i><i></i><i></i></span><div><small>Sedang diputar</small><b id="mzTitle">Musik</b></div></div>' +
        '<div class="mz-ctl">' +
          '<button type="button" id="mzPrev" aria-label="Lagu sebelumnya"><i class="fas fa-backward-step"></i></button>' +
          '<button type="button" id="mzPlay" class="mz-main" aria-label="Putar atau jeda"><i class="fas fa-play"></i></button>' +
          '<button type="button" id="mzNext" aria-label="Lagu berikutnya"><i class="fas fa-forward-step"></i></button>' +
          '<button type="button" id="mzMute" aria-label="Bisukan atau bunyikan"><i class="fas fa-volume-high"></i></button>' +
        '</div>' +
        '<label class="mz-vol"><i class="fas fa-volume-low" aria-hidden="true"></i><input type="range" id="mzVol" min="0" max="100" step="1" aria-label="Volume"></label>' +
        '<div class="mz-tip" id="mzTip" hidden>Ketuk di mana saja untuk menyalakan suara</div>' +
      '</div>' +
      '<div class="mz-yt" aria-hidden="true"><div id="mzYT"></div></div>' +
      '<div class="mz-bubble" id="mzBubble" role="status" hidden>🎵 Ketuk di mana saja untuk menyalakan musik</div>' +
      '<button type="button" class="mz-fab" id="mzFab" aria-label="Pemutar musik" aria-expanded="false"><i class="fas fa-music"></i><span class="mz-dot" id="mzDot" hidden></span></button>';
    document.body.appendChild(w);
    ['Panel', 'Title', 'Prev', 'Play', 'Next', 'Mute', 'Vol', 'Tip', 'Fab', 'Dot', 'Bubble', 'Widget'].forEach(function (k) { el[k] = document.getElementById('mz' + k); });
    el.Fab.addEventListener('click', function () {
      var open = el.Panel.hidden; el.Panel.hidden = !open; el.Fab.setAttribute('aria-expanded', String(open));
    });
    el.Play.addEventListener('click', function () { togglePlay(); });
    el.Next.addEventListener('click', function () { lagu(pos + 1, true); });
    el.Prev.addEventListener('click', function () { lagu(pos - 1, true); });
    el.Mute.addEventListener('click', function () { if (!player) return; if (player.isMuted()) { player.unMute(); startedMuted = false; petunjuk(false); } else player.mute(); ui(); });
    el.Vol.addEventListener('input', function () { if (!player) return; player.setVolume(+el.Vol.value); if (player.isMuted() && +el.Vol.value > 0) { player.unMute(); startedMuted = false; petunjuk(false); } ui(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !el.Panel.hidden) { el.Panel.hidden = true; el.Fab.setAttribute('aria-expanded', 'false'); } });
  }
  function petunjuk(v) { if (el.Tip) el.Tip.hidden = !v; if (el.Bubble) el.Bubble.hidden = !v; }
  function ui() {
    if (!player || !ready) return;
    var st = -1, muted = false; try { st = player.getPlayerState(); muted = player.isMuted(); } catch (e) {}
    var main = st === 1 || st === 3;
    el.Widget.classList.toggle('playing', main && !muted);
    el.Widget.classList.toggle('muted', muted);
    el.Play.innerHTML = '<i class="fas ' + (main ? 'fa-pause' : 'fa-play') + '"></i>';
    el.Mute.innerHTML = '<i class="fas ' + (muted ? 'fa-volume-xmark' : 'fa-volume-high') + '"></i>';
    el.Dot.hidden = !(main && muted);
    try { el.Vol.value = player.getVolume(); var d = player.getVideoData(); if (d && d.title) el.Title.textContent = d.title; } catch (e) {}
  }

  /* ---------- pemutaran ---------- */
  function lagu(p, manual) {
    if (!player || !ready) return;
    pos = ((p % order.length) + order.length) % order.length;
    var item = list[order[pos]];
    if (manual) { wantPlay = true; setUserOff(false); }
    player.loadVideoById({ videoId: item.id, startSeconds: 0 });
    simpanPosisi(); ui();
  }
  function togglePlay() {
    if (!player || !ready) return;
    var st = player.getPlayerState();
    if (st === 1 || st === 3) { player.pauseVideo(); wantPlay = false; setUserOff(true); }
    else { wantPlay = true; setUserOff(false); if (player.isMuted() && startedMuted) { player.unMute(); startedMuted = false; petunjuk(false); } player.playVideo(); }
    ui();
  }
  function pasangGestur() {
    if (gestureArmed) return; gestureArmed = true;
    var evs = ['pointerup', 'touchend', 'keydown', 'click'];
    function go() {
      evs.forEach(function (n) { document.removeEventListener(n, go, true); }); gestureArmed = false; gestureFn = null;
      if (!player || !ready || userOff()) return;
      try { player.unMute(); player.setVolume(cfg.volume); startedMuted = false; player.playVideo(); } catch (e) {}
      petunjuk(false); setTimeout(ui, 300);
    }
    gestureFn = go;
    evs.forEach(function (n) { document.addEventListener(n, go, true); });
  }
  function mulaiOtomatis() {
    var s = sget(SS), t = (s && s.pos === pos && s.t) ? s.t : 0;
    var item = list[order[pos]];
    player.setVolume(s && typeof s.vol === 'number' ? s.vol : cfg.volume);
    if (userOff()) { wantPlay = false; player.cueVideoById({ videoId: item.id, startSeconds: t }); ui(); return; }
    player.unMute();
    player.loadVideoById({ videoId: item.id, startSeconds: t });
    // Diblokir browser = tidak pernah mulai. Buffering (halaman berat / sinyal lambat) BUKAN blokir, jadi ditunggu lebih sabar.
    var coba = 0;
    setTimeout(function cek() {
      var st = -1; try { st = player.getPlayerState(); } catch (e) {}
      if (!wantPlay || startedMuted || st === 1) return;
      if (st === 3 && coba < 10) { coba++; return setTimeout(cek, 1000); }
      if ((st === -1 || st === 5) && coba < 4) { coba++; return setTimeout(cek, 1000); }
      cobaBisu();
    }, 1500);
  }
  function cobaBisu() {
    try { player.mute(); player.playVideo(); } catch (e) {}
    startedMuted = true; petunjuk(true); pasangGestur(); setTimeout(ui, 400);
  }

  function onState(e) {
    var st = e.data;
    if (st === 0) lagu(pos + 1, false);                       // selesai -> lagu berikutnya
    if (st === 1 && startedMuted) { petunjuk(true); pasangGestur(); }
    if (st === 1 || st === 2 || st === 3) ui();
    if (st === 1) { try { if (!player.isMuted()) { startedMuted = false; petunjuk(false); } } catch (x) {} }
  }
  var gagal = 0;
  function onError() {                                         // video tidak bisa disematkan / dihapus -> lewati
    gagal++; if (gagal >= list.length) { if (el.Widget) el.Widget.remove(); console.warn('Musik: semua video gagal diputar.'); return; }
    lagu(pos + 1, false);
  }


  /* ================= Mode tanpa putus =================
     Situs ini berisi halaman-halaman terpisah, sehingga berpindah halaman biasanya memuat ulang dokumen dan menghentikan musik.
     Agar musik tidak terputus, pemutar tetap hidup di halaman pertama yang dibuka, dan halaman tujuan (yang juga halaman biasa,
     tetap bisa dibuka langsung & dibaca Google) ditampilkan di dalam bingkai penuh layar di atasnya. Alamat di browser, judul tab,
<<<<<<< HEAD
     tombol kembali/maju, dan tautan yang dibagikan tetap mengikuti halaman yang sedang dibuka. Halaman admin/login dan situs lain
     dibuka seperti biasa (musik berhenti saat keluar dari bagian publik). */
  var PUB = /^(?:|index\.html|kepengurusan\.html|dokumentasi-publik\.html|detail-artikel-publik\.html|partitur\.html|lagu\.html|artikel\/[^\/]+\.html|lagu\/[^\/]+\.html)$/;
=======
     tombol kembali/maju, dan tautan yang dibagikan tetap mengikuti halaman yang sedang dibuka. Berlaku untuk SEMUA halaman situs, termasuk admin dan login.
     Musik baru berhenti bila pengunjung membuka tab baru, memuat ulang, atau pindah ke situs lain. */
  var PUB = /^(?:|[\w\-.\/]+\.html)$/;            // semua halaman HTML di situs ini (publik, admin, login); berkas lain & situs luar dibuka biasa
>>>>>>> 122e011 (Update website RNHKBP Pelikan)
  var frame = null, judulAsli = '';
  function publik(u) {
    if (u.origin !== location.origin || u.href.indexOf(BASE) !== 0) return false;
    return PUB.test(u.href.slice(BASE.length).split('#')[0].split('?')[0]);
  }
  function lokasiBingkai() { try { return frame.contentWindow.location; } catch (e) { return location; } }
  function pasangKlik(doc, dalam) {
    doc.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
      var tg = a.getAttribute('target'); if ((tg && tg !== '_self') || a.hasAttribute('download')) return;
      if (/^\s*(javascript:|mailto:|tel:|sms:|whatsapp:)/i.test(a.getAttribute('href'))) return;
      var u; try { u = new URL(a.href); } catch (x) { return; }
      var cur = dalam ? lokasiBingkai() : location;
      if (u.origin === location.origin && u.pathname === cur.pathname && u.search === cur.search && u.hash) return;   // lompat ke bagian di halaman yang sama
      if (publik(u)) { e.preventDefault(); buka(u.href); }
<<<<<<< HEAD
      else if (dalam) { e.preventDefault(); location.href = u.href; }                                                  // keluar dari bagian publik: buka biasa
    }, true);
  }
=======
      else if (dalam && u.origin !== location.origin && !/^_/.test(tg || '')) { e.preventDefault(); location.href = u.href; }   // situs luar tanpa target: buka di jendela utama
    else if (dalam && u.origin === location.origin) { e.preventDefault(); location.href = u.href; }                           // berkas lain di situs ini (PDF, dll.)
    }, true);
  }
  function sesuaikan(d, w) {
    if (!el.Widget) return;
    var left = null, lift = 0;
    try {
      var sb = d.querySelector('.sidebar');
      if (sb) { var r = sb.getBoundingClientRect(); if (r.width > 0 && r.right > 40) left = Math.round(r.right) + 16; }
      var bar = d.querySelector('.savebar');
      if (bar) lift = Math.round(bar.getBoundingClientRect().height) + 26;
    } catch (e) {}
    if (left) el.Widget.style.setProperty('--mz-left', left + 'px'); else el.Widget.style.removeProperty('--mz-left');
    if (lift) el.Widget.style.setProperty('--mz-lift', lift + 'px'); else el.Widget.style.removeProperty('--mz-lift');
  }
>>>>>>> 122e011 (Update website RNHKBP Pelikan)
  function onBingkaiMuat() {
    var w, d, href;
    try { w = frame.contentWindow; d = w.document; href = w.location.href; } catch (e) { return; }
    if (!d || href === 'about:blank') return;
    var u; try { u = new URL(href); } catch (e) { return; }
<<<<<<< HEAD
    if (!publik(u)) { location.href = href; return; }          // halaman bingkai berpindah ke area non-publik lewat skrip
    pasangKlik(d, true);
=======
    if (!publik(u)) { location.href = href; return; }          // bingkai diarahkan ke berkas non-HTML / situs luar lewat skrip
    pasangKlik(d, true);
    sesuaikan(d, w); setTimeout(function () { sesuaikan(d, w); }, 700);
    try { w.addEventListener('resize', function () { sesuaikan(d, w); }); } catch (e) {}
>>>>>>> 122e011 (Update website RNHKBP Pelikan)
    ['pointerup', 'touchend', 'keydown'].forEach(function (n) { d.addEventListener(n, function () { if (gestureFn) gestureFn(); }, true); });
    if (d.title) document.title = d.title;
    if (href !== location.href) { try { history.replaceState({ mz: href }, '', href); } catch (e) {} }
  }
  function buka(href) {
    if (!frame) {
      try { history.replaceState({ mz: 0 }, '', location.href); } catch (e) {}
      judulAsli = document.title;
      frame = document.createElement('iframe');
      frame.id = 'mzFrame'; frame.className = 'mz-frame'; frame.title = 'Halaman situs';
<<<<<<< HEAD
=======
      frame.setAttribute('allow', 'camera; microphone; geolocation; fullscreen; clipboard-write; clipboard-read; autoplay');
>>>>>>> 122e011 (Update website RNHKBP Pelikan)
      frame.addEventListener('load', onBingkaiMuat);
      frame.src = href;
      document.documentElement.classList.add('mz-shell');
      document.body.appendChild(frame);
    } else { try { frame.contentWindow.location.replace(href); } catch (e) { frame.src = href; } }
    try { history.pushState({ mz: href }, '', href); } catch (e) {}
  }
  function tutupBingkai() {
    if (!frame) return;
    frame.remove(); frame = null; document.documentElement.classList.remove('mz-shell'); if (judulAsli) document.title = judulAsli;
  }
  function aktifkanShell() {
    pasangKlik(document, false);
    window.addEventListener('popstate', function (e) {
      var st = e.state;
<<<<<<< HEAD
      if (st && st.mz) { if (!frame) { judulAsli = judulAsli || document.title; frame = document.createElement('iframe'); frame.id = 'mzFrame'; frame.className = 'mz-frame'; frame.title = 'Halaman situs'; frame.addEventListener('load', onBingkaiMuat); frame.src = st.mz; document.documentElement.classList.add('mz-shell'); document.body.appendChild(frame); } else { try { frame.contentWindow.location.replace(st.mz); } catch (x) { frame.src = st.mz; } } }
      else tutupBingkai();
    });
  }
  window.__mzUji = { publik: publik, buka: buka, pasangKlik: pasangKlik, bingkai: function () { return frame; } };
=======
      if (st && st.mz) { if (!frame) { judulAsli = judulAsli || document.title; frame = document.createElement('iframe'); frame.id = 'mzFrame'; frame.className = 'mz-frame'; frame.title = 'Halaman situs'; frame.setAttribute('allow', 'camera; microphone; geolocation; fullscreen; clipboard-write; clipboard-read; autoplay'); frame.addEventListener('load', onBingkaiMuat); frame.src = st.mz; document.documentElement.classList.add('mz-shell'); document.body.appendChild(frame); } else { try { frame.contentWindow.location.replace(st.mz); } catch (x) { frame.src = st.mz; } } }
      else tutupBingkai();
    });
  }
  window.__mzUji = { sesuaikan: sesuaikan, publik: publik, buka: buka, pasangKlik: pasangKlik, bingkai: function () { return frame; } };
>>>>>>> 122e011 (Update website RNHKBP Pelikan)

  function muatAPI(cb) {
    if (window.YT && window.YT.Player) return cb();
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (prev) try { prev(); } catch (e) {} cb(); };
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true; document.head.appendChild(s);
  }
  function jalan(c) {
    cfg = c; list = c.items;
    order = buatUrutan(list.length, c.acak);
    var s = sget(SS); pos = (s && s.key === list.length + (c.acak ? 'r' : 's') && typeof s.pos === 'number') ? Math.min(s.pos, order.length - 1) : 0;
    bangunUI();
<<<<<<< HEAD
=======
    sesuaikan(document, window); setTimeout(function () { sesuaikan(document, window); }, 700);
>>>>>>> 122e011 (Update website RNHKBP Pelikan)
    aktifkanShell();
    muatAPI(function () {
      player = new YT.Player('mzYT', {
        width: 200, height: 113, videoId: list[order[pos]].id,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3, origin: location.origin },
        events: {
          onReady: function () { ready = true; mulaiOtomatis(); ui(); },
          onStateChange: onState, onError: onError,
          onAutoplayBlocked: function () { if (wantPlay) cobaBisu(); }
        }
      });
      tick = setInterval(function () { simpanPosisi(); ui(); }, 2000);
      window.addEventListener('pagehide', simpanPosisi);
    });
  }

  function mulai(db) {
    if (!db) return;
    Promise.resolve().then(function () { return db.collection('pengurus').doc('musik').get(); })
      .then(function (s) { var c = gabung(s.exists ? s.data() : {}); if (c.aktif) jalan(c); })
      .catch(function (e) { console.warn('Musik tidak dimuat:', e && e.message); });
  }
  function jeda() { try { if (player && ready) player.pauseVideo(); } catch (e) {} }
  function lanjut() { try { if (player && ready && wantPlay && !userOff()) player.playVideo(); } catch (e) {} }
  window.MUSIK = { mulai: mulai, gabung: gabung, jeda: jeda, lanjut: lanjut };

  function nilai(v) {
    if (!v) return undefined;
    if ('booleanValue' in v) return v.booleanValue; if ('integerValue' in v) return Number(v.integerValue); if ('doubleValue' in v) return v.doubleValue;
    if ('stringValue' in v) return v.stringValue;
    if (v.arrayValue) return (v.arrayValue.values || []).map(nilai);
    if (v.mapValue) { var o = {}, f = v.mapValue.fields || {}, k; for (k in f) o[k] = nilai(f[k]); return o; }
  }
  function mulaiREST() {          // halaman tanpa SDK Firebase (partitur): baca dokumen publik lewat REST
    fetch('https://firestore.googleapis.com/v1/projects/rnhkbp-pelikan/databases/(default)/documents/pengurus/musik?key=AIzaSyCwQGsFPBIs_gk0Xc1hscpG-7n6M16gqWc')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (!j) return; var c = gabung(nilai({ mapValue: { fields: j.fields || {} } })); if (c.aktif) jalan(c); })
      .catch(function (e) { console.warn('Musik tidak dimuat:', e && e.message); });
  }
  function auto() {
    try { if (window.firebase && firebase.apps && firebase.apps.length && firebase.firestore) return mulai(firebase.firestore()); } catch (e) {}
    mulaiREST();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
