const sharp=require("C:/Users/csdee/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp");
const fs=require("fs");
const raw=async(p,n)=>{const {data,info}=await p.raw().toBuffer({resolveWithObject:true});fs.writeFileSync("work/"+n+".raw",data);console.log(n,info.width,info.height,info.channels)}
async function build(){
const letter='<svg width="680" height="180" viewBox="0 0 680 180" xmlns="http://www.w3.org/2000/svg"><g fill="#f7f2e7">'+
'<path id="a" fill-rule="evenodd" d="M10 161L25 156L92 12H96L162 156L176 161V165H111V161L129 157L110 115H55L37 156L58 161V165H10ZM60 105H106L83 53Z"/>'+
'<path d="M301 57H295C292 29 275 19 255 19C235 19 223 30 223 45C223 60 234 68 263 79C296 91 310 101 310 126C310 153 283 169 255 169C236 169 223 165 216 162L208 167H204V118H210C213 144 228 162 256 162C274 162 287 152 287 136C287 120 272 112 248 103C215 90 201 77 201 54C201 29 225 12 254 12C270 12 285 16 291 19L298 13H301Z"/>'+
'<path d="M334 17H404V21L385 25L432 129L477 26L455 21V17H506V21L488 26L425 169H420L351 25L334 21Z"/>'+
'<use href="#a" x="493"/></g></svg>';
const sv=Buffer.from(letter.replace('<use href="#a" x="493"/>',letter.match(/<path id="a".*?\/>/)[0].replace('id="a"','transform="translate(493,0)"')));
let devan=await sharp({text:{text:'<span foreground="#efe1c5">अश्व</span>',font:'Nirmala UI 56',fontfile:'C:/Windows/Fonts/Nirmala.ttf',rgba:true}}).png().toBuffer({resolveWithObject:true});
let sub=await sharp({text:{text:'<span foreground="#f1ebdf" letter_spacing="5800">INTERCEPTOR 650</span>',font:'Bahnschrift 25',fontfile:'C:/Windows/Fonts/bahnschrift.ttf',rgba:true}}).png().toBuffer({resolveWithObject:true});
const logo=await sharp({create:{width:760,height:380,channels:4,background:'#00000000'}}).composite([{input:sv,left:40,top:99},{input:devan.data,left:Math.round((760-devan.info.width)/2),top:17},{input:sub.data,left:Math.round((760-sub.info.width)/2),top:312}]).png().toBuffer();
await sharp(logo).flatten({background:'#141618'}).toFile('work/logo-preview.png');await raw(sharp(logo),'logo');
if(process.argv[2]==='title')return;
for(let [src,name,w] of [['05-sr','front',5016],['04-sr','night',2508],['01-sr','parts',5016],['03-sr','motor',5016],['glove','glove'],['avenue','street'],['lane','road'],['track','rider'],['approach','run']]){
let p=sharp("work/"+src+".png");
if(w)p=p.resize({width:w});
if(['rider','run'].includes(name))p=p.ensureAlpha();else p=p.removeAlpha();
await raw(p,name);}
}
build()
