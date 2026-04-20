// store.js – alle Daten in localStorage
const Store = (() => {
const KEY = ‘dmtube_v3’;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);

const DEFAULT = { playlists: [], videos: [], currentVideoId: null };
let s = { …DEFAULT };

function load() {
try { const r = localStorage.getItem(KEY); if (r) s = { …DEFAULT, …JSON.parse(r) }; }
catch(e) {}
}
function save() {
try { localStorage.setItem(KEY, JSON.stringify(s)); } catch(e) {}
}

// Export/Import
function exportData() { return JSON.stringify(s, null, 2); }
function importData(json) {
const d = JSON.parse(json);
s = { …DEFAULT, …d };
save();
}

// Getters
const get       = () => s;
const playlists = () => s.playlists;
const playlist  = id => s.playlists.find(p => p.id === id);
const video     = id => s.videos.find(v => v.id === id);
const allVideos = () => s.videos;
const plVideos  = pid => s.videos
.filter(v => v.playlistId === pid)
.sort((a,b) => (a.ep||9999)-(b.ep||9999) || a.addedAt - b.addedAt);

// Playlist CRUD
function addPlaylist(data)      { s.playlists.push({ id: uid(), createdAt: Date.now(), …data }); save(); }
function updatePlaylist(id, p)  { const pl = playlist(id); if(pl) Object.assign(pl, p); save(); }
function removePlaylist(id)     { s.playlists = s.playlists.filter(p => p.id !== id); s.videos.forEach(v=>{ if(v.playlistId===id) v.playlistId=null; }); save(); }

// Video CRUD
function addVideo(data)        { s.videos.push({ id: uid(), addedAt: Date.now(), …data }); save(); }
function updateVideo(id, p)    { const v = video(id); if(v) Object.assign(v, p); save(); }
function removeVideo(id)       { s.videos = s.videos.filter(v => v.id !== id); if(s.currentVideoId===id) s.currentVideoId=null; save(); }
function setCurrent(id)        { s.currentVideoId = id; save(); }

// Reorder videos in playlist (drag or manual)
function reorderPlaylist(pid, fromIdx, toIdx) {
const vids = plVideos(pid);
const [moved] = vids.splice(fromIdx, 1);
vids.splice(toIdx, 0, moved);
vids.forEach((v, i) => { const stored = video(v.id); if(stored) stored.ep = i+1; });
save();
}

return { load, save, exportData, importData, get, playlists, playlist, video, allVideos, plVideos,
addPlaylist, updatePlaylist, removePlaylist, addVideo, updateVideo, removeVideo, setCurrent,
reorderPlaylist, uid };
})();