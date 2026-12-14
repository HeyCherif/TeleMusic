const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const result=spawnSync(process.execPath,[path.join(root,'core','node_modules','vite','bin','vite.js'),'build','--config','core/vite.import.config.mjs','--outDir','../mobile/www','--emptyOutDir'],{cwd:root,env:{...process.env,VITE_TELEMUSIC_MOBILE:'1'},stdio:'inherit'});
process.exit(result.status??1);