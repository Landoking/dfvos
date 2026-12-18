(function () {
  var body = document.body;
  var ROOT = body.dataset.root || '';
  var PAGE = body.dataset.page;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var code = function (e) { return 'S' + e.season + 'E' + e.number; };

  // nav + footer
  var links = [['', 'Home', 'home'], ['seasons/', 'Seasons', 'seasons'], ['characters/', 'Characters', 'characters']];
  var nav = document.createElement('nav');
  nav.className = 'nav';
  nav.innerHTML = '<div class="wrap"><a class="brand" href="' + ROOT + './"><i></i>DiamondFire <b>VoS</b></a><ul>' +
    links.map(function (l) {
      var on = l[2] === PAGE || (PAGE === 'episode' && l[2] === 'seasons');
      return '<li><a href="' + ROOT + (l[0] || './') + '"' + (on ? ' class="on"' : '') + '>' + l[1] + '</a></li>';
    }).join('') + '</ul></div>';
  body.insertBefore(nav, body.firstChild);
  var foot = document.createElement('footer');
  foot.innerHTML = '<div class="wrap"><b>DiamondFire: Veil of Sparks</b><br>A Minecraft manga series, inked from 3D scenes.</div>';
  body.appendChild(foot);

  function size(e) { return e.panels ? e.panels + ' panels' : ''; }
  function thumb(e) {
    return '<div class="thumb"><img src="' + ROOT + esc(e.thumb) + '" alt="" loading="lazy" onerror="this.parentNode.classList.add(\'fb\');this.parentNode.innerHTML=\'<span>' + code(e) + '</span>\'"></div>';
  }
  function epCard(e) {
    return '<a class="ep frame" href="' + ROOT + 'episode/?id=' + esc(e.id) + '">' + thumb(e) +
      '<div class="body"><span class="rt">' + size(e) + '</span><span class="tag">' + code(e) + '</span><h3>' + esc(e.title) + '</h3><p>' + esc(e.synopsis) + '</p></div></a>';
  }
  function viewer(canvas, skin, w, h, zoom) {
    if (!window.skinview3d) return;
    var v = new skinview3d.SkinViewer({ canvas: canvas, width: w, height: h, skin: ROOT + skin });
    v.zoom = zoom || 0.9;
    v.controls.enableZoom = false;
    v.autoRotate = true;
    v.autoRotateSpeed = 1.5;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.animation = new skinview3d.IdleAnimation();
    else v.autoRotate = false;
  }

  fetch(ROOT + 'data/show.json').then(function (r) { return r.json(); }).then(function (d) {
    var eps = [];
    d.seasons.forEach(function (s) { eps = eps.concat(s.episodes); });
    var latest = eps[eps.length - 1];

    if (PAGE === 'home') {
      var btn = $('#watch');
      btn.href = ROOT + 'episode/?id=' + latest.id;
      btn.textContent = 'Read latest chapter';
      $('#latest').innerHTML = '<a class="ep feature frame" href="' + ROOT + 'episode/?id=' + latest.id + '">' + thumb(latest) +
        '<div class="body"><span class="tag">' + code(latest) + ' &middot; ' + size(latest) + '</span><h3>' + esc(latest.title) + '</h3><p>' + esc(latest.synopsis) + '</p><span><span class="btn sm fire">Read now</span></span></div></a>';
      $('#seasons').innerHTML = d.seasons.map(function (s) {
        return '<a class="season frame" href="' + ROOT + 'seasons/#season-' + s.number + '"><h3>' + esc(s.title) + '</h3><p>' + esc(s.blurb) + ' ' + s.episodes.length + ' episode' + (s.episodes.length === 1 ? '' : 's') + '.</p></a>';
      }).join('');
      $('#chars').innerHTML = d.characters.map(function (c) {
        return '<a class="chip frame" href="' + ROOT + 'characters/#' + c.id + '"><canvas data-skin="' + esc(c.skin) + '"></canvas><h3>' + esc(c.name) + '</h3></a>';
      }).join('');
      document.querySelectorAll('#chars canvas').forEach(function (c) { viewer(c, c.dataset.skin, 120, 170, 0.85); });
    }

    if (PAGE === 'seasons') {
      $('#list').innerHTML = d.seasons.map(function (s) {
        return '<div class="season-block" id="season-' + s.number + '"><h2>' + esc(s.title) + '</h2><p class="sub">' + esc(s.blurb) + '</p><div class="grid">' + s.episodes.map(epCard).join('') + '</div></div>';
      }).join('');
    }

    if (PAGE === 'characters') {
      $('#list').innerHTML = d.characters.map(function (c) {
        return '<div class="char frame" id="' + esc(c.id) + '"><div class="stage"><canvas data-skin="' + esc(c.skin) + '"></canvas></div><h3>' + esc(c.name) + '</h3><p>' + esc(c.bio.replace(/^TODO:\s*placeholder bio\.\s*/i, '')) + '</p></div>';
      }).join('');
      document.querySelectorAll('#list canvas').forEach(function (c) { viewer(c, c.dataset.skin, 240, 300, 0.95); });
    }

    if (PAGE === 'episode') {
      var id = new URLSearchParams(location.search).get('id') || latest.id;
      var i = eps.findIndex(function (e) { return e.id === id; });
      var box = $('#ep');
      if (i < 0) { box.innerHTML = '<h1>Episode not found</h1><p class="muted">No episode "' + esc(id) + '".</p><a class="btn" href="' + ROOT + 'seasons/">All episodes</a>'; return; }
      var e = eps[i], prev = eps[i - 1], next = eps[i + 1];
      document.title = e.title + ' - DiamondFire: Veil of Sparks';
      var byId = {};
      d.characters.forEach(function (c) { byId[c.id] = c; });
      box.innerHTML = '<a class="cover frame" href="' + ROOT + esc(e.reader) + '"><img src="' + ROOT + esc(e.thumb) + '" alt=""><span class="btn fire">Read chapter</span></a>' +
        '<div class="meta"><div><span class="tag">' + code(e) + ' &middot; ' + size(e) + '</span><h1>' + esc(e.title) + '</h1><p>' + esc(e.synopsis) + '</p></div>' +
        '<div><h3>Cast</h3><div class="cast">' + e.cast.map(function (c) { return '<a href="' + ROOT + 'characters/#' + esc(c) + '">' + esc(byId[c] ? byId[c].name : c) + '</a>'; }).join('') + '</div></div></div>' +
        '<div class="pn">' + (prev ? '<a class="btn" href="?id=' + prev.id + '">&laquo; ' + code(prev) + ' ' + esc(prev.title) + '</a>' : '<span></span>') +
        (next ? '<a class="btn" href="?id=' + next.id + '">' + code(next) + ' ' + esc(next.title) + ' &raquo;</a>' : '') + '</div>';
    }
  });

  // embers
  var cv = $('#embers');
  if (cv && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var g = cv.getContext('2d'), W, H, P = [], N = 70;
    var size = function () { W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight; };
    size(); addEventListener('resize', size);
    var mk = function (init) {
      return { x: Math.random() * W, y: init ? Math.random() * H : H + 10, s: 2 + Math.floor(Math.random() * 3) * 2,
        v: .3 + Math.random() * .9, d: Math.random() * 6, c: Math.random() < .3 ? '62,232,255' : '255,138,42', a: .3 + Math.random() * .7 };
    };
    for (var k = 0; k < N; k++) P.push(mk(true));
    var run = true;
    document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) tick(); });
    var t = 0;
    var tick = function () {
      if (!run) return;
      t += .02; g.clearRect(0, 0, W, H);
      P.forEach(function (p, i) {
        p.y -= p.v; p.x += Math.sin(t + p.d) * .5;
        if (p.y < -10) P[i] = mk(false);
        g.fillStyle = 'rgba(' + p.c + ',' + (p.a * Math.min(1, p.y / 120)).toFixed(2) + ')';
        g.fillRect(p.x | 0, p.y | 0, p.s, p.s);
      });
      requestAnimationFrame(tick);
    };
    tick();
  }
})();
