/* chars.js — 노위스키 바텐더 3명: 하나로 이어진 매끄러운 몸 (거리장 + 서피스넷)
   원통·구를 이어붙이지 않고, 몸·옷·머리·신발을 '연속된 하나의 표면'으로 만들어 부드럽게 이어져요.
   관절 단위(다리·정강이·팔·팔뚝·머리)로 나눠서 기존 animChar 가 그대로 움직여요.
   makeCharFigure({fig:'jinsu'|'dana'|'rebecca'}) → {group, parts, hip} */
(function(){
const T=THREE, PI=Math.PI;
const RX=.205, RY=.225, RZ=.215;               // 머리 반지름

/* ───────── 거리장(SDF) 도구 ───────── */
const sm=(a,b,k)=>{ const h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*.25; };   // 부드러운 합치기
const smx=(a,b,k)=>-sm(-a,-b,k);                                                                 // 부드러운 교차
const sph=(x,y,z,cx,cy,cz,r)=>Math.hypot(x-cx,y-cy,z-cz)-r;
const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>(Math.hypot((x-cx)/rx,(y-cy)/ry,(z-cz)/rz)-1)*Math.min(rx,ry,rz);
const cap=(x,y,z,ax,ay,az,bx,by,bz,r1,r2)=>{ const px=x-ax,py=y-ay,pz=z-az,qx=bx-ax,qy=by-ay,qz=bz-az; let t=(px*qx+py*qy+pz*qz)/(qx*qx+qy*qy+qz*qz); t=t<0?0:t>1?1:t; return Math.hypot(px-qx*t,py-qy*t,pz-qz*t)-(r1+(r2-r1)*t); };
const rbx=(x,y,z,cx,cy,cz,hx,hy,hz,r)=>{ const qx=Math.abs(x-cx)-hx+r,qy=Math.abs(y-cy)-hy+r,qz=Math.abs(z-cz)-hz+r; return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-r; };
const yMin=(d,y,y0,k)=>smx(d,y0-y,k);          // y ≥ y0 만 남김
const yMax=(d,y,y1,k)=>smx(d,y-y1,k);          // y ≤ y1 만 남김
const fold=(x,y,z,a)=>a*(Math.sin(x*15+y*6)+Math.sin(y*19-z*13+1.7)*.7+Math.sin(z*17+x*8-.6)*.5)/2.2;   // 부드러운 옷 주름
function chain(x,y,z,pts,r0,r1){ let d=1e9; const n=pts.length-1; for(let i=0;i<n;i++){ const a=pts[i],b=pts[i+1]; d=Math.min(d,cap(x,y,z,a[0],a[1],a[2],b[0],b[1],b[2],r0+(r1-r0)*i/n,r0+(r1-r0)*(i+1)/n)); } return d; }
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const sstep=(a,b,v)=>{ const t=clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); };

/* ───────── 서피스넷: 거리장 → 매끈한 삼각형 메시 (기울기로 만든 부드러운 법선) ───────── */
const E12=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]], CO=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
function surfaceNets(f,mn,mx,h,colFn){
  const nx=Math.ceil((mx[0]-mn[0])/h)+2, ny=Math.ceil((mx[1]-mn[1])/h)+2, nz=Math.ceil((mx[2]-mn[2])/h)+2, D=new Float32Array(nx*ny*nz), B=6, BIG=1e3;
  for(let bz=0;bz<nz;bz+=B) for(let by=0;by<ny;by+=B) for(let bx=0;bx<nx;bx+=B){
    const ex=Math.min(bx+B,nx)-1, ey=Math.min(by+B,ny)-1, ez=Math.min(bz+B,nz)-1;
    const cx=mn[0]+(bx+ex)*.5*h, cy=mn[1]+(by+ey)*.5*h, cz=mn[2]+(bz+ez)*.5*h, rad=Math.hypot(ex-bx,ey-by,ez-bz)*.5*h*1.6+h;
    const dc=f(cx,cy,cz), far=Math.abs(dc)>rad;
    for(let z=bz;z<=ez;z++) for(let y=by;y<=ey;y++){ let i=bx+nx*(y+ny*z); for(let x=bx;x<=ex;x++,i++) D[i]=far?(dc>0?BIG:-BIG):f(mn[0]+x*h,mn[1]+y*h,mn[2]+z*h); } }
  const cX=nx-1, cY=ny-1, cZ=nz-1, vid=new Int32Array(cX*cY*cZ).fill(-1), pos=[], d8=new Float32Array(8);
  for(let z=0;z<cZ;z++) for(let y=0;y<cY;y++) for(let x=0;x<cX;x++){
    const i0=x+nx*(y+ny*z); let mask=0;
    for(let k=0;k<8;k++){ const v=D[i0+CO[k][0]+nx*(CO[k][1]+ny*CO[k][2])]; d8[k]=v; if(v<0) mask|=1<<k; }
    if(mask===0||mask===255) continue;
    let sx=0,sy=0,sz=0,c=0;
    for(let e=0;e<12;e++){ const a=E12[e][0], b=E12[e][1]; if(((mask>>a)&1)===((mask>>b)&1)) continue; const t=d8[a]/(d8[a]-d8[b]); sx+=CO[a][0]+t*(CO[b][0]-CO[a][0]); sy+=CO[a][1]+t*(CO[b][1]-CO[a][1]); sz+=CO[a][2]+t*(CO[b][2]-CO[a][2]); c++; }
    vid[x+cX*(y+cY*z)]=pos.length/3; pos.push(mn[0]+(x+sx/c)*h,mn[1]+(y+sy/c)*h,mn[2]+(z+sz/c)*h); }
  const idx=[], cell=(x,y,z)=>vid[x+cX*(y+cY*z)];
  const quad=(q,s0)=>{ if(q[0]<0||q[1]<0||q[2]<0||q[3]<0) return; if(s0) idx.push(q[0],q[1],q[2],q[0],q[2],q[3]); else idx.push(q[0],q[2],q[1],q[0],q[3],q[2]); };
  for(let z=1;z<nz-1;z++) for(let y=1;y<ny-1;y++) for(let x=1;x<nx-1;x++){
    const i0=x+nx*(y+ny*z), s0=D[i0]<0;
    if(s0!==(D[i0+1]<0)) quad([cell(x,y-1,z-1),cell(x,y,z-1),cell(x,y,z),cell(x,y-1,z)],s0);
    if(s0!==(D[i0+nx]<0)) quad([cell(x-1,y,z-1),cell(x-1,y,z),cell(x,y,z),cell(x,y,z-1)],s0);
    if(s0!==(D[i0+nx*ny]<0)) quad([cell(x-1,y-1,z),cell(x,y-1,z),cell(x,y,z),cell(x-1,y,z)],s0); }
  const n=pos.length/3, nor=new Float32Array(n*3), col=colFn?new Float32Array(n*3):null, e=h*.8;
  for(let i=0;i<n;i++){ const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
    const gx=f(x+e,y,z)-f(x-e,y,z), gy=f(x,y+e,z)-f(x,y-e,z), gz=f(x,y,z+e)-f(x,y,z-e), l=Math.hypot(gx,gy,gz)||1; nor[i*3]=gx/l; nor[i*3+1]=gy/l; nor[i*3+2]=gz/l;
    if(col){ const c=colFn(x,y,z,gx/l,gy/l,gz/l); col[i*3]=c[0]; col[i*3+1]=c[1]; col[i*3+2]=c[2]; } }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new T.BufferAttribute(nor,3)); if(col) g.setAttribute('color',new T.BufferAttribute(col,3)); g.setIndex(idx); return g; }

/* ───────── 재료 · 색 ───────── */
const rgb=h=>{ const c=new T.Color(h); return [c.r,c.g,c.b]; };
const mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const shade=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const MAT={
  skin:()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:0}),
  cloth:()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0}),
  hair:()=>new T.MeshPhysicalMaterial({vertexColors:true,roughness:.38,metalness:.04,clearcoat:.5,clearcoatRoughness:.3}),
  leather:()=>new T.MeshPhysicalMaterial({vertexColors:true,roughness:.42,metalness:0,clearcoat:.35,clearcoatRoughness:.35}),
  rubber:()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:0})
};
const V=(x,y,z)=>new T.Vector3(x,y,z);
function prim(par,geo,color,o,x,y,z){ o=o||{}; const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:o.r==null?.6:o.r,metalness:o.m||0})); m.position.set(x||0,y||0,z||0); m.castShadow=true; par.add(m); return m; }
function tube(pts,r0,r1,rad){ rad=rad||5; const n=pts.length,pos=[],idx=[]; const t=new T.Vector3(),nx=new T.Vector3(),by=new T.Vector3(),ref=new T.Vector3();
  for(let i=0;i<n;i++){ t.copy(pts[Math.min(n-1,i+1)]).sub(pts[Math.max(0,i-1)]).normalize(); ref.set(0,1,0); if(Math.abs(t.y)>.92) ref.set(1,0,0); nx.crossVectors(t,ref).normalize(); by.crossVectors(t,nx); const r=r0+(r1-r0)*(i/(n-1));
    for(let k=0;k<rad;k++){ const a=k/rad*6.2832,c=Math.cos(a)*r,s=Math.sin(a)*r; pos.push(pts[i].x+nx.x*c+by.x*s,pts[i].y+nx.y*c+by.y*s,pts[i].z+nx.z*c+by.z*s); } }
  for(let i=0;i<n-1;i++) for(let k=0;k<rad;k++){ const a=i*rad+k,b=i*rad+(k+1)%rad,c=(i+1)*rad+k,d=(i+1)*rad+(k+1)%rad; idx.push(a,c,b,b,c,d); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function irisTex(c1,c2){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
  const gr=g.createRadialGradient(64,70,6,64,64,60); gr.addColorStop(0,'#0b0605'); gr.addColorStop(.3,c1); gr.addColorStop(.82,c2); gr.addColorStop(1,'#0a0605'); g.fillStyle=gr; g.beginPath(); g.arc(64,64,62,0,6.3); g.fill();
  const lg=g.createLinearGradient(0,64,0,128); lg.addColorStop(0,'rgba(255,255,255,0)'); lg.addColorStop(1,'rgba(255,225,185,.55)'); g.fillStyle=lg; g.beginPath(); g.arc(64,64,56,0,6.3); g.fill();
  g.fillStyle='#0b0605'; g.beginPath(); g.ellipse(64,62,19,23,0,0,6.3); g.fill();
  g.strokeStyle='rgba(255,255,255,.13)'; g.lineWidth=1.5; for(let i=0;i<30;i++){ const a=i/30*6.283; g.beginPath(); g.moveTo(64+Math.cos(a)*24,64+Math.sin(a)*24); g.lineTo(64+Math.cos(a)*52,64+Math.sin(a)*52); g.stroke(); }
  return new T.CanvasTexture(c); }

/* ───────── 인물 설정 ───────── */
const SPEC={
  jinsu:{male:true,scale:1.1,skin:'#e8bd96',hair:'#17110f',hl:'#46342b',eye:['#6b4a32','#2a1a12'],lip:'#9a6a58',
    shirt:'#9d978c',pants:'#2b2725',apron:'#2e2825',boots:'#1d1816',sole:'#0e0c0b'},
  dana:{male:false,scale:.96,skin:'#efcbab',hair:'#1a1311',hl:'#4b3931',eye:['#5a3e2e','#20140e'],lip:'#c25e5a',
    shirt:'#f4f0e9',dress:'#2c2826',tights:'#3b3331',boots:'#1d1816',sole:'#0e0c0b'},
  rebecca:{male:false,scale:.96,skin:'#edc6a5',hair:'#241a14',hl:'#53413a',eye:['#6a4a34','#26170f'],lip:'#bf685c',
    shirt:'#cebd9f',apron:'#a8692e',pants:'#ece7dd',shoe:'#f2eee5',sole:'#f5f2ea',stripe:'#c8402e'}
};

/* ───────── 미리 구워 둔 모델(models/fig_*.bin) 읽기/쓰기: 있으면 즉시 나타나요 ───────── */
function hashStr(s){ let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
function srcHash(){ return hashStr(JSON.stringify(SPEC)+surfaceNets.toString()+makeCharFigure.toString()); }
function packFig(geos){ const parts=[], pad=n=>(4-(n%4))%4; let total=12;
  const recs=geos.map(g=>{ const nV=g.attributes.position.count, nI=g.index.count, u16=nV<65536;
    const nor=new Int8Array(nV*3), col=new Uint8Array(nV*3), nA=g.attributes.normal.array, cA=g.attributes.color.array;
    for(let i=0;i<nV*3;i++){ nor[i]=Math.round(nA[i]*127); col[i]=Math.round(clamp(cA[i],0,1)*255); }
    const idx=u16?new Uint16Array(g.index.array):new Uint32Array(g.index.array), size=8+nV*12+nV*3+pad(nV*3)+nV*3+pad(nV*3)+idx.byteLength+pad(idx.byteLength); total+=size; return {g,nV,nI,u16,nor,col,idx}; });
  const buf=new ArrayBuffer(total), dv=new DataView(buf); dv.setUint32(0,0x46474946,true); dv.setUint32(4,srcHash(),true); dv.setUint32(8,geos.length,true); let o=12;
  recs.forEach(r=>{ dv.setUint32(o,r.nV,true); dv.setUint32(o+4,(r.nI|(r.u16?0x80000000:0))>>>0,true); o+=8; new Float32Array(buf,o,r.nV*3).set(r.g.attributes.position.array); o+=r.nV*12;
    new Int8Array(buf,o,r.nV*3).set(r.nor); o+=r.nV*3+pad(r.nV*3); new Uint8Array(buf,o,r.nV*3).set(r.col); o+=r.nV*3+pad(r.nV*3);
    new Uint8Array(buf,o,r.idx.byteLength).set(new Uint8Array(r.idx.buffer,r.idx.byteOffset,r.idx.byteLength)); o+=r.idx.byteLength+pad(r.idx.byteLength); });
  return buf; }
function unpackFig(buf){ const dv=new DataView(buf); if(dv.getUint32(0,true)!==0x46474946||dv.getUint32(4,true)!==srcHash()) return null; const n=dv.getUint32(8,true), out=[], pad=k=>(4-(k%4))%4; let o=12;
  for(let k=0;k<n;k++){ const nV=dv.getUint32(o,true), w=dv.getUint32(o+4,true), u16=(w&0x80000000)!==0, nI=w&0x7fffffff; o+=8;
    const pos=new Float32Array(buf.slice(o,o+nV*12)); o+=nV*12; const nor=new Int8Array(buf.slice(o,o+nV*3)); o+=nV*3+pad(nV*3); const col=new Uint8Array(buf.slice(o,o+nV*3)); o+=nV*3+pad(nV*3);
    const bytes=nI*(u16?2:4), ib=buf.slice(o,o+bytes), idx=u16?new Uint16Array(ib):new Uint32Array(ib); o+=bytes+pad(bytes);
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('normal',new T.BufferAttribute(nor,3,true)); g.setAttribute('color',new T.BufferAttribute(col,3,true)); g.setIndex(new T.BufferAttribute(idx,1)); out.push(g); }
  return out; }
const FIGCACHE={};
function getFigData(id){ if(id in FIGCACHE) return FIGCACHE[id]; FIGCACHE[id]=null;
  try{ const x=new XMLHttpRequest(); x.open('GET','models/fig_'+id+'.bin?v=8',false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(null);
    if(x.status===200&&x.responseText.length>100){ const s=x.responseText, u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i)&255; FIGCACHE[id]=unpackFig(u.buffer); } }catch(e){}
  return FIGCACHE[id]; }
window.packFig=packFig;
/* ───────── 옷 도안 그림(img/bt_sheet.webp)을 잘라 몸의 앞·뒤에 입히기 ───────── */
let SHEET=null;
function sheetTex(){
  if(SHEET) return SHEET;
  const img=new Image(), waits=[];
  /* 조각 하나를 잘라 흰 배경을 옷 색으로 메운 뒤 텍스처로 (좌표는 원본 1536 기준) */
  const piece=(x0,y0,x1,y1)=>{ const W=x1-x0, H=y1-y0, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); g.fillStyle='#4a3a30'; g.fillRect(0,0,W,H);
    const t=new T.CanvasTexture(c); t.anisotropy=8; t.__keep=true; t.userData={x0,y0,x1,y1};
    waits.push(()=>{ const k=img.naturalWidth/1536; g.clearRect(0,0,W,H); g.drawImage(img,x0*k,y0*k,W*k,H*k,0,0,W,H);
    const d=g.getImageData(0,0,W,H), a=d.data, bg=new Uint8Array(W*H), st=[]; const white=i=>a[i*4+3]<235||(a[i*4]>246&&a[i*4+1]>246&&a[i*4+2]>246);
    for(let x=0;x<W;x++){ st.push(x,(H-1)*W+x); } for(let y=0;y<H;y++){ st.push(y*W,y*W+W-1); }
    while(st.length){ const i=st.pop(); if(bg[i]||!white(i)) continue; bg[i]=1; const x=i%W; if(x>0) st.push(i-1); if(x<W-1) st.push(i+1); if(i>=W) st.push(i-W); if(i<W*(H-1)) st.push(i+W); }
    /* 가장자리 2px 은 흐린 테두리라 배경으로 취급 */
    for(let n=0;n<6;n++){ const add=[]; for(let i=W;i<W*H-W;i++) if(!bg[i]&&(bg[i-1]||bg[i+1]||bg[i-W]||bg[i+W])) add.push(i); add.forEach(i=>bg[i]=1); }
    const copy=(i,j)=>{ a[i*4]=a[j*4]; a[i*4+1]=a[j*4+1]; a[i*4+2]=a[j*4+2]; };
    const has=new Uint8Array(H);
    for(let y=0;y<H;y++){ let last=-1; const L=new Int32Array(W).fill(-1); for(let x=0;x<W;x++){ if(!bg[y*W+x]){ last=x; has[y]=1; } L[x]=last; } last=-1; for(let x=W-1;x>=0;x--){ if(!bg[y*W+x]){ last=x; continue; } const l=L[x], pick=l<0?last:(last<0?l:(x-l<=last-x?l:last)); if(pick>=0) copy(y*W+x,y*W+pick); } }
    for(let y=0;y<H;y++){ if(has[y]) continue; let q=-1; for(let e=1;e<H&&q<0;e++){ if(y-e>=0&&has[y-e]) q=y-e; else if(y+e<H&&has[y+e]) q=y+e; } if(q>=0) for(let x=0;x<W;x++) copy(y*W+x,q*W+x); }
    for(let i=0;i<W*H;i++) a[i*4+3]=255;
    g.putImageData(d,0,0); t.needsUpdate=true; }); return t; };
  SHEET={
    jinsu:{F:piece(28,27,305,502),B:piece(318,36,542,390),P:piece(42,512,298,942),S:piece(58,140,84,205),C:piece(48,222,86,248),A:piece(78,330,128,400),L:piece(95,720,140,800)},
    dana:{F:piece(563,48,812,394),B:piece(824,52,1022,380),P:piece(640,418,782,774),S:piece(600,68,620,104),A:piece(610,290,660,370),L:piece(664,520,682,600)},
    rebecca:{F:piece(1052,40,1297,418),B:piece(1290,42,1494,402),P:piece(1066,420,1342,806),S:piece(1070,108,1090,160),C:piece(1070,140,1090,168),A:piece(1068,290,1120,385),L:piece(1100,620,1150,720)}
  };
  img.onload=()=>waits.forEach(f=>f()); img.src='img/bt_sheet.webp';
  return SHEET; }
function wearSheet(root,P,id){
  const G=P.G, S=sheetTex()[id];
  const mat=t=>new T.MeshStandardMaterial({map:t,roughness:.92,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.2,side:T.DoubleSide});
  const M={}; for(const n in S) M[n]=mat(S[n]);
  const spec={jinsu:{skin:'#e8bd96',pants:'#2b2725'},dana:{skin:'#efcbab',tights:'#3b3331'},rebecca:{skin:'#edc6a5',pants:'#ece7dd'}}[id];
  root.updateMatrixWorld(true); const inv=G.matrixWorld.clone().invert();
  const under=(m,a)=>{ let n=m; while(n){ if(n===a) return true; n=n.parent; } return false; };
  const list=[]; G.traverse(m=>{ if(m.isMesh&&!under(m,P.head)) list.push(m); });
  const near=(col,hex,tol)=>{ const h=new T.Color(hex); return Math.abs(col[0]-h.r)+Math.abs(col[1]-h.g)+Math.abs(col[2]-h.b)<tol; };
  const lerp=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t));
  /* 그림 속 좌표 (원본 1536 기준) */
  const torsoUV={
    jinsu:(x,y,back)=>back?[428-x*285, 250+(1.78-y)*262]:[165+x*300, 248+(1.78-y)*263],
    dana:(x,y,back)=>back?[923-x*250, 210+(1.765-y)*222]:[688+x*275, 210+(1.765-y)*222],
    rebecca:(x,y,back)=>back?[1392-x*255, 210+(1.78-y)*232]:[lerp(1168,1150,(1.9-y)/.4)+x*(y<1.75?262:290), 226+(1.78-y)*236] }[id];
  const legUV={
    jinsu:(lx,y,s)=>[170+s*lerp(46,74,(1.45-y)/1.2)+lx*330, 535+(1.45-y)*345],
    dana:(lx,y,s)=>[711+s*34+lx*230, 432+(1.45-y)*240],
    rebecca:(lx,y,s)=>[1199+s*lerp(34,76,(1.45-y)/1.2)+lx*300, 428+(1.45-y)*296] }[id];
  list.forEach(m=>{ const g0=m.geometry, ca=g0.attributes.color; let col=null;
    if(ca){ col=[0,0,0]; const n=Math.min(ca.count,200), st=Math.max(1,Math.floor(ca.count/n)); let cnt=0; for(let i=0;i<ca.count;i+=st){ col[0]+=ca.getX(i); col[1]+=ca.getY(i); col[2]+=ca.getZ(i); cnt++; } col=col.map(v=>v/cnt); if(Math.max(...col)>1.5) col=col.map(v=>v/255); }
    const arm=under(m,P.armL)?P.armL:(under(m,P.armR)?P.armR:null), leg=under(m,P.legL)?P.legL:(under(m,P.legR)?P.legR:null);
    if(!col){ if(!arm&&!leg&&id!=='rebecca') m.visible=false; if(!arm&&!leg&&id==='rebecca'&&m.material.color&&m.material.color.getHexString()==='a07a38') m.visible=false; if(!arm&&!leg&&id==='rebecca'&&m.material.color&&m.material.color.getHexString()===new T.Color('#a8692e').getHexString()) m.visible=false; return; }   /* 그림에 이미 있는 끈·버클·수건은 숨김 */
    if(near(col,spec.skin,.16)) return;
    const toG=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);
    let mode='torso';
    if(arm){ if(id==='dana') return; mode='arm'; }
    else if(leg){ const bb=new T.Box3().setFromBufferAttribute(g0.attributes.position).applyMatrix4(toG); if(bb.min.y<.12||(!near(col,spec.pants||spec.tights,.3))) return; mode='leg'; }
    else if(spec.pants&&id==='jinsu'&&near(col,spec.pants,.09)) mode='hip';
    const g=g0.index?g0.toNonIndexed():g0.clone(), p=g.attributes.position, uv=new Float32Array(p.count*2), v=[new T.Vector3(),new T.Vector3(),new T.Vector3()], nrm=new T.Vector3(), e=new T.Vector3();
    g.clearGroups(); const s=leg?(leg===P.legL?-1:1):(arm===P.armL?-1:1);
    const isFore=arm&&under(m,arm.userData.el); const front=[], rear=[], side=[], flank=[], legside=[];
    for(let i=0;i<p.count;i+=3){ for(let j=0;j<3;j++) v[j].fromBufferAttribute(p,i+j).applyMatrix4(toG);
      nrm.subVectors(v[1],v[0]).cross(e.subVectors(v[2],v[0])); const back=mode!=='leg'&&mode!=='arm'&&mode!=='hip'&&nrm.z<0; const sh=mode==='torso'&&(v[0].y+v[1].y+v[2].y)/3>2.08&&Math.abs(v[0].x+v[1].x+v[2].x)/3>.235;
      for(let j=0;j<3;j++){ let t, q;
        if(mode==='torso'){ t=back?S.B:S.F; q=torsoUV(v[j].y>2.05?Math.max(-.24,Math.min(.24,v[j].x)):(id==='rebecca'&&v[j].y<1.8?Math.max(-.27,Math.min(.27,v[j].x)):v[j].x),v[j].y,back); q[1]=Math.max(q[1],t.userData.y0+34); }
        else if(mode==='hip'){ t=S.P; q=legUV(v[j].x-.15*Math.sign(v[j].x||1),Math.min(1.5,v[j].y),Math.sign(v[j].x||1)); }
        else if(mode==='leg'){ t=S.P; q=legUV(v[j].x-s*.15,v[j].y,s); }
        else { t=isFore?S.C:S.S; const u=t.userData, lp=new T.Vector3().fromBufferAttribute(p,i+j), yy=isFore?(-lp.y)/.17:(-lp.y)/.54; q=[(u.x0+u.x1)/2+lp.x*(u.x1-u.x0)*5.5, lerp(u.y0+2,u.y1-2,yy)]; }
        const u=t.userData; uv[(i+j)*2]=Math.max(0,Math.min(1,(q[0]-u.x0)/(u.x1-u.x0))); uv[(i+j)*2+1]=1-Math.max(0,Math.min(1,(q[1]-u.y0)/(u.y1-u.y0))); }
      const ym=(v[0].y+v[1].y+v[2].y)/3, edge=Math.abs(nrm.x)>Math.abs(nrm.z)*1.3; const fk=mode==='torso'&&ym<2.0&&ym>.95&&(edge||(id==='rebecca'&&Math.abs(v[0].x+v[1].x+v[2].x)/3>.262)); const lg=(mode==='leg'||mode==='hip')&&edge; if(lg){ for(let j=0;j<3;j++){ uv[(i+j)*2]=Math.max(0,Math.min(1,.5+v[j].z*2.6)); const q=v[j].y*1.6; uv[(i+j)*2+1]=Math.abs(q%2-1); } legside.push(i,i+1,i+2); } else if(fk){ for(let j=0;j<3;j++){ uv[(i+j)*2]=.5+v[j].z*1.7; uv[(i+j)*2+1]=Math.max(0,Math.min(1,(v[j].y-.98)/.9)); } flank.push(i,i+1,i+2); } else if(sh){ for(let j=0;j<3;j++){ uv[(i+j)*2]=.5+v[j].z*2; uv[(i+j)*2+1]=Math.max(0,Math.min(1,(v[j].y-2.05)*1.8)); } side.push(i,i+1,i+2); } else (back?rear:front).push(i,i+1,i+2); }
    g.setAttribute('uv',new T.BufferAttribute(uv,2)); g.deleteAttribute('color'); g.setIndex(front.concat(rear,side,flank,legside));
    g.addGroup(0,front.length,0); g.addGroup(front.length,rear.length,1); g.addGroup(front.length+rear.length,side.length,2); g.addGroup(front.length+rear.length+side.length,flank.length,3); g.addGroup(front.length+rear.length+side.length+flank.length,legside.length,4);
    const mf=mode==='torso'?M.F:(mode==='arm'?(isFore?M.C:M.S):M.P), mb=mode==='torso'?M.B:mf;
    m.geometry=g; m.material=[mf,mb,M.S||mf,M.A||mf,M.L||mf]; m.children.forEach(ch=>ch.visible=false); });
  if(id==='dana') lipNeck(G,P,list);
  /* 팔을 살짝 벌려 앞치마 밖으로: 걷기·일하는 동작 위에 더해져요 */
  const spread={jinsu:.17,dana:.15,rebecca:.23}[id];
  const B={jinsu:{n:7,leg:1,lw:1,arm:[1.06,1]},dana:{n:6.47,leg:1,lw:1.1,arm:[1.14,.94]},rebecca:{n:6,leg:.96,lw:1.05,arm:[1.09,.98]}}[id];
  [[P.armL,-1],[P.armR,1]].forEach(([a,s])=>{ const w=new T.Group(); w.rotation.z=s*spread; w.scale.set(B.arm[0],B.arm[1],B.arm[0]); [...a.children].forEach(ch=>w.add(ch)); a.add(w); });
  /* 등신 맞추기: 턱 높이(2.638)를 기준으로 머리 크기 = 턱까지 높이 / (머리통 .464 × (등신-1)) */
  const LEG=B.leg, drop=1.45*(1-LEG)*G.scale.y, chin=2.638, hs=(chin-1.45*(1-LEG))/(.464*(B.n-1));
  [P.legL,P.legR].forEach(l=>l.scale.set(B.lw,LEG,B.lw*.96));
  P.head.scale.setScalar(hs); P.head.position.y=chin+.235*hs;
  P.legK=LEG; P.topY=(chin+.464*hs)*G.scale.y-drop;
  const low=new T.Group(); low.position.y=-drop; [...root.children].forEach(ch=>low.add(ch)); root.add(low); }
/* ───────── 그림 얼굴: 캔버스에 눈·눈썹·볼터치·입을 그려 얼굴 앞면에 입힘 ───────── */
const FACES={};
function faceTex(id){
  if(FACES[id]) return FACES[id];
  const c=document.createElement('canvas'); c.width=c.height=1024; const g=c.getContext('2d'), male=id==='jinsu', TAU=Math.PI*2;
  const X=x=>(x+.22)/.44*1024, Y=y=>(.2-y)/.44*1024;
  const oval=(x,y,rx,ry)=>{ g.beginPath(); g.ellipse(x,y,rx,ry,0,0,TAU); };
  const soft=(x,y,r,col)=>{ const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,col); gr.addColorStop(1,col.replace(/[\d.]+\)$/,'0)')); g.fillStyle=gr; oval(x,y,r,r); g.fill(); };
  for(const s of [-1,1]){
    soft(X(s*.128),Y(-.112),92,male?'rgba(226,120,100,.30)':'rgba(236,110,104,.55)');
    g.strokeStyle='rgba(190,80,70,.35)'; g.lineWidth=5; g.lineCap='round'; for(let k=-1;k<=1;k++){ g.beginPath(); g.moveTo(X(s*.128)+k*26+9,Y(-.112)-13); g.lineTo(X(s*.128)+k*26-9,Y(-.112)+13); g.stroke(); }
    const E={jinsu:[-.03,80,60],dana:[-.036,92,88],rebecca:[-.036,92,88]}[id], cx=X(s*.093), cy=Y(E[0]), w=E[1], h=E[2];
    g.save(); g.translate(cx,cy); g.scale(s,1);                      /* +x 가 얼굴 바깥쪽 */
    const eye=()=>{ g.beginPath(); g.moveTo(-w,-h*.12); g.bezierCurveTo(-w*.82,-h*1.02,w*.55,-h*1.12,w*1.04,-h*.42); g.bezierCurveTo(w*1.0,h*.62,w*.45,h*.98,-w*.1,h*.96); g.bezierCurveTo(-w*.72,h*.92,-w*.98,h*.46,-w,-h*.12); g.closePath(); };
    eye(); g.fillStyle='#fbf6f1'; g.fill(); g.save(); eye(); g.clip();
    const ir=g.createLinearGradient(0,-h,0,h); ir.addColorStop(0,'#120806'); ir.addColorStop(.45,'#2c150d'); ir.addColorStop(1,male?'#6e4128':'#8a5030');
    g.fillStyle=ir; oval(-w*.02,h*.06,w*.72,h*.98); g.fill(); g.strokeStyle='#1a0b07'; g.lineWidth=9; g.stroke();
    g.fillStyle='#0c0504'; oval(-w*.02,h*.02,w*.34,h*.46); g.fill();
    g.fillStyle='rgba(214,140,92,.55)'; oval(-w*.02,h*.66,w*.42,h*.17); g.fill();
    g.fillStyle='rgba(70,34,30,.3)'; g.fillRect(-w*1.2,-h*1.2,w*2.4,h*.62);
    g.restore();
    g.fillStyle='#fff'; oval(-s*w*.24,-h*.36,w*.23,h*.2); g.fill(); oval(s*w*.26,h*.36,w*.1,h*.085); g.fill();
    g.strokeStyle='#1c0e0a'; g.lineCap='round'; g.lineJoin='round';
    g.lineWidth=male?22:26; g.beginPath(); g.moveTo(-w*1.02,-h*.14); g.bezierCurveTo(-w*.82,-h*1.04,w*.55,-h*1.14,w*1.08,-h*.42); g.stroke();
    if(!male){ g.lineWidth=13; [[w*1.02,-h*.46,w*1.3,-h*.66],[w*.9,-h*.66,w*1.12,-h*.94]].forEach(l=>{ g.beginPath(); g.moveTo(l[0],l[1]); g.lineTo(l[2],l[3]); g.stroke(); }); }
    g.lineWidth=7; g.beginPath(); g.moveTo(w*.86,h*.5); g.quadraticCurveTo(w*.45,h*1.02,-w*.1,h*.99); g.stroke();
    g.strokeStyle='rgba(120,66,52,.55)'; g.lineWidth=6; g.beginPath(); g.moveTo(-w*.62,-h*1.13); g.quadraticCurveTo(w*.15,-h*1.34,w*.82,-h*.98); g.stroke();
    /* 눈썹 */
    g.fillStyle=male?'#1f130e':'#3a251c'; const by=-h-(male?58:76), t=male?15:8;
    g.beginPath(); g.moveTo(-w*.86,by+(male?26:22)); g.quadraticCurveTo(w*.05,by-(male?18:30),w*1.02,by+(male?4:14)); g.quadraticCurveTo(w*.05,by-(male?18:30)+t*2,-w*.82,by+(male?26:22)+t*1.6); g.closePath(); g.fill();
    g.restore();
  }
  soft(X(0),Y(-.082),34,'rgba(222,120,104,.35)');
  const my=Y(-.15);
  if(male){ g.strokeStyle='#8c4a40'; g.lineWidth=11; g.beginPath(); g.moveTo(X(0)-48,my-4); g.quadraticCurveTo(X(0),my+20,X(0)+52,my-10); g.stroke(); }
  else { g.fillStyle='#c8605c'; g.beginPath(); g.moveTo(X(0)-44,my-6); g.quadraticCurveTo(X(0)-18,my-18,X(0),my-7); g.quadraticCurveTo(X(0)+18,my-18,X(0)+44,my-6); g.quadraticCurveTo(X(0),my+40,X(0)-44,my-6); g.closePath(); g.fill();
    g.strokeStyle='#8a3636'; g.lineWidth=7; g.beginPath(); g.moveTo(X(0)-46,my-7); g.quadraticCurveTo(X(0),my+7,X(0)+46,my-7); g.stroke(); g.fillStyle='rgba(255,255,255,.5)'; oval(X(0)+14,my+10,10,5); g.fill(); }
  const tx=new T.CanvasTexture(c); tx.anisotropy=8; tx.__keep=true; return FACES[id]=tx; }
function faceDecal(head,skull,id,sp){
  const src=skull.geometry, p=src.attributes.position, uv=new Float32Array(p.count*2), idx=[];
  for(let i=0;i<p.count;i++){ uv[i*2]=(p.getX(i)+.22)/.44; uv[i*2+1]=1-(.2-p.getY(i))/.44; }
  const ix=src.index.array; for(let i=0;i<ix.length;i+=3) if(p.getZ(ix[i])>.04&&p.getZ(ix[i+1])>.04&&p.getZ(ix[i+2])>.04) idx.push(ix[i],ix[i+1],ix[i+2]);
  const g=new T.BufferGeometry(); g.setAttribute('position',p); g.setAttribute('normal',src.attributes.normal); g.setAttribute('uv',new T.BufferAttribute(uv,2)); g.setIndex(idx);
  const t=faceTex(id), m=new T.Mesh(g,new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.75,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.16,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  m.renderOrder=1; head.add(m); }
/* 입술넥: 입술처럼 완만하게 두 번 파인 넓은 목선 (흰 티 위에 살색과 골지 테두리) */
function lipNeck(G,P,list){
  const c=document.createElement('canvas'); c.width=512; c.height=768; const g=c.getContext('2d');
  const X=x=>(x+.2)/.4*512, Y=y=>(2.82-y)/.6*768;
  const path=()=>{ g.beginPath(); g.moveTo(X(-.135),Y(2.82)); g.lineTo(X(-.135),Y(2.56)); g.bezierCurveTo(X(-.125),Y(2.42),X(-.045),Y(2.385),X(0),Y(2.435)); g.bezierCurveTo(X(.045),Y(2.385),X(.125),Y(2.42),X(.135),Y(2.56)); g.lineTo(X(.135),Y(2.82)); };
  path(); g.fillStyle='#efcbab'; g.fill();
  path(); g.strokeStyle='#ffffff'; g.lineWidth=20; g.lineJoin='round'; g.stroke(); path(); g.strokeStyle='rgba(150,130,120,.45)'; g.lineWidth=4; g.stroke();
  const tx=new T.CanvasTexture(c); tx.anisotropy=8; tx.__keep=true;
  const mat=new T.MeshStandardMaterial({map:tx,transparent:true,depthWrite:false,roughness:.6,emissive:0xffffff,emissiveMap:tx,emissiveIntensity:.08,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  const inv=G.matrixWorld.clone().invert(), v=new T.Vector3(), add=[];
  list.forEach(m=>{ if(!Array.isArray(m.material)||!m.visible) return; const p=m.geometry.attributes.position, ix=m.geometry.index; if(!ix) return;
    const toG=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld), pos=[], uv=[];
    for(let i=0;i<ix.count;i+=3){ const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,ix.getX(i+j)).applyMatrix4(toG));
      const cy=(tri[0].y+tri[1].y+tri[2].y)/3, cx=(tri[0].x+tri[1].x+tri[2].x)/3, cz=(tri[0].z+tri[1].z+tri[2].z)/3; if(cy<2.3||Math.abs(cx)>.18||cz<.02) continue;
      tri.forEach(q=>{ pos.push(q.x,q.y,q.z); uv.push((q.x+.2)/.4,1-(2.82-q.y)/.6); }); }
    if(pos.length){ const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); geo.computeVertexNormals(); const d=new T.Mesh(geo,mat); d.renderOrder=1; add.push(d); } });
  add.forEach(d=>G.add(d)); }
/* ───────── 본체 ───────── */
function makeCharFigure(o){
  const id=SPEC[o.fig]?o.fig:'jinsu', sp=SPEC[id], fem=!sp.male, t0=performance.now();
  const root=new T.Group(), G=new T.Group(); root.add(G); G.scale.setScalar(sp.scale);
  const P={fig:true}, HP=1.45; let tris=0;
  const SK=rgb(sp.skin), HC=rgb(sp.hair), LC=rgb(sp.lip), SHC=rgb(sp.shirt);
  const DATA=(o.bake||o.noData)?null:getFigData(id); let seq=0;
  const solid=(par,f,mn,mx,h,mat,col)=>{ let g; if(DATA&&DATA[seq]) g=DATA[seq]; else { g=surfaceNets(f,mn,mx,h,col); if(o.bake) o.bake.push(g); } seq++; tris+=g.index.count/3; const m=new T.Mesh(g,mat); m.castShadow=true; m.receiveShadow=true; par.add(m); return m; };
  const tone=(c,x,y,z,k)=>shade(c,1+k*(Math.sin(x*23+z*9)*Math.sin(y*19-x*7)*.5));          // 아주 부드러운 색 얼룩
  const stain=(x,y,z)=>Math.sin(x*41+y*23)*Math.sin(y*37-z*29)*Math.sin(z*33+x*19)>.62;      // 가루·얼룩 점

  /* 몸통 (좌우 대칭) */
  const hipX=fem?.262:.212, waistX=fem?.168:.208, waistZ=fem?.118:.14, chestX=fem?.225:.33, chestZ=fem?.148:.182, shX=fem?.245:.355;
  const core=(x,y,z)=>{ const ax=Math.abs(x); let d=ell(ax,y,z,0,1.56,0,hipX,.17,.168);
    d=sm(d,ell(ax,y,z,0,1.85,0,waistX,.2,waistZ),.1); d=sm(d,ell(ax,y,z,0,2.2,.004,chestX,.28,chestZ),.12);
    d=sm(d,sph(ax,y,z,shX,2.4,0,.072),.06); d=sm(d,cap(ax,y,z,0,2.53,-.012,shX-.02,2.43,0,.056,.05),.05); d=sm(d,cap(ax,y,z,0,2.46,0,0,2.7,.014,.062,.052),.05);
    if(fem) d=sm(d,sph(ax,y,z,.08,2.17,id==='dana'?.128:.118,id==='dana'?.103:.082),.075); return d; };
  const CMN=[-.46,1.3,-.34], CMX=[.46,2.78,.34], hB=.026;
  /* 피부(목·가슴 일부) */
  const skinTop=id==='jinsu'?2.0:2.4;
  solid(G,(x,y,z)=>yMin(core(x,y,z),y,skinTop,.02),[-.46,skinTop-.05,-.34],CMX,.024,MAT.skin(),()=>SK);
  /* 셔츠 */
  const shirtFn=(x,y,z)=>{ let d=core(x,y,z)-.013-.022*(1-sstep(1.7,1.95,y))+fold(x,y,z,.0035); d=yMax(d,y,2.55,.018); d=yMin(d,y,id==='jinsu'?1.77:1.48,.02);
    if(id==='jinsu'){ const rm=Math.max(Math.abs(x)-(y-2.08)*.4,-(z+.03)); d=smx(d,-rm,.04); } return d; };
  solid(G,shirtFn,CMN,CMX,hB,MAT.cloth(),(x,y,z)=>tone(SHC,x,y,z,.16));
  /* 바지 (진수·레베카) */
  if(id!=='dana'){ const pc=rgb(sp.pants); solid(G,(x,y,z)=>yMax(core(x,y,z)-.02+fold(x,y,z,.003),y,1.8,.02),[-.46,1.3,-.34],[.46,1.9,.34],hB,MAT.cloth(),(x,y,z)=>tone(pc,x,y,z,.12)); }
  /* 앞치마(진수·레베카) / 핀아폴 원피스(다나) */
  let apronFn;
  if(id!=='dana'){ const reb=id==='rebecca', ac=rgb(sp.apron), bibH=reb?.205:.17, off=reb?.03:.028;
    const shell=(x,y,z)=>{ const ax=Math.abs(x); let d=core(x,y,z)-off-.024*(1-sstep(1.7,1.95,y))+fold(x,y,z,.004); d=yMax(d,y,2.49,.02); d=yMin(d,y,reb?1.68:1.44,.02); d=smx(d,-(z+.04),.02);
      d=smx(d,ax-(y>2.05?bibH:bibH+(2.05-y)*1.5),.02);
      d=sm(d,rbx(ax,y,z,0,reb?1.9:2.12,.2,reb?.1:.092,.072,.011,.011),.006);                       // 가슴 주머니 덧댐
      return d; };
    const slab=(x,y,z)=>{ const w=reb?.2:.2+Math.max(0,1.55-y)*.2; return reb?rbx(x,y,z,0,1.19,.192,w,.26,.02,.018)+fold(x,y,z,.004):rbx(x,y,z,0,1.2,.196+Math.max(0,1.45-y)*.05,w,.36,.022,.018)+fold(x,y,z,.006); };   // 허벅지 앞으로 내려오는 앞치마 자락
    const wrapR=(x,y,z)=>{ const yr=clamp((y-.98)/.82,0,1), Rx=.3+.1*(1-yr), Rz=.245+.075*(1-yr); let d=Math.abs((Math.hypot(x/Rx,z/Rz)-1)*.2)-.012+fold(x,y,z,.005); d=yMax(d,y,1.82,.02); d=yMin(d,y,.98,.012);
      d=Math.max(d,-Math.max(.17-(1.72-y)*.06-x,-(z-.02),y-1.72));        /* 앞 오른쪽 트임: 바지가 보여요 */
      d=Math.max(d,-Math.max(Math.abs(x)-.035-(1.72-y)*.05,z+.05,y-1.66)); return d; };   /* 뒤 가운데 트임 */
    apronFn=reb?(x,y,z)=>sm(shell(x,y,z),wrapR(x,y,z),.03):(x,y,z)=>sm(shell(x,y,z),slab(x,y,z),.035);
    solid(G,apronFn,[-.46,.8,-.36],[.46,2.52,.36],.022,MAT.cloth(),(x,y,z)=>{ let c=tone(ac,x,y,z,.18); if(stain(x,y,z)) c=mixc(c,reb?[.95,.9,.8]:[.85,.8,.7],.55); if(!reb){ if(Math.sin(x*67+y*31)*Math.sin(y*53+z*11)*Math.sin(x*29-y*47)>.66) c=mixc(c,[.55,.42,.26],.5); if(Math.sin(x*19-y*13)*Math.sin(y*23+x*31)>.66) c=mixc(c,[.3,.26,.23],.5); }  return c; });
  } else { const dc=rgb(sp.dress);
    const bodice=(x,y,z)=>{ const ax=Math.abs(x); let d=core(x,y,z)-.024-.026*(1-sstep(1.7,1.95,y))+fold(x,y,z,.004); d=yMax(d,y,2.36,.02); d=yMin(d,y,1.7,.02); d=smx(d,ax-.215,.02); return d; };
    const skirt=(x,y,z)=>{ const yr=clamp((y-1.05)/.76,0,1), Rx=.262+.17*(1-yr), Rz=.205+.13*(1-yr); let d=(Math.hypot(x/Rx,z/Rz)-1)*.2+Math.sin(Math.atan2(x,z)*9)*.0075*(1-yr); d=yMax(d,y,1.8,.02); d=yMin(d,y,1.05,.012); return d; };
    apronFn=(x,y,z)=>sm(bodice(x,y,z),skirt(x,y,z),.035);
    solid(G,apronFn,[-.5,1.0,-.4],[.5,2.4,.4],.022,MAT.cloth(),(x,y,z)=>{ let c=tone(dc,x,y,z,.2); if(stain(x,y,z)) c=mixc(c,[.55,.48,.42],.4); return c; }); }
  const frontZ=(fn,x,y)=>{ for(let z=.6;z>-.6;z-=.004){ if(fn(x,y,z)<0) return z; } return 0; };
  /* 어깨 끈: 어깨 윗면을 따라 레이로 표면을 찾아 이어 붙임 */
  const shoulderPts=(x,cy,p0,p1,n,off)=>{ const out=[]; for(let i=0;i<=n;i++){ const ph=p0+(p1-p0)*i/n, dy=Math.sin(ph), dz=Math.cos(ph); let r=.5; for(;r>0;r-=.003){ if(core(x,cy+r*dy,r*dz)-.036<0) break; } r+=off; out.push(V(x,cy+r*dy,r*dz)); } return out; };

  /* ───────── 다리 ───────── */
  const legCol=fem&&sp.tights?rgb(sp.tights):rgb(sp.pants||'#222'), shoeC=rgb(sp.boots||sp.shoe||'#222'), soleC=rgb(sp.sole||'#111'), wideO=id==='jinsu'?.062:(id==='rebecca'?.05:.004);
  const hemY=id==='jinsu'?-.46:(id==='rebecca'?-.56:-.5);
  const leg=sx=>{ const th=new T.Group(); th.position.set(sx*.15,HP,0); G.add(th); const r0=fem?.104:.116, r1=fem?.072:.08;
    const thigh=(x,y,z)=>{ let d=cap(x,y,z,0,0,0,0,-.72,0,r0,r1); return sm(d,ell(x,y,z,0,-.2,-.012,r0,.24,r0*1.02),.06); };
    const thighP=(x,y,z)=>{ let d=thigh(x,y,z)-wideO+fold(x,y,z,id==='rebecca'?.006:.003);
      if(id==='rebecca'){ const ox=x*sx; d=sm(d,ell(ox,y,z,.066,-.3,.066,.038,.09,.038),.012); }                       // 카고 주머니
      return d; };
    solid(th,thighP,[-.28,-.8,-.26],[.28,.12,.26],.026,MAT.cloth(),(x,y,z)=>{ let c=tone(legCol,x,y,z,.12); if(id==='rebecca'){ const ox=x*sx; if(Math.hypot(ox-.066,z-.066)>.0 && Math.abs(y+.3)<.085 && Math.hypot(ox-.066,z-.066)<.052) c=shade(c,.93); } return c; });
    const sh=new T.Group(); sh.position.set(0,-.72,0); th.add(sh);
    const shinF=(x,y,z)=>{ const d=cap(x,y,z,0,0,0,0,-.58,0,r1,.043); return sm(d,ell(x,y,z,0,-.17,-.018,.066,.15,.074),.05); };
    solid(sh,(x,y,z)=>{ let d=shinF(x,y,z)-wideO+fold(x,y,z,id==='rebecca'?.007:.003);
      if(id==='jinsu') d=sm(d,Math.hypot(Math.hypot(x,z)-.118,y+.47)-.034,.014);                                   // 접어 올린 바지단
      if(id==='rebecca') d=sm(d,Math.hypot(Math.hypot(x,z)-.098,y+.55)-.028,.03);
      return yMin(d,y,hemY,.014); },[-.2,-.74,-.2],[.2,.05,.2],.025,MAT.cloth(),(x,y,z)=>tone(legCol,x,y,z,.1));
    /* 신발 */
    const boot=id!=='rebecca', tall=id==='dana'?-.2:-.4, soleH=id==='dana'?.036:.026, soleY=-.73+soleH;
    const upper=(x,y,z)=>{ const ax=Math.abs(x), fy=-.655;
      let d=boot?cap(ax,y,z,0,tall,-.002,0,-.56,-.004,.074,.07):cap(ax,y,z,0,-.5,-.004,0,-.6,-.004,.06,.066);
      const foot=boot?cap(ax,(y-fy)/.9+fy,z,0,fy,-.03,0,fy,.15,.08,.068):cap(ax,(y-fy)/.84+fy,z,0,fy,-.03,0,fy,.16,.064,.058);
      d=sm(d,foot,.04); d=sm(d,ell(ax,y,z,0,boot?-.655:-.652,.2,boot?.07:.06,boot?.056:.048,.07),.03);
      return yMin(d-(id==='jinsu'?.016:0),y,-.72+soleH,.01); };
    solid(sh,upper,[-.18,-.76,-.2],[.18,tall+.06,.34],.0155,boot?MAT.leather():MAT.cloth(),(x,y,z)=>{ if(!boot) return z>.17?rgb('#f6f3ec'):shoeC; return mixc(shoeC,[.26,.23,.21],clamp((y+.5)*-.5,0,1)); });
    solid(sh,(x,y,z)=>rbx(x,y,z,0,soleY,.06,boot?(id==='jinsu'?.108:.088):.078,soleH*(id==='jinsu'?1.5:1),.19+(boot?(id==='jinsu'?.02:0):.02),.024),[-.14,-.76,-.22],[.14,-.64,.34],.014,MAT.rubber(),(x,y,z)=>id==='rebecca'&&y>-.712&&y<-.696?rgb(sp.stripe):soleC);
    if(boot){ for(let i=0;i<4;i++){ const l=prim(sh,new T.CylinderGeometry(.005,.005,.12,6),0xcfc8b8,{r:.6},0,-.5+i*.03,.085-i*.003); l.rotation.z=PI/2; } const rg=prim(sh,new T.TorusGeometry(.076,.006,6,22),0xd9d3c6,{r:.6},0,tall+.012,-.002); rg.rotation.x=PI/2; }
    else { for(let i=0;i<4;i++){ const l=prim(sh,new T.CylinderGeometry(.005,.005,.1,6),0xffffff,{r:.7},0,-.585+i*.014,.075+i*.03); l.rotation.set(.7,0,PI/2); } }
    return {th,sh}; };
  const L=leg(-1), R=leg(1); P.legL=L.th; P.shinL=L.sh; P.legR=R.th; P.shinR=R.sh;

  /* ───────── 팔 ───────── */
  const armX=fem?.245:.355, rolled=id==='jinsu';
  const arm=sx=>{ const a=new T.Group(); a.position.set(sx*(armX-.002),2.4,0); G.add(a);
    const upperF=(x,y,z)=>{ const d=cap(x,y,z,0,0,0,0,-.54,0,fem?.062:.078,fem?.047:.058); return sm(d,sph(x,y,z,0,-.015,0,fem?.07:.088),.05); };
    const sEnd=rolled?-.545:-.27;
    if(!rolled) solid(a,(x,y,z)=>yMax(upperF(x,y,z),y,sEnd-.02,.02),[-.14,-.62,-.14],[.14,.1,.14],.024,MAT.skin(),()=>SK);
    solid(a,(x,y,z)=>yMin(upperF(x,y,z)-(rolled?.016:.02)+fold(x,y,z,.004),y,sEnd,.016),[-.16,-.62,-.16],[.16,.1,.16],.024,MAT.cloth(),(x,y,z)=>tone(SHC,x,y,z,.16));
    const el=new T.Group(); el.position.set(0,-.54,0); el.rotation.x=-.2; a.add(el);
    const fore=(x,y,z)=>sm(cap(x,y,z,0,0,0,0,-.46,0,.046,.033),sph(x,y,z,0,0,0,.05),.04);
    const hand=(x,y,z)=>{ let d=ell(x,y,z,0,-.512,.01,.038,.052,.02); for(let i=0;i<4;i++){ const fx=(i-1.5)*.02; d=sm(d,cap(x,y,z,fx,-.55,.01,fx*1.05,-.612-(i===1||i===2?.013:0),.026,.0105,.0085),.012); } d=sm(d,cap(x,y,z,-sx*.03,-.5,.014,-sx*.052,-.555,.038,.0115,.0085),.014); return sm(d,fore(x,y,z),.03); };
    solid(el,hand,[-.1,-.7,-.08],[.1,.07,.1],.0125,MAT.skin(),()=>SK);
    if(rolled) solid(el,(x,y,z)=>yMin(fore(x,y,z)-.018+fold(x,y,z,.004)-.005*Math.exp(-Math.pow((y+.07)/.04,2)),y,-.15,.012),[-.12,-.2,-.12],[.12,.07,.12],.016,MAT.cloth(),(x,y,z)=>tone(SHC,x,y,z,.16));
    a.userData.el=el; return a; };
  P.armL=arm(-1); P.armR=arm(1);

  /* ───────── 머리 ───────── */
  const head=new T.Group(); head.position.set(0,2.975,0); head.scale.setScalar(1.4); G.add(head); P.head=head;
  const hz=(x,y)=>-.004+RZ*Math.sqrt(Math.max(.02,1-Math.pow(x/RX,2)-Math.pow(y/RY,2)));        // 이마·볼 표면 z
  const skull=(x,y,z)=>{ const ax=Math.abs(x); let d=ell(ax,y,z,0,.004,-.004,RX,RY,RZ); d=sm(d,ell(ax,y,z,0,-.115,.035,sp.male?.148:.152,.1,.15),.07); d=sm(d,sph(ax,y,z,.105,-.075,.11,.058),.05); d=sm(d,sph(ax,y,z,0,-.185,.095,.05),.04);
    d=sm(d,sph(ax,y,z,0,-.082,.208,.0085),.022); d=sm(d,ell(ax,y,z,.203,-.03,-.004,.016,.038,.021),.02); return d; };
  const skullMesh=solid(head,skull,[-.27,-.3,-.27],[.27,.28,.3],.012,MAT.skin(),(x,y,z)=>{ const ax=Math.abs(x); let c=SK;
    if(z>.1){ c=mixc(c,rgb('#e8877b'),0); c=mixc(c,rgb('#e8a090'),Math.max(0,1-Math.hypot(ax/.02,(y+.082)/.02))*.12); }
    if(ax>.19&&z<.03) c=mixc(c,rgb('#e8a898'),.35); return c; });
  faceDecal(head,skullMesh,id,sp);
  /* 머리카락: 가닥 타래를 하나로 이어 붙인 덩어리 */
  const cap0=(x,y,z,off,low)=>{ const d=ell(x,y,z,0,.008,-.006,RX+off,RY+off,RZ+off), ax=Math.abs(x), front=.125-Math.max(0,ax-.09)*1.7, yl=low+(front-low)*sstep(-.02,.07,z); return yMin(d,y,yl,.014); };
  const wave=(pts,amp,ph)=>pts.map((p,i)=>i?[p[0]+Math.sin(i*2.4+ph)*amp,p[1],p[2]+Math.cos(i*2.4+ph)*amp]:p);
  const LOCKS=id==='jinsu'?[ /* [경로, 시작 굵기, 끝 굵기, 가닥 수] */
      [[[.02,.245,.07],[-.06,.18,.2],[-.14,.09,.19],[-.215,-.01,.13],[-.265,-.09,.08]],.056,.012,9],
      [[[.03,.245,.07],[.1,.19,.19],[.17,.11,.175],[.23,0,.12],[.27,-.09,.08]],.054,.012,8],
      [[[0,.25,.06],[-.01,.17,.21],[-.07,.09,.215],[-.135,.065,.19]],.038,.008,5]]
    : id==='dana'?[
      [[[-.08,.24,.07],[-.02,.165,.205],[.08,.11,.22],[.17,.045,.18],[.228,-.06,.115],[.25,-.2,.08]],.058,.014,14],
      [[[-.09,.24,.07],[-.12,.16,.185],[-.185,.06,.15],[-.232,-.08,.095],[-.245,-.22,.07]],.042,.012,7]]
    : [
      [[[-.02,.245,.07],[-.07,.165,.205],[-.15,.075,.185],[-.225,-.04,.12],[-.225,-.17,.09],[-.25,-.26,.07]],.046,.006,7],
      [[[-.01,.245,.07],[.06,.175,.2],[.14,.085,.19],[.22,-.01,.125],[.225,-.13,.1],[.245,-.23,.08]],.046,.006,7]];
  const locks=(x,y,z,d,k)=>{ for(const L of LOCKS) d=sm(d,chain(x,y,z,L[0].map((p,i)=>i?p:[p[0],.215,p[2]]),L[1]*1.18,L[2]*1.7),k*1.7); return d; };
  const hairFn=id==='jinsu'?(x,y,z)=>{ let d=cap0(x,y,z,.042,-.1); d=sm(d,ell(x,y,z,0,-.06,-.085,.275,.245,.215),.06); d=locks(x,y,z,d,.022);
      let i=0; for(const bx of [-.17,-.1,-.035,.035,.1,.17]) d=sm(d,chain(x,y,z,wave([[bx,-.05,-.17],[bx*1.2,-.16,-.19],[bx*1.15,-.26,-.16],[bx*1.35,-.34,-.13],[bx*1.6,-.38,-.1]],.02,i++*1.7),.068,.022),.035);
      for(const sd of [-1,1]){ d=sm(d,chain(x,y,z,wave([[sd*.21,.06,-.01],[sd*.255,-.06,0],[sd*.235,-.17,.01],[sd*.265,-.26,0],[sd*.3,-.3,.01]],.014,sd),.062,.018),.035);
        d=sm(d,chain(x,y,z,wave([[sd*.18,.16,-.08],[sd*.27,.07,-.07],[sd*.265,-.05,-.09],[sd*.3,-.13,-.08]],.016,sd*2),.056,.018),.035); }
      return d+.006*Math.sin(Math.atan2(x,z+.04)*15+y*26)+fold(x,y,z,.003); }
    : id==='dana'?(x,y,z)=>{ let d=cap0(x,y,z,.04,-.12); d=locks(x,y,z,d,.022); d=sm(d,ell(x,y,z,0,-.04,-.085,.265,.265,.2),.07);
      for(const sd of [-1,1]) d=sm(d,chain(x,y,z,wave([[sd*.215,-.05,0],[sd*.245,-.35,.02],[sd*.255,-.65,.03],[sd*.25,-.92,.02]],.012,sd),.052,.014),.035);
      let i=0; for(const bx of [-.15,-.09,-.03,.03,.09,.15]) d=sm(d,chain(x,y,z,wave([[bx,-.02,-.19],[bx*1.08,-.36,-.21],[bx*1.15,-.7,-.22],[bx*1.2,-1.02,-.19]],.016,i++*1.9),.066,.018),.045);
      return d+.004*Math.sin(Math.atan2(x,z+.04)*21)+fold(x,y,z,.0025); }
    :(x,y,z)=>{ let d=cap0(x,y,z,.038,-.06); d=locks(x,y,z,d,.02);
      d=sm(d,sph(x,y,z,-.13,-.13,-.22,.112),.03); d=sm(d,sph(x,y,z,-.2,-.155,-.2,.062),.025); d=sm(d,cap(x,y,z,-.06,-.07,-.18,-.13,-.13,-.22,.07,.08),.04);
      for(const q of [[[-.19,-.18,-.19],[-.25,-.25,-.17],[-.27,-.31,-.12]],[[-.1,-.19,-.22],[-.11,-.27,-.21],[-.15,-.31,-.18]],[[-.21,-.08,-.22],[-.28,-.08,-.19],[-.31,-.13,-.15]]]) d=sm(d,chain(x,y,z,q,.024,.004),.012);
      return d+.004*Math.sin(Math.atan2(x,z+.04)*19+y*8)+.004*Math.sin(Math.hypot(x+.13,y+.13,z+.22)*150); };  const hairBox=id==='dana'?[[-.34,-1.12,-.34],[.34,.34,.32]]:(id==='jinsu'?[[-.38,-.5,-.34],[.38,.36,.32]]:[[-.36,-.36,-.38],[.34,.34,.32]]);
  const hairLo=rgb(sp.hl);
  solid(head,hairFn,hairBox[0],hairBox[1],.0155,MAT.hair(),(x,y,z)=>{ const up=clamp(y*3,0,1), st=.5+.5*Math.sin(Math.atan2(x,z+.04)*(id==='dana'?21:17)+y*4); const ring=Math.max(0,1-Math.abs(y-.165-.014*Math.sin(Math.atan2(x,z)*9))/.038)*(z>-.1?1:.6); return mixc(mixc(shade(HC,.85+.3*st*(1-up*.3)),hairLo,up*.3),rgb('#9a6f58'),ring*.55); });

  /* 머리카락 가닥: 매끈한 덩어리 위에 얹는 가는 타래들 (한 덩어리 메시로 합침) */
  { const hs=[]; let sd=7; const rnd=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
    const mk=(a,p0,p1,drop,spread,wv)=>{ const off=.026, pts=[], N=14, ph=rnd()*6; for(let i=0;i<=N;i++){ const t=i/N, tp=Math.min(1,t/.6), p=p0+(p1-p0)*tp;
        let x=(RX+off)*Math.sin(p)*Math.sin(a), y=.008+(RY+off)*Math.cos(p), z=-.006+(RZ+off)*Math.sin(p)*Math.cos(a);
        if(t>.6){ const k=(t-.6)/.4; y-=drop*k; const o2=1+spread*k; x=x*o2+wv*Math.sin(k*4+ph)*.012; z*=o2; } pts.push(V(x,y,z)); } hs.push(pts); };
    const curve=(pts,n,jit,wv)=>{ for(let s=0;s<n;s++){ const c=new T.CatmullRomCurve3(pts.map(p=>V(p[0],p[1],p[2]))), jx=(rnd()-.5)*jit*.55, jy=(rnd()-.5)*jit*.55, ph=rnd()*6;
        hs.push(c.getPoints(14).map((q,i)=>{ const t=i/14; return V(q.x+jx*(.4+t)+Math.sin(t*11+ph)*wv*t, q.y+jy*t, q.z+.016*(1-t*.6)+Math.cos(t*11+ph)*wv*t*.6); })); } };
    LOCKS.forEach(L=>curve(L[0].map((p,i)=>i?p:[p[0],.215,p[2]]),Math.ceil(L[3]*.6),L[1]*1.3,id==='dana'?.004:.012));
    if(id==='jinsu') for(let i=0;i<70;i++){ const a=(i/70)*6.283-PI; if(Math.abs(a)<1.35) continue; if(i%2) continue; mk(a+(rnd()-.5)*.08,.3+rnd()*.3,1.7+rnd()*.15,.1+rnd()*.08,.12,2); }
    if(id==='dana') for(let i=0;i<90;i++){ const a=(i/90)*6.283-PI; if(Math.abs(a)<1.4) continue; mk(a+(rnd()-.5)*.06,.15+rnd()*.3,1.8+rnd()*.12,(Math.abs(a)>2.3?.95:.8)+rnd()*.2,Math.abs(a)>2.3?.06:.16,.9); }
    if(id==='rebecca'){ for(let i=0;i<64;i++){ const a=(i/64)*6.283-PI; if(Math.abs(a)<1.2) continue; mk(a+(rnd()-.5)*.06,1.3+rnd()*.3,.3+rnd()*.1,0,0,0); }
      for(let i=0;i<5;i++) curve([[-.18,-.14,-.24],[-.25,-.2-i*.02,-.18],[-.26+i*.01,-.3-i*.012,-.1]],1,.03,.014); }    const sg=[]; hs.forEach(p=>sg.push(tube(p,.0046,.0016,5)));
    const pos=[], idx=[]; let off=0; sg.forEach(g=>{ const p=g.attributes.position.array; for(let i=0;i<p.length;i++) pos.push(p[i]); g.index.array.forEach(q=>idx.push(q+off)); off+=p.length/3; });
    const mg=new T.BufferGeometry(); mg.setAttribute('position',new T.Float32BufferAttribute(pos,3)); mg.setIndex(idx); mg.computeVertexNormals();
    const sc=new T.Color(sp.hl).multiplyScalar(.85); const sm2=new T.Mesh(mg,new T.MeshStandardMaterial({color:sc,roughness:.32,metalness:.05})); sm2.castShadow=true; head.add(sm2); }  /* ───────── 장식 ───────── */
  const mt={m:.85,r:.28}, zfA=(x,y)=>frontZ(apronFn,x,y);
  const strapGeo=(pts,r)=>new T.Mesh(tube(pts,r,r,6),new T.MeshStandardMaterial({color:id==='dana'?0x2c2826:new T.Color(sp.apron),roughness:.85}));
  if(id==='jinsu'||id==='rebecca'){ const bx=id==='rebecca'?.175:.14; [-1,1].forEach(s=>G.add(strapGeo(shoulderPts(s*bx,2.38,.12,3.05,16,.012).map(p=>p),.017))); }
  if(id==='dana'){ [-1,1].forEach(s=>G.add(strapGeo(shoulderPts(s*.12,2.3,.0,3.05,16,.012),.018))); }
  if(id==='jinsu'){ [-1,1].forEach(s=>{ const z=zfA(s*.135,2.36); const rg=prim(G,new T.TorusGeometry(.034,.011,10,18),0xc0a050,mt,s*.135,2.36,z+.004); prim(G,new T.BoxGeometry(.05,.07,.012),0x6a3d1e,{r:.55},s*.135,2.43,zfA(s*.135,2.43)+.004); });
    { const zt=frontZ(apronFn,-.15,1.6)+.02; const w=new T.Shape(); w.moveTo(-.04,0); w.lineTo(.04,0); w.lineTo(.085,-.28); w.lineTo(.03,-.45); w.lineTo(-.02,-.32); w.lineTo(-.07,-.36); w.closePath(); prim(G,new T.ExtrudeGeometry(w,{depth:.028,bevelEnabled:true,bevelSize:.008,bevelThickness:.006}),0xc9ccd2,{r:.95},-.15,1.76,zt-.01); for(let i=0;i<14;i++) prim(G,new T.SphereGeometry(.008+(i%3)*.004,8,6),0x7d8490,{r:.9},-.15+Math.sin(i*2.3)*.045,1.72-i*.024,zt+.022).scale.z=.25; }
    const br=prim(P.armL.userData.el,new T.TorusGeometry(.044,.007,8,24),0xd4d4dc,{m:.9,r:.22},0,-.44,0); br.rotation.x=PI/2;
    [-1,1].forEach(s=>{ const tri=new T.Shape(); tri.moveTo(0,0); tri.lineTo(s*.15,-.02); tri.lineTo(s*.075,-.15); tri.closePath(); const c=prim(G,new T.ExtrudeGeometry(tri,{depth:.022,bevelEnabled:false}),0xb3ada2,{r:.85},s*.012,2.575,.135); c.rotation.set(-.32,s*.22,0); });
    for(let i=0;i<3;i++) prim(G,new T.SphereGeometry(.012,10,8),0xe8e0d0,{r:.4},0,2.44-i*.055,frontZ(shirtFn,0,2.44-i*.055)+.004);
    [-1,1].forEach(s=>prim(G,new T.BoxGeometry(.11,.028,.012),0xa2957f,{r:.9},s*.2,2.3,frontZ(shirtFn,s*.2,2.3)+.006));
    const belt=[]; for(let i=0;i<=48;i++){ const a=i/48*PI*2, sx2=Math.sin(a), cz=Math.cos(a); let r=.5; for(;r>0;r-=.003){ if(apronFn(r*sx2,1.78,r*cz)<0||core(r*sx2,1.78,r*cz)-.03<0) break; } belt.push(V((r+.008)*sx2,1.78,(r+.008)*cz)); }
    prim(G,tube(belt,.022,.022,6),0x231d1a,{r:.6}); const bz=belt[24].z-.015; prim(G,new T.TorusGeometry(.085,.03,8,20),0x8f8980,{r:.9},0,2.56,.0).rotation.x=PI/2; [-1,1].forEach(s=>prim(G,new T.BoxGeometry(.008,.5,.008),0x7d776d,{r:.9},s*.09,2.1,-.19));
    [-1,1].forEach(s=>{ prim(G,new T.TorusGeometry(.045,.014,8,18),0x231d1a,{r:.7},s*.05,1.79,bz).scale.set(1.3,.7,1); const h=prim(G,new T.BoxGeometry(.05,.34,.014),0x231d1a,{r:.7},s*.055,1.6,bz-.012); h.rotation.z=s*.13; });
    [[.14,1.34,.14,.16],[0,2.03,.2,.012]].forEach(([px,py,w,h])=>{ const z=zfA(px,py)+.006; prim(G,new T.BoxGeometry(w,h,.012),0x3a332f,{r:.95},px,py,z); prim(G,new T.BoxGeometry(w,.014,.016),0x1c1715,{r:.9},px,py+h/2,z); }); }
  if(id==='rebecca'){ const ac=new T.Color(sp.apron).multiplyScalar(.9).getHex(), belt=[]; for(let i=0;i<=48;i++){ const a=i/48*PI*2, sx2=Math.sin(a), cz=Math.cos(a); let r=.55; for(;r>0;r-=.003){ if(apronFn(r*sx2,1.76,r*cz)<0||core(r*sx2,1.76,r*cz)-.03<0) break; } belt.push(V((r+.008)*sx2,1.76,(r+.008)*cz)); }
    prim(G,tube(belt,.024,.024,6),ac,{r:.85}); const fz=belt[3].z+.02, fx=belt[3].x;
    [-1,1].forEach(s=>{ const lp=prim(G,new T.TorusGeometry(.04,.015,8,18),ac,{r:.85},fx+s*.045,1.76+.008*s,fz); lp.scale.set(1.3,.65,1); lp.rotation.z=s*.35; const tl=prim(G,new T.BoxGeometry(.042,.26-.04*s,.012),ac,{r:.85},fx+s*.028,1.6+.02*s,fz+.004); tl.rotation.z=s*.16; }); prim(G,new T.SphereGeometry(.028,10,8),ac,{r:.85},fx,1.76,fz+.008); }
  if(id==='dana'){ const belt=[]; for(let i=0;i<=40;i++){ const a=(i/40-.5)*PI*1.9, x=Math.sin(a)*.222, y=1.765; belt.push(V(x,y,frontZ(apronFn,x,y)+.004)); }
    prim(G,tube(belt,.018,.018,6),0x3a2a1e,{r:.45}); prim(G,new T.BoxGeometry(.065,.05,.018),0xcaa85a,mt,0,1.765,zfA(0,1.765)+.012);
    const ch=[]; for(let i=0;i<=8;i++) ch.push(V(.2+Math.sin(i/8*3)*.012,1.76-i*.026,zfA(.2,1.7)+.012)); prim(G,tube(ch,.0045,.0045,5),0xc9c9d2,mt); prim(G,new T.TorusGeometry(.018,.006,6,12),0xd4b060,mt,.2,1.54,zfA(.2,1.7)+.012);
    prim(G,new T.BoxGeometry(.13,.1,.016),0x2c2826,{r:.85},.17,1.45,zfA(.17,1.45)+.004).rotation.y=.4;
    [-1,1].forEach(s=>prim(G,new T.TorusGeometry(.022,.007,8,14),0xb08a3a,mt,s*.12,2.33,frontZ(apronFn,s*.12,2.33)+.006)); }
  if(id==='rebecca'){ const bagC=0x6a4426, st=shoulderPts(.19,2.38,3.05,.5,10,.012);
    for(let i=1;i<=12;i++){ const t=i/12, x=.19-t*.5, y=2.47-t*1.08; st.push(V(x,y,frontZ((xx,yy,zz)=>core(xx,yy,zz)-.034,x,y)+.012)); }
    [-1,1].forEach(s=>prim(G,new T.TorusGeometry(.024,.007,8,14),0xa07a38,mt,s*.14,2.38,frontZ(apronFn,s*.14,2.38)+.004));
  }
  const glass=prim(P.armR.userData.el,new T.CylinderGeometry(.07,.055,.2,12),0xffb040,{r:.4},0,-.42,.09); glass.material.transparent=true; glass.material.opacity=.85; glass.material.emissive=new T.Color(0x884400); glass.material.emissiveIntensity=.5; glass.visible=false; P.glass=glass;
  P.G=G; P.gs=G.scale.y; P.tris=tris; P.buildMs=Math.round(performance.now()-t0);
  if(!o.bake) wearSheet(root,P,id);
  return {group:root,parts:P,hip:HP*sp.scale*(P.legK||1)}; }
window.makeCharFigure=makeCharFigure;
})();
