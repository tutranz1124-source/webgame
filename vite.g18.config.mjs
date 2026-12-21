// Standalone candidate only: no changes to legacy build inputs or published Pages.
import {defineConfig} from 'vite';
function cleanGitCheckText(text){
 return text.replace(/\r\n/g,'\n').replace(/[ \t]+(?=\n)/g,'').replace(/^[ \t]+/gm,m=>m.replace(/\t/g,'  ')).replace(/\n+$/,'\n');
}
const gitCheckCleanAssets={
 name:'git-check-clean-assets',
 generateBundle(_options,bundle){
  for(const item of Object.values(bundle)){
   if(item.type==='chunk'&&typeof item.code==='string')item.code=cleanGitCheckText(item.code);
   else if(item.type==='asset'&&typeof item.source==='string')item.source=cleanGitCheckText(item.source);
  }
 }
};
export default defineConfig({base:'./',plugins:[gitCheckCleanAssets],build:{outDir:'dist-g18',emptyOutDir:true,assetsInlineLimit:0,rollupOptions:{input:{reforged:'bridgebound/g18-reforged-review.html',g21ContentView:'bridgebound/g21-content-view.mjs'},output:{entryFileNames:'assets/[name].js'}}}});
