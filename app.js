// app.js – UI + logic, no API, no auth

const PALETTE = [’#5b8af5’,’#f04f6e’,’#34d98b’,’#f5b942’,’#9b6cf5’,’#06c5d4’,’#f97316’,’#ec4899’,’#84cc16’,’#ff6b35’];

const App = {
curView: ‘home’,
curPl: null,
bFilter: ‘all’,
bSort: ‘new’,
selColor: PALETTE[0],
ctxVid: null,
atpVid: null,
};

// ── UTILS ──────────────────────────────────────────

const e = s => (s||’’).replace(/&/g,’&’).replace(/</g,’<’).replace(/>/g,’>’).replace(/”/g,’"’);
const thumb   = id => `https://www.dailymotion.com/thumbnail/video/${id}`;
const embed   = id => `https://www.dailymotion.com/embed/video/${id}?autoplay=1`;
const dmLink  = id => `https://www.dailymotion.com/video/${id}`;

function parseId(raw) {
raw = (raw||’’).trim();
const m = raw.match(/dailymotion.com/(?:embed/)?video/([a-z0-9]+)/i);
if (m) return m[1].toLowerCase();
if (/^[a-z0-9]{5,12}$/i.test(raw)) return raw.toLowerCase();
return null;
}

function toast(msg, dur=2600) {
const t = document.getElementById(‘toast’);
t.textContent = msg; t.classList.add(‘on’);
setTimeout(() => t.classList.remove(‘on’), dur);
}

function bold(str, q) {
if (!q) return str;
return str.replace(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`, ‘gi’), ‘<b style="color:var(--acc)">$1</b>’);
}

// ── VIEWS ──────────────────────────────────────────

const V = {
show(name, extra) {
document.querySelectorAll(’.view’).forEach(v => v.classList.remove(‘on’));
document.querySelectorAll(’.sb-item’).forEach(n => n.classList.remove(‘on’));
document.getElementById(‘view-’+name).classList.add(‘on’);
const sb = document.getElementById(‘sb-’+name);
if (sb) sb.classList.add(‘on’);
App.curView = name;
if (name===‘home’)   renderHome();
if (name===‘browse’) renderBrowse();
if (name===‘pl’)     { App.curPl = extra; renderPl(); }
if (name===‘player’) renderQueue();
if (name===‘search’) {}
},
refresh() {
const n = App.curView;
if (n===‘home’)   renderHome();
if (n===‘browse’) renderBrowse();
if (n===‘pl’)     renderPl();
if (n===‘player’) renderQueue();
}
};

// ── RENDER: HOME ───────────────────────────────────

function renderHome() {
const pls  = Store.playlists();
const vids = Store.allVideos();
let h = ‘’;

h += `<div class="hero">
<div class="hero-tag">DMtube — Dein Dailymotion Player</div>
<h1>Deine Videos.<br>Deine Playlists.</h1>
<p>Füge beliebige Dailymotion-Videos hinzu, sortiere sie in Playlists und schau sie wie auf YouTube – ohne Account, ohne Werbung.</p>
<div class="hero-btns">
<button class="btn acc" onclick="M.open('addVideo')">＋ Video hinzufügen</button>
<button class="btn" onclick="M.openNewPlaylist()">Playlist erstellen</button>
</div>

  </div>`;

if (pls.length) {
h += `<div class="sec"> <div class="sec-hd"><h2>Playlists</h2><span class="sec-n">${pls.length}</span></div> <div class="pl-grid">${pls.map(plCard).join('')}</div> </div>`;
}

const recent = […vids].sort((a,b)=>b.addedAt-a.addedAt).slice(0,16);
if (recent.length) {
h += `<div class="sec"> <div class="sec-hd"><h2>Zuletzt hinzugefügt</h2><span class="sec-n">${vids.length} gesamt</span> <button class="sec-more" onclick="V.show('browse')">Alle →</button> </div> <div class="vg">${recent.map(v=>vidCard(v)).join('')}</div> </div>`;
}

document.getElementById(‘homeBody’).innerHTML = h;
}

// ── RENDER: PLAYLIST CARD ──────────────────────────

function plCard(pl) {
const vids  = Store.plVideos(pl.id);
const imgs  = vids.slice(0,4);
const stack = imgs.length
? imgs.map(v=>`<img src="${thumb(v.dmId)}" onerror="this.style.display='none'" alt="">`).join(’’)
+ Array(Math.max(0,4-imgs.length)).fill(’<div class="ph">🎬</div>’).join(’’)
: Array(4).fill(’<div class="ph">🎬</div>’).join(’’);

return `<div class="plc" onclick="V.show('pl','${pl.id}')" oncontextmenu="return false">
<div class="plc-thumb">
<div class="plc-stack">${stack}</div>
<div class="plc-cnt">${vids.length} Videos</div>
</div>
<div class="plc-body">
<div class="plc-name">${e(pl.emoji||‘🎬’)} ${e(pl.name)}</div>
<div class="plc-desc">${e(pl.desc||’’)}</div>
</div>

  </div>`;
}

// ── RENDER: VIDEO CARD ─────────────────────────────

function vidCard(v, q) {
const pl      = v.playlistId ? Store.playlist(v.playlistId) : null;
const playing = Store.get().currentVideoId === v.id;
const title   = q ? bold(e(v.title), q) : e(v.title);

return `<div class="vc ${playing?'playing':''}" onclick="play('${v.id}')" oncontextmenu="openCtx(event,'${v.id}')"> <div class="vc-thumb"> <img src="${thumb(v.dmId)}" alt="" onerror="this.src='https://placehold.co/320x180/161b26/4a5478?text=${encodeURIComponent((v.title||'').slice(0,14))}'"> <div class="vc-ov"><div class="play-btn">▶</div></div> ${v.ep!=null ? `<div class="ep-tag">E${v.ep}</div>`: ''} </div> <div class="vc-body"> <div class="vc-title">${title}</div> <div class="vc-meta"> ${pl ?`<span class="vc-pl" style="color:${pl.color||'var(--acc)'}">${e(pl.emoji||’’)} ${e(pl.name)}</span><span>·</span>` : ‘’}
<span style="font-family:'JetBrains Mono',monospace">${v.dmId}</span>
</div>
</div>

  </div>`;
}

// ── RENDER: BROWSE ─────────────────────────────────

function renderBrowse() {
let vids = Store.allVideos();
if (App.bFilter !== ‘all’) vids = vids.filter(v => v.playlistId === App.bFilter);
if (App.bSort === ‘new’) vids = […vids].sort((a,b)=>b.addedAt-a.addedAt);
if (App.bSort === ‘ep’)  vids = […vids].sort((a,b)=>(a.ep||9999)-(b.ep||9999));
if (App.bSort === ‘az’)  vids = […vids].sort((a,b)=>(a.title||’’).localeCompare(b.title||’’,‘de’));

const pl = App.bFilter !== ‘all’ ? Store.playlist(App.bFilter) : null;
document.getElementById(‘browseTitle’).textContent = pl ? `${pl.emoji||''} ${pl.name}` : ‘Alle Videos’;
document.getElementById(‘browseN’).textContent = `${vids.length} Videos`;

const grid = document.getElementById(‘browseGrid’);
const empty = document.getElementById(‘browseEmpty’);
grid.innerHTML = vids.map(v=>vidCard(v)).join(’’);
empty.style.display = vids.length ? ‘none’ : ‘flex’;

document.getElementById(‘browseFilters’).innerHTML =
`<button class="fc ${App.bFilter==='all'?'on':''}" onclick="App.bFilter='all';renderBrowse()">Alle</button>` +
Store.playlists().map(p=>`<button class="fc ${App.bFilter===p.id?'on':''}" onclick="App.bFilter='${p.id}';renderBrowse()">${e(p.emoji||'')} ${e(p.name)}</button>`).join(’’);
}

// ── RENDER: PLAYLIST DETAIL ────────────────────────

function renderPl() {
const pl   = Store.playlist(App.curPl);
if (!pl) return;
const vids = Store.plVideos(pl.id);

const cover = document.getElementById(‘plCover’);
cover.style.background = pl.color || ‘var(–s3)’;
cover.textContent = pl.emoji || ‘🎬’;

document.getElementById(‘plName’).textContent = pl.name;
document.getElementById(‘plDesc’).textContent = `${vids.length} Videos${pl.desc?' · '+pl.desc:''}`;

const grid = document.getElementById(‘plGrid’);
const empty = document.getElementById(‘plEmpty’);
grid.innerHTML = vids.map(v=>vidCard(v)).join(’’);
empty.style.display = vids.length ? ‘none’ : ‘flex’;

document.querySelectorAll(’.sb-pl’).forEach(n=>n.classList.toggle(‘on’, n.dataset.id===App.curPl));
}

function plPlay()    { const v=Store.plVideos(App.curPl); if(v.length) play(v[0].id); }
function plShuffle() { const v=Store.plVideos(App.curPl); if(v.length) play(v[Math.floor(Math.random()*v.length)].id); }

function deletePl(id) {
const pl = Store.playlist(id);
if (!pl || !confirm(`Playlist „${pl.name}" löschen?`)) return;
Store.removePlaylist(id);
toast(‘Playlist gelöscht’);
renderSidebar();
V.show(‘home’);
}

// ── PLAYER ─────────────────────────────────────────

function play(vid) {
const v = Store.video(vid);
if (!v) return;
Store.setCurrent(vid);

const frame = document.getElementById(‘pFrame’);
frame.src = embed(v.dmId);
frame.style.display = ‘block’;
document.getElementById(‘pPh’).style.display = ‘none’;

const pl = v.playlistId ? Store.playlist(v.playlistId) : null;
document.getElementById(‘vMeta’).style.display = ‘block’;
document.getElementById(‘vTitle’).textContent = v.title;
document.getElementById(‘vId’).textContent = v.dmId;
document.getElementById(‘vDmLink’).href = dmLink(v.dmId);

const tag = document.getElementById(‘vPlTag’);
tag.textContent = pl ? `${pl.emoji||''} ${pl.name}` : ‘–’;
tag.style.background = pl ? (pl.color||‘var(–s3)’) : ‘var(–s3)’;

document.getElementById(‘vEp’).textContent = v.ep!=null ? `Episode ${v.ep}` : (v.desc||’’);

renderQueue();
V.show(‘player’);
}

function renderQueue() {
const s  = Store.get();
const v  = Store.video(s.currentVideoId);
const pl = v?.playlistId ? Store.playlist(v.playlistId) : null;
const q  = pl ? Store.plVideos(pl.id) : (v ? [v] : []);

document.getElementById(‘qTitle’).textContent = pl ? `${pl.emoji||''} ${pl.name}` : ‘Warteschlange’;
document.getElementById(‘qN’).textContent = `${q.length} Videos`;

document.getElementById(‘qBody’).innerHTML = q.map((qv,i) => {
const on = qv.id === s.currentVideoId;
return `<div class="qi ${on?'on':''}" onclick="play('${qv.id}')"> <div class="qi-n">${String(i+1).padStart(2,'0')}</div> <div class="qi-thumb"> <img src="${thumb(qv.dmId)}" onerror="this.style.display='none'" alt=""> ${on ? '<div class="qi-now">▶</div>' : ''} </div> <div class="qi-info"> <div class="qi-title">${e(qv.title)}</div> <div class="qi-sub">${qv.ep!=null?'E'+qv.ep+' · ':''}${e(qv.desc||qv.dmId)}</div> </div> </div>`;
}).join(’’);

setTimeout(()=>{ const a=document.querySelector(’.qi.on’); if(a) a.scrollIntoView({block:‘nearest’}); }, 40);
}

function playRel(d) {
const s  = Store.get();
const v  = Store.video(s.currentVideoId);
if (!v) return;
const pl = v.playlistId ? Store.playlist(v.playlistId) : null;
const list = pl ? Store.plVideos(pl.id) : Store.allVideos();
const idx  = list.findIndex(x=>x.id===s.currentVideoId);
const next = list[idx+d];
if (next) play(next.id);
else toast(d>0 ? ‘Letzte Folge’ : ‘Erste Folge’);
}

// ── SEARCH ─────────────────────────────────────────

function doSearch() {
const q = document.getElementById(‘gSearch’).value.trim().toLowerCase();
if (!q) { if (App.curView===‘search’) V.show(‘home’); return; }

const res = Store.allVideos().filter(v =>
(v.title||’’).toLowerCase().includes(q) ||
(v.desc||’’).toLowerCase().includes(q)  ||
v.dmId.includes(q)
);

document.getElementById(‘srTitle’).textContent = `„${q}"`;
document.getElementById(‘srN’).textContent = `${res.length} Treffer`;
document.getElementById(‘srGrid’).innerHTML = res.map(v=>vidCard(v,q)).join(’’);
document.getElementById(‘srEmpty’).style.display = res.length ? ‘none’ : ‘flex’;

document.querySelectorAll(’.view’).forEach(v=>v.classList.remove(‘on’));
document.getElementById(‘view-search’).classList.add(‘on’);
App.curView = ‘search’;
}

// ── MODALS ─────────────────────────────────────────

const M = {
open(name) {
if (name===‘addVideo’) {
document.getElementById(‘avEditId’).value = ‘’;
document.getElementById(‘avUrl’).value    = ‘’;
document.getElementById(‘avTitle’).value  = ‘’;
document.getElementById(‘avDesc’).value   = ‘’;
document.getElementById(‘avEp’).value     = ‘’;
document.getElementById(‘avH’).textContent = ‘Video hinzufügen’;
document.getElementById(‘avHint’).textContent = ‘URL oder Video-ID einfügen – wird automatisch erkannt’;
document.getElementById(‘avHint’).style.color = ‘var(–t3)’;
populatePlDd();
}
document.getElementById(‘ov-’+name).classList.add(‘on’);
},
close(name) { document.getElementById(‘ov-’+name).classList.remove(‘on’); },
closeOutside(ev, name) { if (ev.target.id===‘ov-’+name) this.close(name); },

openNewPlaylist() {
document.getElementById(‘plMEditId’).value = ‘’;
document.getElementById(‘plMName’).value   = ‘’;
document.getElementById(‘plMDesc’).value   = ‘’;
document.getElementById(‘plMEmoji’).value  = ‘🎬’;
document.getElementById(‘plMH’).textContent    = ‘Playlist erstellen’;
document.getElementById(‘plMSave’).textContent = ‘Erstellen’;
App.selColor = PALETTE[0];
renderCP(null);
document.getElementById(‘ov-playlist’).classList.add(‘on’);
},

openEditPlaylist(id) {
const pl = Store.playlist(id);
if (!pl) return;
document.getElementById(‘plMEditId’).value = id;
document.getElementById(‘plMName’).value   = pl.name;
document.getElementById(‘plMDesc’).value   = pl.desc||’’;
document.getElementById(‘plMEmoji’).value  = pl.emoji||‘🎬’;
document.getElementById(‘plMH’).textContent    = ‘Playlist bearbeiten’;
document.getElementById(‘plMSave’).textContent = ‘Speichern’;
App.selColor = pl.color||PALETTE[0];
renderCP(pl.color);
document.getElementById(‘ov-playlist’).classList.add(‘on’);
},

openEditVideo(id) {
const v = Store.video(id);
if (!v) return;
populatePlDd();
document.getElementById(‘avEditId’).value = id;
document.getElementById(‘avUrl’).value    = v.dmId;
document.getElementById(‘avTitle’).value  = v.title;
document.getElementById(‘avDesc’).value   = v.desc||’’;
document.getElementById(‘avEp’).value     = v.ep!=null?v.ep:’’;
document.getElementById(‘avPl’).value     = v.playlistId||’’;
document.getElementById(‘avH’).textContent = ‘Video bearbeiten’;
document.getElementById(‘avHint’).textContent = `ID: ${v.dmId}`;
document.getElementById(‘avHint’).style.color = ‘var(–grn)’;
document.getElementById(‘ov-addVideo’).classList.add(‘on’);
},

openATP(vid) {
App.atpVid = vid;
renderATP();
document.getElementById(‘ov-atp’).classList.add(‘on’);
}
};

function populatePlDd() {
const sel = document.getElementById(‘avPl’);
sel.innerHTML = ‘<option value="">— Keine Playlist —</option>’ +
Store.playlists().map(p=>`<option value="${p.id}">${p.emoji||''} ${p.name}</option>`).join(’’);
if (App.curPl) sel.value = App.curPl;
}

function parseAvUrl() {
const id   = parseId(document.getElementById(‘avUrl’).value);
const hint = document.getElementById(‘avHint’);
if (id) { hint.textContent=`✓ ID: ${id}`; hint.style.color=‘var(–grn)’; }
else    { hint.textContent=‘Ungültige URL oder ID’; hint.style.color=‘var(–red)’; }
}

function saveVideo() {
const editId = document.getElementById(‘avEditId’).value;
const rawUrl = document.getElementById(‘avUrl’).value;
const dmId   = editId ? (Store.video(editId)?.dmId||parseId(rawUrl)) : parseId(rawUrl);
const title  = document.getElementById(‘avTitle’).value.trim();
if (!dmId)  { toast(‘⚠ Ungültige Video-ID’);  return; }
if (!title) { toast(‘⚠ Titel eingeben’);       return; }

const patch = {
dmId, title,
playlistId: document.getElementById(‘avPl’).value || null,
ep:         parseInt(document.getElementById(‘avEp’).value)||null,
desc:       document.getElementById(‘avDesc’).value.trim(),
};

if (editId) { Store.updateVideo(editId, patch); toast(‘✓ Video aktualisiert’); }
else        { Store.addVideo(patch); toast(`✓ „${title}" hinzugefügt`); }

M.close(‘addVideo’);
renderSidebar();
V.refresh();
}

function savePlaylist() {
const editId = document.getElementById(‘plMEditId’).value;
const name   = document.getElementById(‘plMName’).value.trim();
if (!name) { toast(‘⚠ Name eingeben’); return; }

const data = {
name,
desc:  document.getElementById(‘plMDesc’).value.trim(),
color: App.selColor,
emoji: document.getElementById(‘plMEmoji’).value.trim() || ‘🎬’,
};

if (editId) { Store.updatePlaylist(editId, data); toast(‘✓ Playlist aktualisiert’); }
else        { Store.addPlaylist(data); toast(`✓ „${name}" erstellt`); }

M.close(‘playlist’);
renderSidebar();
V.refresh();
}

// ── ADD TO PLAYLIST ────────────────────────────────

function renderATP() {
const v   = Store.video(App.atpVid);
const pls = Store.playlists();
const el  = document.getElementById(‘atpList’);

if (!pls.length) {
el.innerHTML = `<p style="color:var(--t3);font-size:12px;padding:10px">Keine Playlists vorhanden.</p> <button class="btn" onclick="M.close('atp');M.openNewPlaylist()">＋ Playlist erstellen</button>`;
return;
}

el.innerHTML = pls.map(pl => {
const inIt = v?.playlistId === pl.id;
return `<div class="atp ${inIt?'in':''}" onclick="toggleATP('${pl.id}')"> <div class="atp-icon" style="background:${pl.color||'var(--s3)'}">${pl.emoji||'🎬'}</div> <div style="flex:1"> <div style="font-size:12px;font-weight:600">${e(pl.name)}</div> <div style="font-size:10px;color:var(--t3)">${Store.plVideos(pl.id).length} Videos</div> </div> <div style="font-size:16px;color:${inIt?'var(--acc)':'var(--t3)'}">${inIt?'✓':'＋'}</div> </div>`;
}).join(’’);
}

function toggleATP(plId) {
const v = Store.video(App.atpVid);
if (!v) return;
Store.updateVideo(v.id, { playlistId: v.playlistId===plId ? null : plId });
renderATP();
V.refresh();
renderSidebar();
}

// ── COLOR PICKER ───────────────────────────────────

function renderCP(cur) {
App.selColor = cur || PALETTE[0];
document.getElementById(‘cpicker’).innerHTML = PALETTE.map(c =>
`<div class="cs ${c===App.selColor?'on':''}" style="background:${c}" onclick="pickColor('${c}')"></div>`
).join(’’);
}

function pickColor(c) {
App.selColor = c;
document.querySelectorAll(’.cs’).forEach(s =>
s.classList.toggle(‘on’, s.style.background===c || s.style.backgroundColor===c)
);
}

// ── CONTEXT MENU ───────────────────────────────────

function openCtx(ev, vid) {
ev.preventDefault();
App.ctxVid = vid;
const m = document.getElementById(‘ctxMenu’);
m.classList.add(‘on’);
m.style.left = Math.min(ev.clientX, window.innerWidth-180)+‘px’;
m.style.top  = Math.min(ev.clientY, window.innerHeight-160)+‘px’;
}

function ctxDo(action) {
const v = Store.video(App.ctxVid);
if (!v) return;
if (action===‘play’) play(v.id);
if (action===‘atp’)  M.openATP(v.id);
if (action===‘edit’) M.openEditVideo(v.id);
if (action===‘dm’)   window.open(dmLink(v.dmId),’_blank’);
if (action===‘del’) {
if (confirm(`„${v.title}" löschen?`)) {
Store.removeVideo(v.id);
renderSidebar(); V.refresh();
toast(‘Video gelöscht’);
}
}
document.getElementById(‘ctxMenu’).classList.remove(‘on’);
}

document.addEventListener(‘click’, () => document.getElementById(‘ctxMenu’).classList.remove(‘on’));

// ── IMPORT / EXPORT ────────────────────────────────

function doExport() {
const json = Store.exportData();
const blob = new Blob([json], { type: ‘application/json’ });
const url  = URL.createObjectURL(blob);
const a    = Object.assign(document.createElement(‘a’), { href: url, download: ‘dmtube-backup.json’ });
a.click();
URL.revokeObjectURL(url);
toast(‘✓ Export abgeschlossen’);
}

function doImport() {
const file = document.getElementById(‘importFile’).files[0];
if (!file) { toast(‘⚠ Keine Datei ausgewählt’); return; }
const reader = new FileReader();
reader.onload = ev => {
try {
Store.importData(ev.target.result);
M.close(‘importExport’);
renderSidebar();
V.show(‘home’);
toast(‘✓ Import erfolgreich’);
} catch(err) { toast(‘⚠ Ungültige JSON-Datei’); }
};
reader.readAsText(file);
}

// ── SIDEBAR ────────────────────────────────────────

function renderSidebar() {
document.getElementById(‘sbPlaylists’).innerHTML =
Store.playlists().map(pl => ` <div class="sb-pl ${App.curPl===pl.id&&App.curView==='pl'?'on':''}" data-id="${pl.id}" onclick="V.show('pl','${pl.id}')"> <div class="sb-dot" style="background:${pl.color||'var(--t3)'}"></div> ${e(pl.emoji||'')} ${e(pl.name)} <span class="sb-count">${Store.plVideos(pl.id).length}</span> </div>`).join(’’);
}

// ── INIT ───────────────────────────────────────────

Store.load();
renderSidebar();
renderCP(null);
V.show(‘home’);