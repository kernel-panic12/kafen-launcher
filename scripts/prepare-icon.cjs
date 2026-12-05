const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const SIZE = 256;
const pixels = Buffer.alloc(SIZE * SIZE * 4);
function insideRoundRect(x,y,x0,y0,x1,y1,r) {
  const cx = Math.max(x0+r, Math.min(x1-r, x));
  const cy = Math.max(y0+r, Math.min(y1-r, y));
  return (x-cx)*(x-cx)+(y-cy)*(y-cy) <= r*r;
}
for (let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
  const i=(y*SIZE+x)*4;
  const dx=x-SIZE/2, dy=y-SIZE/2;
  const glow=Math.max(0,1-Math.sqrt(dx*dx+dy*dy)/190);
  let r=17+Math.round(30*glow), g=10+Math.round(12*glow), b=31+Math.round(54*glow), a=0;
  if(insideRoundRect(x,y,5,5,251,251,48)) a=255;
  // Enderman-like silhouette with glowing violet eyes.
  const head=(x>=77&&x<=179&&y>=42&&y<=157);
  const body=(x>=94&&x<=162&&y>=150&&y<=246);
  const arm=((x>=64&&x<=94&&y>=157&&y<=235)||(x>=162&&x<=192&&y>=157&&y<=235));
  if(head||body||arm){r=9;g=7;b=17;}
  if((x>=98&&x<=119&&y>=104&&y<=113)||(x>=137&&x<=158&&y>=104&&y<=113)){r=228;g=87;b=255;}
  // Small K monogram in the lower-right corner.
  const kx=x-187, ky=y-190;
  const k=(kx>=0&&kx<=30&&((kx<7&&ky>=-10&&ky<=35)||(Math.abs(ky-(kx-7)*1.0)<=4)||(Math.abs(ky+(kx-7)*1.0-25)<=4)));
  if(k){r=239;g=218;b=255;}
  pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;pixels[i+3]=a;
}
function crc32(buf){let c=~0;for(const v of buf){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (~c)>>>0;}
function chunk(type,data){const t=Buffer.from(type);const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc]);}
const raw=Buffer.alloc((SIZE*4+1)*SIZE);
for(let y=0;y<SIZE;y++){const row=y*(SIZE*4+1);raw[row]=0;for(let x=0;x<SIZE;x++){const si=(y*SIZE+x)*4,di=row+1+x*4;raw[di]=pixels[si];raw[di+1]=pixels[si+1];raw[di+2]=pixels[si+2];raw[di+3]=pixels[si+3];}}
const ih=Buffer.alloc(13);ih.writeUInt32BE(SIZE,0);ih.writeUInt32BE(SIZE,4);ih[8]=8;ih[9]=6;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ih),chunk("IDAT",zlib.deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
const dib=Buffer.alloc(40);dib.writeUInt32LE(40,0);dib.writeInt32LE(SIZE,4);dib.writeInt32LE(SIZE*2,8);dib.writeUInt16LE(1,12);dib.writeUInt16LE(32,14);dib.writeUInt32LE(0,16);dib.writeUInt32LE(SIZE*SIZE*4,20);
const xor=Buffer.alloc(SIZE*SIZE*4);
for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const si=((SIZE-1-y)*SIZE+x)*4,di=(y*SIZE+x)*4;xor[di]=pixels[si+2];xor[di+1]=pixels[si+1];xor[di+2]=pixels[si];xor[di+3]=pixels[si+3];}
const andMask=Buffer.alloc(SIZE*(SIZE/8));
const image=Buffer.concat([dib,xor,andMask]);
const ihdr=Buffer.alloc(6+16);ihdr.writeUInt16LE(0,0);ihdr.writeUInt16LE(1,2);ihdr.writeUInt16LE(1,4);ihdr[6]=0;ihdr[7]=0;ihdr[8]=0;ihdr[9]=0;ihdr.writeUInt16LE(1,10);ihdr.writeUInt16LE(32,12);ihdr.writeUInt32LE(image.length,14);ihdr.writeUInt32LE(22,18);
const ico=Buffer.concat([ihdr,image]);
const dir=path.join(__dirname,"..","build");fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"icon.ico"),ico);fs.writeFileSync(path.join(dir,"icon.png"),png);
console.log("Generated 256x256 Kafen Launcher PNG and ICO icons.");
