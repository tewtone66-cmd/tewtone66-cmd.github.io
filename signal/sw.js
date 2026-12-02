var S = {};
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('message', function(e){
  var m = e.data;
  if(m.t === 'init'){ S[m.id] = {size:m.size, type:m.type, parts:[], got:0, w:[]}; }
  else if(m.t === 'chunk'){
    var s = S[m.id]; if(!s) return;
    var u = new Uint8Array(m.buf);
    s.parts.push({off:s.got, u:u}); s.got += u.length;
    var w = s.w; s.w = []; w.forEach(function(f){ f(); });
  }
  else if(m.t === 'drop'){
    var d = S[m.id]; delete S[m.id];
    if(d){ d.w.forEach(function(f){ f(); }); }
  }
});
function slice(s, a, b){
  var out = new Uint8Array(b - a);
  for(var i = 0; i < s.parts.length; i++){
    var p = s.parts[i], ps = p.off, pe = p.off + p.u.length;
    if(pe <= a) continue;
    if(ps >= b) break;
    var from = Math.max(a, ps), to = Math.min(b, pe);
    out.set(p.u.subarray(from - ps, to - ps), from - a);
  }
  return out;
}
self.addEventListener('fetch', function(e){
  var u = new URL(e.request.url);
  if(u.pathname.indexOf('/stream/') !== 0) return;
  var id = u.pathname.slice(8);
  var s = S[id];
  if(!s){ e.respondWith(new Response('', {status:404})); return; }
  e.respondWith((async function(){
    var r = e.request.headers.get('range');
    var st = 0, en = s.size - 1;
    if(r){
      var m = /bytes=(\d+)-(\d*)/.exec(r);
      if(m){ st = +m[1]; if(m[2]) en = Math.min(+m[2], s.size - 1); }
    }
    if(st >= s.size) return new Response('', {status:416, headers:{'Content-Range':'bytes */' + s.size}});
    while(s.got <= st){
      if(!S[id]) return new Response('', {status:404});
      await new Promise(function(res){ s.w.push(res); });
    }
    var end = Math.min(en, s.got - 1, st + 8388608 - 1);
    var body = slice(s, st, end + 1);
    return new Response(body, {status:206, headers:{
      'Content-Type': s.type,
      'Content-Range': 'bytes ' + st + '-' + end + '/' + s.size,
      'Content-Length': String(body.length),
      'Accept-Ranges': 'bytes'
    }});
  })());
});
