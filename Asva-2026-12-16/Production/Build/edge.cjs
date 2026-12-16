const f=require('fs'),fd=f.openSync("work/live.rgb",'r');let buf=Buffer.alloc(1918*934*3)
for(let i=71;i<=99;i++){f.readSync(fd,buf,0,buf.length,buf.length*i);let r=[50,180,320,455,575,730,852].map(y=>{let x=1917; for(;x>=0;x--){let k=(y*1918+x)*3;if(buf[k]>190&&buf[k]>buf[k+1]*1.8&&buf[k]>buf[k+2]*1.55)break;}return x});console.log(i,(i/30+4.3).toFixed(3),r.join(' '))}
