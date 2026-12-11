const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const files=new Set(['index.html','ui.mjs','format.mjs','storage.mjs']);
const server=http.createServer((req,res)=>{
 const name=(req.url||'').slice(1);if(req.method!=='GET'||req.headers.host!=='127.0.0.1:3000'||!files.has(name)){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; frame-ancestors 'none'"});
 fs.createReadStream(path.join(__dirname,name)).pipe(res);
});
server.listen(3000,'127.0.0.1');
