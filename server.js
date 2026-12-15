'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const rooms = new Map();
const ROOM_TTL = 25000;
const MAX_BODY = 16384;
const clean = s => String(s || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40);
function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve,reject)=>{
    let raw=''; req.on('data',c=>{raw+=c;if(raw.length>MAX_BODY){reject(new Error('Request too large'));req.destroy();}});
    req.on('end',()=>{try{resolve(raw?JSON.parse(raw):{});}catch{reject(new Error('Invalid JSON'));}});
    req.on('error',reject);
  });
}
function prune(){const now=Date.now();for(const [id,r] of rooms)if(now-r.lastSeen>ROOM_TTL)rooms.delete(id)}
setInterval(prune,5000).unref();
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type'});return res.end()}
  if(u.pathname==='/api/health')return send(res,200,{ok:true,protocol:1});
  if(u.pathname==='/api/rooms'&&req.method==='GET'){
    prune();return send(res,200,{rooms:[...rooms.values()].filter(r=>r.status==='waiting'&&r.players<r.maxPlayers).map(({lastSeen,ownerToken,...r})=>r)});
  }
  if(u.pathname==='/api/rooms'&&req.method==='POST'){
    try{
      const b=await readBody(req);const peerId=clean(b.peerId);if(!peerId)return send(res,400,{error:'Chybí PeerJS ID'});
      if(rooms.has(peerId))return send(res,409,{error:'Tato místnost už existuje'});
      const ownerToken=String(b.ownerToken||'');if(ownerToken.length<32)return send(res,400,{error:'Neplatný token hostitele'});
      const r={peerId,title:clean(b.title)||'Evropská válka',host:clean(b.host)||'Hostitel',players:1,maxPlayers:2,status:'waiting',protocol:1,ownerToken,createdAt:Date.now(),lastSeen:Date.now()};
      rooms.set(peerId,r);const {ownerToken: hiddenToken,...publicRoom}=r;return send(res,201,{room:publicRoom});
    }catch(e){return send(res,400,{error:e.message})}
  }
  const m=u.pathname.match(/^\/api\/rooms\/([^/]+)(?:\/(ping|state|close))?$/);
  if(m){const id=decodeURIComponent(m[1]),action=m[2],r=rooms.get(id);
    if(!r)return send(res,404,{error:'Místnost už neexistuje'});
    let body={};if(req.method==='POST'&&action==='close')try{body=await readBody(req)}catch{}
    const token=req.headers['x-room-token']||body.ownerToken||'';if(!token||token!==r.ownerToken)return send(res,403,{error:'Pouze hostitel může spravovat tuto místnost'});
    if(req.method==='DELETE'||(req.method==='POST'&&action==='close')){rooms.delete(id);return send(res,200,{ok:true})}
    if(req.method==='POST'&&action==='ping'){r.lastSeen=Date.now();return send(res,200,{ok:true})}
    if(req.method==='POST'&&action==='state'){
      try{const b=await readBody(req);r.players=Math.max(1,Math.min(r.maxPlayers,Number(b.players)||1));r.status=['waiting','full','playing'].includes(b.status)?b.status:'waiting';r.lastSeen=Date.now();return send(res,200,{ok:true})}catch(e){return send(res,400,{error:e.message})}
    }
  }
  if(req.method==='GET'&&(u.pathname==='/'||u.pathname==='/index.html')){
    const file=path.join(ROOT,'index.html');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});return fs.createReadStream(file).pipe(res);
  }
  if(req.method==='GET'&&u.pathname==='/README.md'){res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});return fs.createReadStream(path.join(ROOT,'README.md')).pipe(res)}
  send(res,404,{error:'Not found'});
});
server.listen(PORT,()=>console.log(`Dobyvatel lobby server běží na http://localhost:${PORT}`));
