import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url)),project=path.dirname(root);
export default defineConfig({
 root,publicDir:path.join(project,'public'),base:'/',
 resolve:{alias:[{find:'next/image',replacement:path.join(root,'image.jsx')},{find:'next/dynamic',replacement:path.join(root,'dynamic.jsx')},{find:'@',replacement:project}],dedupe:['react','react-dom']},
 esbuild:{jsx:'automatic'},
 plugins:[{name:'core-local-only',enforce:'pre',transform(code,id){
  if(!id.replaceAll('\\','/').endsWith('/components/TeleMusicApp.tsx'))return null;
  const anchor='const networkAllowed=libraryHydrated&&connected&&!settings.offlineMode;';
  if(!code.includes(anchor))throw Error('Local-only guard missing');
  return code.replace(anchor,'const networkAllowed=false;');
 }}],
 build:{outDir:'dist',emptyOutDir:true,target:'chrome120',sourcemap:false,reportCompressedSize:false},
});
