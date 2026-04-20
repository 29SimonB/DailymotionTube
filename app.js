// app.js - UI + logic, no API, no auth

const PALETTE = [’#5b8af5’,’#f04f6e’,’#34d98b’,’#f5b942’,’#9b6cf5’,’#06c5d4’,’#f97316’,’#ec4899’,’#84cc16’,’#ff6b35’];

const App = {
curView: ‘home’,
curPl: null,
bFilter: ‘all’,
bSort: ‘new’,
selColor: ‘#5b8af5’,
ctxVid: null,
atpVid: null,
};

// UTILS
function esc(s) { return (s||’’).replace(/&/g,’&’).replace(/</g,’<’).replace(/>/g,’>’).replace(/”/g,’"’); }
function thumb(id)  { return ‘https://www.dailymotion.com/thumbnail/video/’ + id; }
function embed(id)  { return ‘https://www.dailymotion.com/embed/video/’ + id + ‘?autoplay=1’; }
function dmHref(id) { return ‘https://www.dailymotion.com/video/’ + id; }

function parseId(raw) {
raw = (raw||’’).trim();
var m = raw.match(/dailymotion.com/(?:embed/)?video/([a-z0-9]+)/i);
if (m) return m[1].toLowerCase();
if (/^[a-z0-9]{5,12}$/i.test(raw)) return raw.toLowerCase();
return null;
}

function toast(msg) {
var t = document.getElementById(‘toast’);
t.textContent = msg;
t.classList.add(‘on’);
setTimeout(function() { t.classList.remove(‘on’); }, 2600);
}

function boldMatch(str, q) {
if (!q) return str;
return str.replace(new RegExp(’(’ + q.replace(/[.*+?^${}()|[]\]/g,’\$&’) + ‘)’, ‘gi’), ‘<b style="color:var(--acc)">$1</b>’);
}

// VIEWS
var V = {
show: function(name, extra) {
document.querySelectorAll(’.view’).forEach(function(v) { v.classList.remove(‘on’); });
document.querySelectorAll(’.sb-item’).forEach(function(n) { n.classList.remove(‘on’); });
document.getElementById(‘view-’ + name).classList.add(‘on’);
var sb = document.getElementById(‘sb-’ + name);
if (sb) sb.classList.add(‘on’);
App.curView = name;
if (name === ‘home’)   renderHome();
if (name === ‘browse’) renderBrowse();
if (name === ‘pl’)     { App.curPl = extra; renderPl(); }
if (name === ‘player’) renderQueue();
},
refresh: function() {
var n = App.curView;
if (n === ‘home’)   renderHome();
if (n === ‘browse’) renderBrowse();
if (n === ‘pl’)     renderPl();
if (n === ‘player’) renderQueue();
}
};

// HOME
function renderHome() {
var pls  = Store.playlists();
var vids = Store.allVideos();
var h = ‘’;

h += ‘<div class="hero">’;
h += ‘<div class="hero-tag">DMtube</div>’;
h += ‘<h1>Deine Videos.<br>Deine Playlists.</h1>’;
h += ‘<p>Fuege beliebige Dailymotion-Videos hinzu, sortiere sie in Playlists und schau sie wie auf YouTube.</p>’;
h += ‘<div class="hero-btns">’;
h += ‘<button class="btn acc" onclick="M.open(\'addVideo\')">+ Video hinzufuegen</button>’;
h += ‘<button class="btn" onclick="M.openNewPlaylist()">+ Playlist erstellen</button>’;
h += ‘</div></div>’;

if (pls.length) {
h += ‘<div class="sec"><div class="sec-hd"><h2>Playlists</h2><span class="sec-n">’ + pls.length + ‘</span></div>’;
h += ‘<div class="pl-grid">’ + pls.map(plCard).join(’’) + ‘</div></div>’;
}

var recent = [].concat(vids).sort(function(a,b){ return b.addedAt - a.addedAt; }).slice(0, 16);
if (recent.length) {
h += ‘<div class="sec"><div class="sec-hd"><h2>Zuletzt hinzugefuegt</h2>’;
h += ‘<span class="sec-n">’ + vids.length + ’ gesamt</span>’;
h += ‘<button class="sec-more" onclick="V.show(\'browse\')">Alle</button></div>’;
h += ‘<div class="vg">’ + recent.map(function(v){ return vidCard(v, null); }).join(’’) + ‘</div></div>’;
}

document.getElementById(‘homeBody’).innerHTML = h;
}

// PLAYLIST CARD
function plCard(pl) {
var vids  = Store.plVideos(pl.id);
var imgs  = vids.slice(0, 4);
var stack = ‘’;
imgs.forEach(function(v) {
stack += ‘<img src="' + thumb(v.dmId) + '" onerror="this.style.display=\'none\'" alt="">’;
});
for (var i = imgs.length; i < 4; i++) {
stack += ‘<div class="ph">🎬</div>’;
}
return ‘<div class="plc" onclick="V.show(\'pl\',\'' + pl.id + '\')">’ +
‘<div class="plc-thumb"><div class="plc-stack">’ + stack + ‘</div>’ +
‘<div class="plc-cnt">’ + vids.length + ’ Videos</div></div>’ +
‘<div class="plc-body"><div class="plc-name">’ + esc(pl.emoji||’’) + ’ ’ + esc(pl.name) + ‘</div>’ +
‘<div class="plc-desc">’ + esc(pl.desc||’’) + ‘</div></div></div>’;
}

// VIDEO CARD
function vidCard(v, q) {
var pl      = v.playlistId ? Store.playlist(v.playlistId) : null;
var playing = Store.get().currentVideoId === v.id;
var title   = q ? boldMatch(esc(v.title), q) : esc(v.title);
var epTag   = v.ep != null ? ‘<div class="ep-tag">E’ + v.ep + ‘</div>’ : ‘’;
var plMeta  = pl ? ‘<span class="vc-pl" style="color:' + (pl.color||'var(--acc)') + '">’ + esc(pl.emoji||’’) + ’ ’ + esc(pl.name) + ‘</span><span>·</span>’ : ‘’;

return ‘<div class="vc' + (playing ? ' playing' : '') + '" onclick="play(\'' + v.id + '\')" oncontextmenu="openCtx(event,\'' + v.id + '\')">’ +
‘<div class="vc-thumb">’ +
‘<img src="' + thumb(v.dmId) + '" alt="" onerror="this.src=\'https://placehold.co/320x180/161b26/4a5478?text=Video\'">’ +
‘<div class="vc-ov"><div class="play-btn">▶</div></div>’ +
epTag + ‘</div>’ +
‘<div class="vc-body"><div class="vc-title">’ + title + ‘</div>’ +
‘<div class="vc-meta">’ + plMeta +
‘<span style="font-family:monospace;font-size:10px">’ + v.dmId + ‘</span></div></div></div>’;
}

// BROWSE
function renderBrowse() {
var vids = Store.allVideos();
if (App.bFilter !== ‘all’) vids = vids.filter(function(v){ return v.playlistId === App.bFilter; });
if (App.bSort === ‘new’) vids = [].concat(vids).sort(function(a,b){ return b.addedAt - a.addedAt; });
if (App.bSort === ‘ep’)  vids = [].concat(vids).sort(function(a,b){ return (a.ep||9999) - (b.ep||9999); });
if (App.bSort === ‘az’)  vids = [].concat(vids).sort(function(a,b){ return (a.title||’’).localeCompare(b.title||’’,‘de’); });

var pl = App.bFilter !== ‘all’ ? Store.playlist(App.bFilter) : null;
document.getElementById(‘browseTitle’).textContent = pl ? (pl.emoji||’’) + ’ ’ + pl.name : ‘Alle Videos’;
document.getElementById(‘browseN’).textContent = vids.length + ’ Videos’;

document.getElementById(‘browseGrid’).innerHTML = vids.map(function(v){ return vidCard(v, null); }).join(’’);
document.getElementById(‘browseEmpty’).style.display = vids.length ? ‘none’ : ‘flex’;

var filters = ‘<button class="fc' + (App.bFilter==='all'?' on':'') + '" onclick="App.bFilter=\'all\';renderBrowse()">Alle</button>’;
Store.playlists().forEach(function(p) {
filters += ‘<button class="fc' + (App.bFilter===p.id?' on':'') + '" onclick="App.bFilter=\'' + p.id + '\';renderBrowse()">’ + esc(p.emoji||’’) + ’ ’ + esc(p.name) + ‘</button>’;
});
document.getElementById(‘browseFilters’).innerHTML = filters;
}

// PLAYLIST DETAIL
function renderPl() {
var pl   = Store.playlist(App.curPl);
if (!pl) return;
var vids = Store.plVideos(pl.id);

var cover = document.getElementById(‘plCover’);
cover.style.background = pl.color || ‘var(–s3)’;
cover.textContent = pl.emoji || ‘’;

document.getElementById(‘plName’).textContent = pl.name;
document.getElementById(‘plDesc’).textContent = vids.length + ’ Videos’ + (pl.desc ? ’ - ’ + pl.desc : ‘’);

document.getElementById(‘plGrid’).innerHTML = vids.map(function(v){ return vidCard(v, null); }).join(’’);
document.getElementById(‘plEmpty’).style.display = vids.length ? ‘none’ : ‘flex’;

document.querySelectorAll(’.sb-pl’).forEach(function(n) {
n.classList.toggle(‘on’, n.dataset.id === App.curPl);
});
}

function plPlay()    { var v = Store.plVideos(App.curPl); if(v.length) play(v[0].id); }
function plShuffle() { var v = Store.plVideos(App.curPl); if(v.length) play(v[Math.floor(Math.random()*v.length)].id); }

function deletePl(id) {
var pl = Store.playlist(id);
if (!pl || !confirm(‘Playlist “’ + pl.name + ‘” loeschen?’)) return;
Store.removePlaylist(id);
toast(‘Playlist geloescht’);
renderSidebar();
V.show(‘home’);
}

// PLAYER
function play(vid) {
var v = Store.video(vid);
if (!v) return;
Store.setCurrent(vid);

var frame = document.getElementById(‘pFrame’);
frame.src = embed(v.dmId);
frame.style.display = ‘block’;
document.getElementById(‘pPh’).style.display = ‘none’;

var pl = v.playlistId ? Store.playlist(v.playlistId) : null;
document.getElementById(‘vMeta’).style.display = ‘block’;
document.getElementById(‘vTitle’).textContent = v.title;
document.getElementById(‘vId’).textContent = v.dmId;
document.getElementById(‘vDmLink’).href = dmHref(v.dmId);

var tag = document.getElementById(‘vPlTag’);
tag.textContent = pl ? (pl.emoji||’’) + ’ ’ + pl.name : ‘’;
tag.style.background = pl ? (pl.color||‘var(–s3)’) : ‘var(–s3)’;

document.getElementById(‘vEp’).textContent = v.ep != null ? ‘Episode ’ + v.ep : (v.desc||’’);

renderQueue();
V.show(‘player’);
}

function renderQueue() {
var s  = Store.get();
var v  = Store.video(s.currentVideoId);
var pl = v && v.playlistId ? Store.playlist(v.playlistId) : null;
var q  = pl ? Store.plVideos(pl.id) : (v ? [v] : []);

document.getElementById(‘qTitle’).textContent = pl ? (pl.emoji||’’) + ’ ’ + pl.name : ‘Warteschlange’;
document.getElementById(‘qN’).textContent = q.length + ’ Videos’;

document.getElementById(‘qBody’).innerHTML = q.map(function(qv, i) {
var on = qv.id === s.currentVideoId;
return ‘<div class="qi' + (on?' on':'') + '" onclick="play(\'' + qv.id + '\')">’ +
‘<div class="qi-n">’ + String(i+1).padStart(2,‘0’) + ‘</div>’ +
‘<div class="qi-thumb"><img src="' + thumb(qv.dmId) + '" onerror="this.style.display=\'none\'" alt="">’ +
(on ? ‘<div class="qi-now">▶</div>’ : ‘’) + ‘</div>’ +
‘<div class="qi-info"><div class="qi-title">’ + esc(qv.title) + ‘</div>’ +
‘<div class="qi-sub">’ + (qv.ep!=null?‘E’+qv.ep+’ - ‘:’’) + esc(qv.desc||qv.dmId) + ‘</div></div></div>’;
}).join(’’);

setTimeout(function() {
var a = document.querySelector(’.qi.on’);
if (a) a.scrollIntoView({block:‘nearest’});
}, 40);
}

function playRel(d) {
var s    = Store.get();
var v    = Store.video(s.currentVideoId);
if (!v) return;
var pl   = v.playlistId ? Store.playlist(v.playlistId) : null;
var list = pl ? Store.plVideos(pl.id) : Store.allVideos();
var idx  = list.findIndex(function(x){ return x.id === s.currentVideoId; });
var next = list[idx + d];
if (next) play(next.id);
else toast(d > 0 ? ‘Letzte Folge’ : ‘Erste Folge’);
}

// SEARCH
function doSearch() {
var q = document.getElementById(‘gSearch’).value.trim().toLowerCase();
if (!q) { if (App.curView === ‘search’) V.show(‘home’); return; }

var res = Store.allVideos().filter(function(v) {
return (v.title||’’).toLowerCase().indexOf(q) >= 0 ||
(v.desc||’’).toLowerCase().indexOf(q) >= 0 ||
v.dmId.indexOf(q) >= 0;
});

document.getElementById(‘srTitle’).textContent = ‘”’ + q + ‘”’;
document.getElementById(‘srN’).textContent = res.length + ’ Treffer’;
document.getElementById(‘srGrid’).innerHTML = res.map(function(v){ return vidCard(v, q); }).join(’’);
document.getElementById(‘srEmpty’).style.display = res.length ? ‘none’ : ‘flex’;

document.querySelectorAll(’.view’).forEach(function(v){ v.classList.remove(‘on’); });
document.getElementById(‘view-search’).classList.add(‘on’);
App.curView = ‘search’;
}

// MODALS
var M = {
open: function(name) {
if (name === ‘addVideo’) {
document.getElementById(‘avEditId’).value = ‘’;
document.getElementById(‘avUrl’).value    = ‘’;
document.getElementById(‘avTitle’).value  = ‘’;
document.getElementById(‘avDesc’).value   = ‘’;
document.getElementById(‘avEp’).value     = ‘’;
document.getElementById(‘avH’).textContent = ‘Video hinzufuegen’;
document.getElementById(‘avHint’).textContent = ‘URL oder Video-ID einfuegen’;
document.getElementById(‘avHint’).style.color = ‘var(–t3)’;
populatePlDd();
}
document.getElementById(‘ov-’ + name).classList.add(‘on’);
},
close: function(name) { document.getElementById(‘ov-’ + name).classList.remove(‘on’); },
closeOutside: function(ev, name) { if (ev.target.id === ‘ov-’ + name) this.close(name); },

openNewPlaylist: function() {
document.getElementById(‘plMEditId’).value = ‘’;
document.getElementById(‘plMName’).value   = ‘’;
document.getElementById(‘plMDesc’).value   = ‘’;
document.getElementById(‘plMEmoji’).value  = ‘’;
document.getElementById(‘plMH’).textContent    = ‘Playlist erstellen’;
document.getElementById(‘plMSave’).textContent = ‘Erstellen’;
App.selColor = PALETTE[0];
renderCP(null);
document.getElementById(‘ov-playlist’).classList.add(‘on’);
},

openEditPlaylist: function(id) {
var pl = Store.playlist(id);
if (!pl) return;
document.getElementById(‘plMEditId’).value = id;
document.getElementById(‘plMName’).value   = pl.name;
document.getElementById(‘plMDesc’).value   = pl.desc||’’;
document.getElementById(‘plMEmoji’).value  = pl.emoji||’’;
document.getElementById(‘plMH’).textContent    = ‘Playlist bearbeiten’;
document.getElementById(‘plMSave’).textContent = ‘Speichern’;
App.selColor = pl.color||PALETTE[0];
renderCP(pl.color);
document.getElementById(‘ov-playlist’).classList.add(‘on’);
},

openEditVideo: function(id) {
var v = Store.video(id);
if (!v) return;
populatePlDd();
document.getElementById(‘avEditId’).value = id;
document.getElementById(‘avUrl’).value    = v.dmId;
document.getElementById(‘avTitle’).value  = v.title;
document.getElementById(‘avDesc’).value   = v.desc||’’;
document.getElementById(‘avEp’).value     = v.ep != null ? v.ep : ‘’;
document.getElementById(‘avPl’).value     = v.playlistId||’’;
document.getElementById(‘avH’).textContent = ‘Video bearbeiten’;
document.getElementById(‘avHint’).textContent = ’ID: ’ + v.dmId;
document.getElementById(‘avHint’).style.color = ‘var(–grn)’;
document.getElementById(‘ov-addVideo’).classList.add(‘on’);
},

openATP: function(vid) {
App.atpVid = vid;
renderATP();
document.getElementById(‘ov-atp’).classList.add(‘on’);
}
};

function populatePlDd() {
var sel = document.getElementById(‘avPl’);
sel.innerHTML = ‘<option value="">– Keine Playlist –</option>’;
Store.playlists().forEach(function(p) {
sel.innerHTML += ‘<option value="' + p.id + '">’ + (p.emoji||’’) + ’ ’ + p.name + ‘</option>’;
});
if (App.curPl) sel.value = App.curPl;
}

function parseAvUrl() {
var id   = parseId(document.getElementById(‘avUrl’).value);
var hint = document.getElementById(‘avHint’);
if (id) { hint.textContent = ’ID: ’ + id; hint.style.color = ‘var(–grn)’; }
else    { hint.textContent = ‘Ungueltige URL oder ID’; hint.style.color = ‘var(–red)’; }
}

function saveVideo() {
var editId = document.getElementById(‘avEditId’).value;
var rawUrl = document.getElementById(‘avUrl’).value;
var dmId   = editId ? (Store.video(editId) ? Store.video(editId).dmId : parseId(rawUrl)) : parseId(rawUrl);
var title  = document.getElementById(‘avTitle’).value.trim();
if (!dmId)  { toast(‘Ungueltige Video-ID’);  return; }
if (!title) { toast(‘Titel eingeben’);       return; }

var patch = {
dmId: dmId,
title: title,
playlistId: document.getElementById(‘avPl’).value || null,
ep:   parseInt(document.getElementById(‘avEp’).value) || null,
desc: document.getElementById(‘avDesc’).value.trim(),
};

if (editId) { Store.updateVideo(editId, patch); toast(‘Video aktualisiert’); }
else        { Store.addVideo(patch); toast(’”’ + title + ‘” hinzugefuegt’); }

M.close(‘addVideo’);
renderSidebar();
V.refresh();
}

function savePlaylist() {
var editId = document.getElementById(‘plMEditId’).value;
var name   = document.getElementById(‘plMName’).value.trim();
if (!name) { toast(‘Name eingeben’); return; }

var data = {
name:  name,
desc:  document.getElementById(‘plMDesc’).value.trim(),
color: App.selColor,
emoji: document.getElementById(‘plMEmoji’).value.trim(),
};

if (editId) { Store.updatePlaylist(editId, data); toast(‘Playlist aktualisiert’); }
else        { Store.addPlaylist(data); toast(’”’ + name + ‘” erstellt’); }

M.close(‘playlist’);
renderSidebar();
V.refresh();
}

// ADD TO PLAYLIST
function renderATP() {
var v   = Store.video(App.atpVid);
var pls = Store.playlists();
var el  = document.getElementById(‘atpList’);

if (!pls.length) {
el.innerHTML = ‘<p style="color:var(--t3);font-size:12px;padding:10px">Keine Playlists vorhanden.</p>’ +
‘<button class="btn" onclick="M.close(\'atp\');M.openNewPlaylist()">+ Playlist erstellen</button>’;
return;
}

el.innerHTML = pls.map(function(pl) {
var inIt = v && v.playlistId === pl.id;
return ‘<div class="atp ' + (inIt?'in':'') + '" onclick="toggleATP(\'' + pl.id + '\')">’ +
‘<div class="atp-icon" style="background:' + (pl.color||'var(--s3)') + '">’ + (pl.emoji||’’) + ‘</div>’ +
‘<div style="flex:1"><div style="font-size:12px;font-weight:600">’ + esc(pl.name) + ‘</div>’ +
‘<div style="font-size:10px;color:var(--t3)">’ + Store.plVideos(pl.id).length + ’ Videos</div></div>’ +
‘<div style="font-size:16px;color:' + (inIt?'var(--acc)':'var(--t3)') + '">’ + (inIt?’✓’:’+’) + ‘</div></div>’;
}).join(’’);
}

function toggleATP(plId) {
var v = Store.video(App.atpVid);
if (!v) return;
Store.updateVideo(v.id, { playlistId: v.playlistId === plId ? null : plId });
renderATP();
V.refresh();
renderSidebar();
}

// COLOR PICKER
function renderCP(cur) {
App.selColor = cur || PALETTE[0];
document.getElementById(‘cpicker’).innerHTML = PALETTE.map(function(c) {
return ‘<div class="cs ' + (c === App.selColor ? 'on' : '') + '" style="background:' + c + '" onclick="pickColor(\'' + c + '\')"></div>’;
}).join(’’);
}

function pickColor(c) {
App.selColor = c;
document.querySelectorAll(’.cs’).forEach(function(s) {
s.classList.toggle(‘on’, s.style.background === c || s.style.backgroundColor === c);
});
}

// CONTEXT MENU
function openCtx(ev, vid) {
ev.preventDefault();
App.ctxVid = vid;
var m = document.getElementById(‘ctxMenu’);
m.classList.add(‘on’);
m.style.left = Math.min(ev.clientX, window.innerWidth-180) + ‘px’;
m.style.top  = Math.min(ev.clientY, window.innerHeight-160) + ‘px’;
}

function ctxDo(action) {
var v = Store.video(App.ctxVid);
if (!v) return;
if (action === ‘play’) play(v.id);
if (action === ‘atp’)  M.openATP(v.id);
if (action === ‘edit’) M.openEditVideo(v.id);
if (action === ‘dm’)   window.open(dmHref(v.dmId), ‘_blank’);
if (action === ‘del’) {
if (confirm(’”’ + v.title + ‘” loeschen?’)) {
Store.removeVideo(v.id);
renderSidebar();
V.refresh();
toast(‘Video geloescht’);
}
}
document.getElementById(‘ctxMenu’).classList.remove(‘on’);
}

document.addEventListener(‘click’, function() {
document.getElementById(‘ctxMenu’).classList.remove(‘on’);
});

// IMPORT / EXPORT
function doExport() {
var json = Store.exportData();
var blob = new Blob([json], { type: ‘application/json’ });
var url  = URL.createObjectURL(blob);
var a    = document.createElement(‘a’);
a.href = url;
a.download = ‘dmtube-backup.json’;
a.click();
URL.revokeObjectURL(url);
toast(‘Export abgeschlossen’);
}

function doImport() {
var file = document.getElementById(‘importFile’).files[0];
if (!file) { toast(‘Keine Datei ausgewaehlt’); return; }
var reader = new FileReader();
reader.onload = function(ev) {
try {
Store.importData(ev.target.result);
M.close(‘importExport’);
renderSidebar();
V.show(‘home’);
toast(‘Import erfolgreich’);
} catch(err) { toast(‘Ungueltige JSON-Datei’); }
};
reader.readAsText(file);
}

// SIDEBAR
function renderSidebar() {
document.getElementById(‘sbPlaylists’).innerHTML = Store.playlists().map(function(pl) {
return ‘<div class="sb-pl ' + (App.curPl===pl.id&&App.curView==='pl'?'on':'') + '" data-id="' + pl.id + '" onclick="V.show(\'pl\',\'' + pl.id + '\')">’ +
‘<div class="sb-dot" style="background:' + (pl.color||'var(--t3)') + '"></div>’ +
esc(pl.emoji||’’) + ’ ’ + esc(pl.name) +
‘<span class="sb-count">’ + Store.plVideos(pl.id).length + ‘</span></div>’;
}).join(’’);
}

// INIT
Store.load();
renderSidebar();
renderCP(null);
V.show(‘home’);