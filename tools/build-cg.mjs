// Monta o pacote da CrazyGames: node tools/build-cg.mjs → dist-cg/ e dist-cg.zip. O site próprio continua usando index.html direto.
import {readFile,writeFile,mkdir,cp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
const raiz=resolve(import.meta.dirname,'..'), saida=join(raiz,'dist-cg'), zip=saida+'.zip';
let html=await readFile(join(raiz,'index.html'),'utf8');
const troca=(de,para)=>{ if(html.split(de).length!==2) throw Error('esperava achar uma vez em index.html: '+de); html=html.replace(de,()=>para); };
troca('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','vendor/three.min.js');
troca('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js','vendor/GLTFLoader.js');
const cred=html.match(/<p id="helpCr">.*?<\/p>/); if(!cred) throw Error('não achei o crédito da bomba em index.html'); troca(cred[0],'');   // o pacote não leva a bomba (gbu32/), então também não leva o crédito nem os links dele
const ini="<script>\n'use strict';", a=html.indexOf(ini), b=html.indexOf('</script>',a);
if(a<0||b<0||html.indexOf('<script>',a+8)>=0) throw Error('não achei o script do jogo em index.html');
const jogo=html.slice(a+'<script>\n'.length,b); html=html.slice(0,a)+'<script src="cg-boot.js">'+html.slice(b);
if(/(src|href)=["']?(https?:)?\/\//.test(html)) throw Error('sobrou endereço externo em index.html');
await rm(saida,{recursive:true,force:true}); await rm(zip,{force:true}); await mkdir(join(saida,'vendor'),{recursive:true});
await writeFile(join(saida,'index.html'),html); await writeFile(join(saida,'game.js'),jogo);
await cp(join(raiz,'tools/cg-boot.js'),join(saida,'cg-boot.js'));
for(const f of ['three.min.js','GLTFLoader.js']) await cp(join(raiz,'tests/vendor',f),join(saida,'vendor',f));
await cp(join(raiz,'f22'),join(saida,'f22'),{recursive:true,filter:f=>!f.endsWith('.DS_Store')});
execFileSync('/usr/bin/zip',['-qr','-X',zip,'.'],{cwd:saida});
console.log('pronto: '+zip);
