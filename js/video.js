/* Video di Sorotan (pengumuman) dan Dokumentasi.
   - Sumber: file video yang diunggah (Cloudinary) atau tautan YouTube, TikTok, Facebook, Vimeo,
     Instagram, Google Drive. Instagram dan Drive tidak mengizinkan putar otomatis (harus diketuk).
   - Putar otomatis seperti Instagram: tanpa suara, hanya SATU video (yang paling terlihat) yang jalan,
     berhenti saat digulir lewat, ketuk untuk jeda, tombol pengeras suara untuk bunyikan.
   Dipakai browser dan scripts/generate-seo.mjs (bagian tanpa DOM). */
(function (root) {
  var CLOUD = 'dnyrxwl1g', PRESET = 'rnhkbp-pelikan', MAKS_MB = 40;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ytId(u) { var m = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i.exec(u); return m ? m[1] : ''; }
  // pemutar tertanam dari platform lain. auto=false: platform tidak mengizinkan putar otomatis.
  function sematan(u) {
    var m, yt = ytId(u);
    if (yt) return { nama: 'YouTube', yt: yt, url: u, auto: true, poster: 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg', tegak: /\/shorts\//i.test(u),
      embed: function (bisu) { return 'https://www.youtube-nocookie.com/embed/' + yt + '?autoplay=1&mute=' + (bisu ? 1 : 0) + '&loop=1&playlist=' + yt + '&playsinline=1&rel=0'; } };
    function hasil(nama, auto, tegak, embed) { return { nama: nama, url: u, auto: auto, tegak: tegak, poster: '', embed: embed }; }
    if ((m = /^https?:\/\/(?:www\.)?instagram\.com\/(?:(?!share\/|stories\/)[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i.exec(u)))
      return hasil('Instagram', false, true, function () { return 'https://www.instagram.com/' + (m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase()) + '/' + m[2] + '/embed/'; });
    if ((m = /^https?:\/\/(?:www\.|m\.)?tiktok\.com\/(?:@[\w.-]*\/video|player\/v1)\/(\d+)/i.exec(u)))
      return hasil('TikTok', true, true, function (bisu) { return 'https://www.tiktok.com/player/v1/' + m[1] + '?autoplay=1&loop=1&rel=0&muted=' + (bisu ? 1 : 0); });
    if (/^https?:\/\/(?:www\.|web\.|m\.)?facebook\.com\/(?:[^?#]+\/videos\/(?:[^\/?#]+\/)?\d+|reel\/\d+|watch\/?\?(?:[^#]*&)?v=\d+)/i.test(u))
      return hasil('Facebook', true, /\/reel\//i.test(u), function (bisu) { return 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(u) + '&show_text=false&autoplay=true&mute=' + (bisu ? 1 : 0); });
    if ((m = /^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/i.exec(u)))
      return hasil('Vimeo', true, false, function (bisu) { return 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1&loop=1&playsinline=1&muted=' + (bisu ? 1 : 0) + (m[2] ? '&h=' + m[2] : ''); });
    if ((m = /^https?:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/i.exec(u)))
      return hasil('Google Drive', false, false, function () { return 'https://drive.google.com/file/d/' + m[1] + '/preview'; });
    return null;
  }
  function bingkai(src, nama) {
    var f = '<iframe src="' + esc(src) + '" title="Video ' + nama + '" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    return f;
  }
  // teks tempelan sering berisi kalimat ajakan atau tanpa https://; ambil tautannya saja
  function rapikan(t) {
    t = String(t || '').trim();
    var m = /https?:\/\/[^\s"'<>]+/i.exec(t);
    if (m) return m[0];
    return /^((www|m|vt|vm)\.)?(youtube\.com|youtu\.be|instagram\.com|tiktok\.com|facebook\.com|vimeo\.com|drive\.google\.com)\//i.test(t) ? 'https://' + t : t;
  }
  var TT_PENDEK = /^https?:\/\/(?:(?:vt|vm)\.tiktok\.com\/|(?:www\.)?tiktok\.com\/t\/)[\w-]+/i;
  // tautan pendek TikTok (hasil "Salin tautan" di aplikasi) tidak memuat ID video: tanyakan ke oEmbed resmi TikTok
  function lengkapi(t) {
    var u = rapikan(t);
    if (!TT_PENDEK.test(u)) return Promise.resolve(u);
    return fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(u))
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { if (!/^\d+$/.test(d && d.embed_product_id)) throw 0; return 'https://www.tiktok.com/@_/video/' + d.embed_product_id; })
      .catch(function () { throw new Error('Tautan pendek TikTok tidak bisa dibuka otomatis. Buka tautannya di browser, lalu salin alamat lengkap yang berisi /video/.'); });
  }
  function pesan(t) {
    var u = rapikan(t);
    if (/instagram\.com\/(share|stories)\//i.test(u)) return 'Tautan Instagram jenis "share" atau "stories" tidak bisa dipasang. Buka Reels/postingannya di browser, lalu salin alamat yang berisi /reel/ atau /p/.';
    return 'Tautan tidak dikenali. Salin tautan lengkap video dari YouTube, Instagram, TikTok, Facebook, Vimeo, atau Google Drive.';
  }
  // hasil null bila tautan bukan video yang didukung
  function info(u) {
    u = rapikan(u);
    var s = sematan(u);
    if (s) return s;
    if (!/^https:\/\/[^\s"'<>]+$/i.test(u)) return null;
    if (u.indexOf('res.cloudinary.com/') > -1 && u.indexOf('/video/upload/') > -1) {
      var dasar = u.replace(/\.\w{2,5}$/, '');
      return { url: u, src: dasar.replace('/upload/', '/upload/c_limit,w_720,q_auto,vc_h264/') + '.mp4',
        poster: dasar.replace('/upload/', '/upload/c_limit,w_1080,so_0,q_auto/') + '.jpg' };
    }
    return /\.(mp4|webm|mov|m4v)(\?[^\s]*)?$/i.test(u) ? { url: u, src: u, poster: '' } : null;
  }

  // kotak pemutar; bentuk: kelas tambahan untuk mengatur rasio
  function html(u, o) {
    var v = info(u); if (!v) return '';
    o = o || {};
    var poster = o.poster || v.poster, judul = o.judul || 'Video';
    var latar = poster ? '<img class="vd-bd" src="' + esc(poster) + '" alt="" aria-hidden="true" loading="lazy">' : '';
    var kelas = o.bentuk ? ' ' + o.bentuk : '';
    if (v.embed && !v.auto)   // diputar dengan ketukan di pemutar platformnya
      return '<div class="vd-semat ' + (v.nama === 'Instagram' ? 'vd-ig' : 'vd-drive') + kelas + '">' + bingkai(v.embed(), v.nama) + '</div>';
    var tombol = '<button type="button" class="vd-play" aria-label="Putar video"><i class="fas fa-play"></i></button>';
    var isi = v.embed
      ? (poster ? '<img class="vd-poster" src="' + esc(poster) + '" alt="' + esc(judul) + '" loading="lazy">' : '<span class="vd-nama">Video ' + v.nama + '</span>') + tombol
      : '<video src="' + esc(v.src) + '" data-asli="' + esc(v.url) + '"' + (poster ? ' poster="' + esc(poster) + '"' : '') + ' muted loop playsinline preload="none" aria-label="' + esc(judul) + '"></video>' + tombol +
        '<button type="button" class="vd-suara" aria-label="Bunyikan suara"><i class="fas fa-volume-xmark"></i></button>' +
        '<button type="button" class="vd-penuh" aria-label="Layar penuh"><i class="fas fa-expand"></i></button>' +
        '<span class="vd-bar" aria-hidden="true"><i></i></span>';
    return '<div class="vd' + (v.embed && !v.tegak ? ' vd-lebar' : '') + kelas + '"' + (v.embed ? ' data-url="' + esc(v.url) + '"' : '') + '>' + latar + isi + '</div>';
  }

  // unggah ke Cloudinary dengan laporan persen
  function unggah(file, progres) {
    return new Promise(function (ok, gagal) {
      var fd = new FormData(); fd.append('file', file); fd.append('upload_preset', PRESET);
      var x = new XMLHttpRequest();
      x.open('POST', 'https://api.cloudinary.com/v1_1/' + CLOUD + '/video/upload');
      x.upload.onprogress = function (e) { if (progres && e.lengthComputable) progres(Math.round(e.loaded / e.total * 100)); };
      x.onload = function () {
        var r = {}; try { r = JSON.parse(x.responseText); } catch (e) {}
        if (x.status < 300 && r.secure_url) ok(r.secure_url);
        else gagal(new Error('Upload video gagal: ' + ((r.error && r.error.message) || x.status)));
      };
      x.onerror = function () { gagal(new Error('Upload video gagal. Periksa koneksi internet.')); };
      x.send(fd);
    });
  }
  function cekFile(f) {
    if (!/^video\//.test(f.type)) return 'File harus berupa video (MP4 atau MOV).';
    if (f.size > MAKS_MB * 1024 * 1024) return 'Ukuran video maksimal ' + MAKS_MB + ' MB. Kompres, atau unggah ke YouTube/Instagram/TikTok lalu tempel tautannya.';
    return '';
  }

  root.VIDEO = { MAKS_MB: MAKS_MB, info: info, rapikan: rapikan, lengkapi: lengkapi, pesan: pesan, html: html, unggah: unggah, cekFile: cekFile };
  if (typeof document === 'undefined' || !root.IntersectionObserver) return;

  /* ================= putar otomatis ================= */
  var terlihat = new Map(), aktif = null, suara = false, musikDijeda = false;
  var hemat = (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (navigator.connection && navigator.connection.saveData);

  function musik() { try { return root.MUSIK || (root.parent !== root && root.parent.MUSIK) || null; } catch (e) { return null; } }
  function aturMusik(bising) {
    var m = musik(); if (!m) return;
    if (bising && !musikDijeda) { m.jeda(); musikDijeda = true; }
    else if (!bising && musikDijeda) { m.lanjut(); musikDijeda = false; }
  }
  function ikon(box) {
    var v = box.querySelector('video'), b = box.querySelector('.vd-suara'); if (!v || !b) return;
    b.querySelector('i').className = 'fas ' + (v.muted ? 'fa-volume-xmark' : 'fa-volume-high');
    b.setAttribute('aria-label', v.muted ? 'Bunyikan suara' : 'Matikan suara');
  }
  function main(box) {
    box.classList.add('vd-jalan');
    if (box.dataset.url) {
      if (box.querySelector('iframe')) return;
      var e = sematan(box.dataset.url);
      box.insertAdjacentHTML('beforeend', bingkai(e.embed(!suara), e.nama)); aturMusik(suara); return;
    }
    var v = box.querySelector('video'); v.muted = !suara; ikon(box); aturMusik(suara);
    var p = v.play();
    if (p) p.catch(function (e) {
      if (e && e.name === 'NotAllowedError' && !v.muted) { v.muted = true; suara = false; ikon(box); aturMusik(false); v.play().catch(function () { box.classList.remove('vd-jalan'); }); }
      else if (!e || e.name !== 'AbortError') box.classList.remove('vd-jalan');
    });
  }
  function henti(box) {
    box.classList.remove('vd-jalan');
    var f = box.querySelector('iframe'); if (f) f.remove();
    var v = box.querySelector('video'); if (v) v.pause();
  }
  function pindah(box) {
    if (aktif === box) return;
    if (aktif) henti(aktif);
    aktif = box;
    if (box) main(box); else aturMusik(false);
  }
  function pilih() {
    if (document.hidden) return pindah(null);
    // yang sedang diputar dipertahankan selama masih cukup terlihat
    if (aktif && aktif.isConnected && (terlihat.get(aktif) || 0) >= 0.6) return;
    var terbaik = null, nilai = 0.6;
    terlihat.forEach(function (r, box) {
      if (!box.isConnected) { terlihat.delete(box); return; }
      if (!hemat && !box.dataset.jeda && r >= nilai && (!terbaik || r > nilai)) { terbaik = box; nilai = r; }
    });
    pindah(terbaik);
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      terlihat.set(e.target, e.intersectionRatio);
      if (e.intersectionRatio < 0.2) delete e.target.dataset.jeda;   // jeda dari pengunjung berlaku sampai video digulir lewat
    });
    pilih();
  }, { threshold: [0, 0.2, 0.6, 0.8, 1] });

  function pasang() {
    document.querySelectorAll('.vd:not([data-siap])').forEach(function (box) {
      box.dataset.siap = '1'; io.observe(box);
      var v = box.querySelector('video'); if (!v) return;
      v.muted = true;
      var bar = box.querySelector('.vd-bar i');
      v.addEventListener('timeupdate', function () { if (v.duration) bar.style.width = (v.currentTime / v.duration * 100) + '%'; });
      // bila versi kecil dari Cloudinary gagal, pakai file asli
      v.addEventListener('error', function () { if (v.dataset.asli && v.getAttribute('src') !== v.dataset.asli) { v.src = v.dataset.asli; if (aktif === box) main(box); } });
    });
    if (aktif && !aktif.isConnected) { aktif = null; aturMusik(false); }
  }
  document.addEventListener('click', function (e) {
    var box = e.target.closest && e.target.closest('.vd'); if (!box) return;
    var v = box.querySelector('video');
    if (e.target.closest('.vd-penuh')) {
      if (v.requestFullscreen) v.requestFullscreen(); else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
      return;
    }
    if (e.target.closest('.vd-suara')) {
      suara = v.muted; delete box.dataset.jeda;
      if (aktif === box) main(box); else { pindah(box); }
      return;
    }
    if (aktif === box && box.classList.contains('vd-jalan')) { box.dataset.jeda = '1'; henti(box); aktif = null; aturMusik(false); }
    else { delete box.dataset.jeda; if (aktif === box) main(box); else pindah(box); }
  });
  document.addEventListener('visibilitychange', pilih);
  function mulai() { pasang(); new MutationObserver(pasang).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})(typeof window !== 'undefined' ? window : globalThis);
