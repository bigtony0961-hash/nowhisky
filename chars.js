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
  jinsu:{male:true,scale:1.05,skin:'#e8bd96',hair:'#17110f',hl:'#46342b',eye:['#6b4a32','#2a1a12'],lip:'#b0665a',
    shirt:'#cdb695',pants:'#2e2b2a',apron:'#2b2826',boots:'#1d1816',sole:'#0e0c0b'},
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
  try{ const x=new XMLHttpRequest(); x.open('GET','models/fig_'+id+'.bin?v=1',false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(null);
    if(x.status===200&&x.responseText.length>100){ const s=x.responseText, u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i)&255; FIGCACHE[id]=unpackFig(u.buffer); } }catch(e){}
  return FIGCACHE[id]; }
window.packFig=packFig;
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
  const hipX=fem?.262:.238, waistX=fem?.168:.2, waistZ=fem?.118:.135, chestX=fem?.225:.285, chestZ=fem?.148:.172, shX=fem?.245:.305;
  const core=(x,y,z)=>{ const ax=Math.abs(x); let d=ell(ax,y,z,0,1.56,0,hipX,.17,.168);
    d=sm(d,ell(ax,y,z,0,1.85,0,waistX,.2,waistZ),.1); d=sm(d,ell(ax,y,z,0,2.2,.004,chestX,.28,chestZ),.12);
    d=sm(d,sph(ax,y,z,shX,2.4,0,.072),.06); d=sm(d,cap(ax,y,z,0,2.53,-.012,shX-.02,2.43,0,.056,.05),.05); d=sm(d,cap(ax,y,z,0,2.46,0,0,2.7,.014,.062,.052),.05);
    if(fem) d=sm(d,sph(ax,y,z,.08,2.17,.118,.082),.075); return d; };
  const CMN=[-.46,1.3,-.34], CMX=[.46,2.78,.34], hB=.026;
  /* 피부(목·가슴 일부) */
  const skinTop=id==='jinsu'?2.0:2.4;
  solid(G,(x,y,z)=>yMin(core(x,y,z),y,skinTop,.02),[-.46,skinTop-.05,-.34],CMX,.024,MAT.skin(),()=>SK);
  /* 셔츠 */
  const shirtFn=(x,y,z)=>{ let d=core(x,y,z)-.013-.022*(1-sstep(1.7,1.95,y))+fold(x,y,z,.0035); d=yMax(d,y,2.55,.018); d=yMin(d,y,1.48,.02);
    if(id==='jinsu'){ const rm=Math.max(Math.abs(x)-(y-2.08)*.4,-(z+.03)); d=smx(d,-rm,.04); } return d; };
  solid(G,shirtFn,CMN,CMX,hB,MAT.cloth(),(x,y,z)=>tone(SHC,x,y,z,.16));
  /* 바지 (진수·레베카) */
  if(id!=='dana'){ const pc=rgb(sp.pants); solid(G,(x,y,z)=>yMax(core(x,y,z)-.02+fold(x,y,z,.003),y,1.8,.02),[-.46,1.3,-.34],[.46,1.9,.34],hB,MAT.cloth(),(x,y,z)=>tone(pc,x,y,z,.12)); }
  /* 앞치마(진수·레베카) / 핀아폴 원피스(다나) */
  let apronFn;
  if(id!=='dana'){ const reb=id==='rebecca', ac=rgb(sp.apron), bibH=reb?.205:.17, off=reb?.03:.028;
    const shell=(x,y,z)=>{ const ax=Math.abs(x); let d=core(x,y,z)-off-.024*(1-sstep(1.7,1.95,y))+fold(x,y,z,.004); d=yMax(d,y,2.49,.02); d=yMin(d,y,1.44,.02); d=smx(d,-(z+.04),.02);
      d=smx(d,ax-(y>2.05?bibH:bibH+(2.05-y)*1.5),.02);
      d=sm(d,rbx(ax,y,z,0,reb?1.9:2.12,.2,reb?.1:.092,.072,.011,.011),.006);                       // 가슴 주머니 덧댐
      return d; };
    const slab=(x,y,z)=>rbx(x,y,z,0,reb?1.19:1.2,.192,reb?.2:.205,.26,.02,.018)+fold(x,y,z,.004);   // 허벅지 앞으로 내려오는 앞치마 자락
    apronFn=(x,y,z)=>sm(shell(x,y,z),slab(x,y,z),.035);
    solid(G,apronFn,[-.4,.9,-.34],[.4,2.52,.34],.022,MAT.cloth(),(x,y,z)=>{ let c=tone(ac,x,y,z,.18); if(stain(x,y,z)) c=mixc(c,reb?[.95,.9,.8]:[.85,.8,.7],.55); return c; });
  } else { const dc=rgb(sp.dress);
    const bodice=(x,y,z)=>{ const ax=Math.abs(x); let d=core(x,y,z)-.024-.026*(1-sstep(1.7,1.95,y))+fold(x,y,z,.004); d=yMax(d,y,2.36,.02); d=yMin(d,y,1.7,.02); d=smx(d,ax-.215,.02); return d; };
    const skirt=(x,y,z)=>{ const yr=clamp((y-1.05)/.76,0,1), Rx=.262+.17*(1-yr), Rz=.205+.13*(1-yr); let d=(Math.hypot(x/Rx,z/Rz)-1)*.2+Math.sin(Math.atan2(x,z)*9)*.0075*(1-yr); d=yMax(d,y,1.8,.02); d=yMin(d,y,1.05,.012); return d; };
    apronFn=(x,y,z)=>sm(bodice(x,y,z),skirt(x,y,z),.035);
    solid(G,apronFn,[-.5,1.0,-.4],[.5,2.4,.4],.022,MAT.cloth(),(x,y,z)=>{ let c=tone(dc,x,y,z,.2); if(stain(x,y,z)) c=mixc(c,[.55,.48,.42],.4); return c; }); }
  const frontZ=(fn,x,y)=>{ for(let z=.6;z>-.6;z-=.004){ if(fn(x,y,z)<0) return z; } return 0; };
  /* 어깨 끈: 어깨 윗면을 따라 레이로 표면을 찾아 이어 붙임 */
  const shoulderPts=(x,cy,p0,p1,n,off)=>{ const out=[]; for(let i=0;i<=n;i++){ const ph=p0+(p1-p0)*i/n, dy=Math.sin(ph), dz=Math.cos(ph); let r=.5; for(;r>0;r-=.003){ if(core(x,cy+r*dy,r*dz)-.036<0) break; } r+=off; out.push(V(x,cy+r*dy,r*dz)); } return out; };

  /* ───────── 다리 ───────── */
  const legCol=fem&&sp.tights?rgb(sp.tights):rgb(sp.pants||'#222'), shoeC=rgb(sp.boots||sp.shoe||'#222'), soleC=rgb(sp.sole||'#111'), wideO=id==='jinsu'?.03:(id==='rebecca'?.05:.004);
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
      if(id==='jinsu') d=sm(d,Math.hypot(Math.hypot(x,z)-.082,y+.45)-.024,.02);                                   // 접어 올린 바지단
      if(id==='rebecca') d=sm(d,Math.hypot(Math.hypot(x,z)-.098,y+.55)-.028,.03);
      return yMin(d,y,hemY,.014); },[-.2,-.74,-.2],[.2,.05,.2],.025,MAT.cloth(),(x,y,z)=>tone(legCol,x,y,z,.1));
    /* 신발 */
    const boot=id!=='rebecca', tall=id==='dana'?-.2:-.4, soleH=id==='dana'?.036:.026, soleY=-.73+soleH;
    const upper=(x,y,z)=>{ const ax=Math.abs(x), fy=-.655;
      let d=boot?cap(ax,y,z,0,tall,-.002,0,-.56,-.004,.074,.07):cap(ax,y,z,0,-.5,-.004,0,-.6,-.004,.06,.066);
      const foot=boot?cap(ax,(y-fy)/.9+fy,z,0,fy,-.03,0,fy,.15,.08,.068):cap(ax,(y-fy)/.84+fy,z,0,fy,-.03,0,fy,.16,.064,.058);
      d=sm(d,foot,.04); d=sm(d,ell(ax,y,z,0,boot?-.655:-.652,.2,boot?.07:.06,boot?.056:.048,.07),.03);
      return yMin(d,y,-.72+soleH,.01); };
    solid(sh,upper,[-.18,-.76,-.2],[.18,tall+.06,.34],.0155,boot?MAT.leather():MAT.cloth(),(x,y,z)=>{ if(!boot) return z>.17?rgb('#f6f3ec'):shoeC; return mixc(shoeC,[.26,.23,.21],clamp((y+.5)*-.5,0,1)); });
    solid(sh,(x,y,z)=>rbx(x,y,z,0,soleY,.06,boot?.088:.078,soleH,.19+(boot?0:.02),.024),[-.14,-.76,-.22],[.14,-.64,.34],.014,MAT.rubber(),(x,y,z)=>id==='rebecca'&&y>-.712&&y<-.696?rgb(sp.stripe):soleC);
    if(boot){ for(let i=0;i<4;i++){ const l=prim(sh,new T.CylinderGeometry(.005,.005,.12,6),0xcfc8b8,{r:.6},0,-.5+i*.03,.085-i*.003); l.rotation.z=PI/2; } const rg=prim(sh,new T.TorusGeometry(.076,.006,6,22),0xd9d3c6,{r:.6},0,tall+.012,-.002); rg.rotation.x=PI/2; }
    else { for(let i=0;i<4;i++){ const l=prim(sh,new T.CylinderGeometry(.005,.005,.1,6),0xffffff,{r:.7},0,-.585+i*.014,.075+i*.03); l.rotation.set(.7,0,PI/2); } }
    return {th,sh}; };
  const L=leg(-1), R=leg(1); P.legL=L.th; P.shinL=L.sh; P.legR=R.th; P.shinR=R.sh;

  /* ───────── 팔 ───────── */
  const armX=fem?.245:.305, rolled=id==='jinsu';
  const arm=sx=>{ const a=new T.Group(); a.position.set(sx*(armX-.002),2.4,0); G.add(a);
    const upperF=(x,y,z)=>{ const d=cap(x,y,z,0,0,0,0,-.54,0,.062,.047); return sm(d,sph(x,y,z,0,-.015,0,.07),.05); };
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
  const head=new T.Group(); head.position.set(0,2.88,0); G.add(head); P.head=head;
  const hz=(x,y)=>-.004+RZ*Math.sqrt(Math.max(.02,1-Math.pow(x/RX,2)-Math.pow(y/RY,2)));        // 이마·볼 표면 z
  const skull=(x,y,z)=>{ const ax=Math.abs(x); let d=ell(ax,y,z,0,.004,-.004,RX,RY,RZ); d=sm(d,ell(ax,y,z,0,-.115,.035,sp.male?.172:.152,.1,.15),.07); d=sm(d,sph(ax,y,z,.105,-.075,.11,.058),.05); d=sm(d,sph(ax,y,z,0,-.185,.095,.05),.04);
    d=sm(d,sph(ax,y,z,0,-.078,.208,.0165),.02); d=sm(d,cap(ax,y,z,0,-.015,.196,0,-.078,.206,.011,.0145),.02); d=sm(d,ell(ax,y,z,.203,-.03,-.004,.016,.038,.021),.02); return d; };
  solid(head,skull,[-.27,-.3,-.27],[.27,.28,.3],.012,MAT.skin(),(x,y,z)=>{ const ax=Math.abs(x); let c=SK;
    if(z>.1){ c=mixc(c,rgb('#e8877b'),Math.max(0,1-Math.hypot((ax-.118)/.046,(y+.09)/.034))*.5); c=mixc(c,rgb('#e8a090'),Math.max(0,1-Math.hypot(ax/.02,(y+.078)/.02))*.35); }
    if(ax>.19&&z<.03) c=mixc(c,rgb('#e8a898'),.35); return c; });
  /* 눈썹·입 */
  const browC=new T.MeshStandardMaterial({color:new T.Color(sp.hair),roughness:.5}), lipC=new T.MeshStandardMaterial({color:new T.Color(sp.lip),roughness:.4});
  [-1,1].forEach(s=>{ const bp=[[.05,.068],[.085,.086],[.125,.084],[.15,.064]].map(p=>V(s*p[0],p[1],hz(p[0],p[1])+.006)); const b=new T.Mesh(tube(bp,sp.male?.0085:.0068,.0042,6),browC); head.add(b); });
  const mp=[]; for(let i=0;i<=8;i++){ const t=i/8, x=-.034+.068*t, y=-.138-.006*Math.sin(PI*t)*-1+(-.008*Math.sin(PI*t)); mp.push(V(x,y,hz(x,y)+.002)); } head.add(new T.Mesh(tube(mp,.0036,.0036,5),lipC));
  /* 눈 */
  const white=new T.MeshStandardMaterial({color:'#f7f2ed',roughness:.2}), lashM=new T.MeshStandardMaterial({color:'#120b09',roughness:.5});
  [-1,1].forEach(s=>{ const eg=new T.Group(); eg.position.set(s*.088,-.028,.172); eg.rotation.y=s*.4; head.add(eg);
    const ball=new T.Mesh(new T.SphereGeometry(1,24,18),white); ball.scale.set(.054,.064,.03); eg.add(ball);
    const iris=new T.Mesh(new T.CircleGeometry(.043,32),new T.MeshStandardMaterial({map:irisTex(sp.eye[0],sp.eye[1]),roughness:.15,emissive:0x331a10,emissiveIntensity:.25})); iris.position.set(0,-.004,.0305); iris.scale.set(1,1.16,1); eg.add(iris);
    const hl=new T.MeshBasicMaterial({color:0xffffff}); [[-s*.012,.02,.0315,.0125],[s*.014,-.018,.0315,.006],[s*.004,.034,.0316,.004]].forEach(h=>{ const c=new T.Mesh(new T.CircleGeometry(h[3],16),hl); c.position.set(h[0],h[1],h[2]); eg.add(c); });
    const arc=[]; for(let i=0;i<=14;i++){ const tt=i/14, xo=-.058+.116*tt; arc.push(V(s*xo,.004+.066*Math.pow(Math.sin(PI*tt),.75),.0292)); } eg.add(new T.Mesh(tube(arc,.0042,.0034,5),lashM));
    eg.add(new T.Mesh(tube([V(s*.056,.012,.0292),V(s*.074,.02,.0292),V(s*.088,.036,.0288)],.0034,.0012,4),lashM)); });
  /* 머리카락: 가닥 타래를 하나로 이어 붙인 덩어리 */
  const cap0=(x,y,z,off,low)=>{ const d=ell(x,y,z,0,.008,-.006,RX+off,RY+off,RZ+off), ax=Math.abs(x), front=.125-Math.max(0,ax-.09)*1.7, yl=low+(front-low)*sstep(-.02,.07,z); return yMin(d,y,yl,.014); };
  const hairFn=id==='jinsu'?(x,y,z)=>{ let d=cap0(x,y,z,.02,-.1); d=sm(d,ell(x,y,z,0,-.08,-.1,.235,.2,.19),.05);
      for(const sd of [-1,1]) d=sm(d,chain(x,y,z,[[sd*.19,.03,.02],[sd*.216,-.08,.05],[sd*.205,-.2,.07]],.034,.016),.03);
      for(const [bx,l] of [[-.14,.1],[-.07,.14],[0,.16],[.07,.12],[.13,.09]]) d=sm(d,chain(x,y,z,[[bx*.4,.215,.05],[bx*.8,.15,.17],[bx*1.3+.03,l,.2]],.028,.01),.025);
      for(const bx of [-.13,-.05,.04,.12]) d=sm(d,chain(x,y,z,[[bx,-.06,-.17],[bx*1.1,-.17,-.18],[bx*1.15,-.27,-.15]],.05,.022),.04);
      return d+.0045*Math.sin(Math.atan2(x,z+.04)*17+y*9)+fold(x,y,z,.003); }
    : id==='dana'?(x,y,z)=>{ let d=cap0(x,y,z,.02,-.12), ax=Math.abs(x);
      for(const sd of [-1,1]){ d=sm(d,chain(x,y,z,[[sd*.03,.218,.06],[sd*.1,.16,.185],[sd*.185,.04,.15],[sd*.218,-.1,.065]],.036,.018),.03);
        d=sm(d,chain(x,y,z,[[sd*.215,-.05,.0],[sd*.235,-.5,.03],[sd*.245,-.95,.01]],.046,.014),.035); }
      for(const bx of [-.15,-.09,-.03,.03,.09,.15]) d=sm(d,chain(x,y,z,[[bx,-.02,-.19],[bx*1.05,-.5,-.21],[bx*1.12,-1.0,-.2]],.062,.02),.045);
      return d+.004*Math.sin(Math.atan2(x,z+.04)*21)+fold(x,y,z,.0025); }
    :(x,y,z)=>{ let d=cap0(x,y,z,.02,-.06); d=sm(d,sph(x,y,z,0,.26,-.2,.085),.05);
      for(const sd of [-1,1]) d=sm(d,chain(x,y,z,[[sd*.19,.07,.1],[sd*.205,-.1,.12],[sd*.2,-.22,.1]],.015,.006),.02);
      d=sm(d,cap(x,y,z,0,.18,-.12,0,.27,-.2,.05,.08),.04);
      return d+.004*Math.sin(Math.atan2(x,z+.04)*19+y*8); };
  const hairBox=id==='dana'?[[-.33,-1.1,-.33],[.33,.3,.3]]:(id==='jinsu'?[[-.3,-.34,-.32],[.3,.3,.3]]:[[-.3,-.3,-.34],[.3,.4,.3]]);
  const hairLo=rgb(sp.hl);
  solid(head,hairFn,hairBox[0],hairBox[1],.0155,MAT.hair(),(x,y,z)=>{ const up=clamp(y*3,0,1), st=.5+.5*Math.sin(Math.atan2(x,z+.04)*(id==='dana'?21:17)+y*4); return mixc(shade(HC,.85+.3*st*(1-up*.3)),hairLo,up*.3); });

  /* 머리카락 가닥: 매끈한 덩어리 위에 얹는 가는 타래들 (한 덩어리 메시로 합침) */
  { const hs=[]; let sd=7; const rnd=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
    const mk=(a,p0,p1,drop,spread,wv)=>{ const off=.026, pts=[], N=14, ph=rnd()*6; for(let i=0;i<=N;i++){ const t=i/N, tp=Math.min(1,t/.6), p=p0+(p1-p0)*tp;
        let x=(RX+off)*Math.sin(p)*Math.sin(a), y=.008+(RY+off)*Math.cos(p), z=-.006+(RZ+off)*Math.sin(p)*Math.cos(a);
        if(t>.6){ const k=(t-.6)/.4; y-=drop*k; const o2=1+spread*k; x=x*o2+wv*Math.sin(k*4+ph)*.012; z*=o2; } pts.push(V(x,y,z)); } hs.push(pts); };
    if(id==='jinsu') for(let i=0;i<70;i++){ const a=(i/70)*6.283-PI, front=Math.abs(a)<1.3; mk(a+(rnd()-.5)*.08,.15+rnd()*.3,front?1.0+rnd()*.06:1.7+rnd()*.15,front?0:.14+rnd()*.12,.07,1); }
    if(id==='dana') for(let i=0;i<90;i++){ const a=(i/90)*6.283-PI, front=Math.abs(a)<1.4; if(Math.abs(a)<.06) continue; mk(a+(rnd()-.5)*.06,.15+rnd()*.3,front?(Math.abs(a)<.6?.95:1.1)+rnd()*.08:1.8+rnd()*.12,front?0:(Math.abs(a)>2.3?.95:.8)+rnd()*.2,Math.abs(a)>2.3?.06:.16,.7); }
    if(id==='rebecca') for(let i=0;i<64;i++){ const a=(i/64)*6.283-PI, front=Math.abs(a)<1.2; mk(a+(rnd()-.5)*.06,front?.95+rnd()*.12:1.25+rnd()*.15,.3+rnd()*.1,0,0,0); }
    const sg=[]; hs.forEach(p=>sg.push(tube(p,.0062,.0028,5)));
    const pos=[], idx=[]; let off=0; sg.forEach(g=>{ const p=g.attributes.position.array; for(let i=0;i<p.length;i++) pos.push(p[i]); g.index.array.forEach(q=>idx.push(q+off)); off+=p.length/3; });
    const mg=new T.BufferGeometry(); mg.setAttribute('position',new T.Float32BufferAttribute(pos,3)); mg.setIndex(idx); mg.computeVertexNormals();
    const sc=new T.Color(sp.hl).multiplyScalar(.85); const sm2=new T.Mesh(mg,new T.MeshStandardMaterial({color:sc,roughness:.32,metalness:.05})); sm2.castShadow=true; head.add(sm2); }  /* ───────── 장식 ───────── */
  const mt={m:.85,r:.28}, zfA=(x,y)=>frontZ(apronFn,x,y);
  const strapGeo=(pts,r)=>new T.Mesh(tube(pts,r,r,6),new T.MeshStandardMaterial({color:id==='dana'?0x2c2826:new T.Color(sp.apron),roughness:.85}));
  if(id==='jinsu'||id==='rebecca'){ const bx=id==='rebecca'?.175:.14; [-1,1].forEach(s=>G.add(strapGeo(shoulderPts(s*bx,2.38,.12,3.05,16,.012).map(p=>p),.017))); }
  if(id==='dana'){ [-1,1].forEach(s=>G.add(strapGeo(shoulderPts(s*.12,2.3,.0,3.05,16,.012),.018))); }
  if(id==='jinsu'){ [-1,1].forEach(s=>{ const z=zfA(s*.135,2.36); const rg=prim(G,new T.TorusGeometry(.034,.011,10,18),0xc0a050,mt,s*.135,2.36,z+.004); prim(G,new T.BoxGeometry(.05,.07,.012),0x6a3d1e,{r:.55},s*.135,2.43,zfA(s*.135,2.43)+.004); });
    const tw=prim(G,new T.BoxGeometry(.13,.3,.026),0xb0b7c4,{r:.9},-.285,1.56,.07); tw.rotation.set(.04,-.12,.07); prim(G,new T.BoxGeometry(.131,.035,.028),0x707887,{r:.9},-.288,1.44,.07).rotation.set(.04,-.12,.07);
    const br=prim(P.armL.userData.el,new T.TorusGeometry(.044,.007,8,24),0xd4d4dc,{m:.9,r:.22},0,-.44,0); br.rotation.x=PI/2;
    [-1,1].forEach(s=>{ const c=prim(G,new T.BoxGeometry(.1,.05,.012),0xd0ba9c,{r:.85},s*.075,2.53,.145); c.rotation.set(-.6,s*.3,-s*.5); }); }
  if(id==='dana'){ const belt=[]; for(let i=0;i<=40;i++){ const a=(i/40-.5)*PI*1.9, x=Math.sin(a)*.222, y=1.765; belt.push(V(x,y,frontZ(apronFn,x,y)+.004)); }
    prim(G,tube(belt,.018,.018,6),0x3a2a1e,{r:.45}); prim(G,new T.BoxGeometry(.065,.05,.018),0xcaa85a,mt,0,1.765,zfA(0,1.765)+.012);
    const ch=[]; for(let i=0;i<=8;i++) ch.push(V(.2+Math.sin(i/8*3)*.012,1.76-i*.026,zfA(.2,1.7)+.012)); prim(G,tube(ch,.0045,.0045,5),0xc9c9d2,mt); prim(G,new T.TorusGeometry(.018,.006,6,12),0xd4b060,mt,.2,1.54,zfA(.2,1.7)+.012);
    prim(G,new T.BoxGeometry(.13,.1,.016),0x2c2826,{r:.85},.17,1.45,zfA(.17,1.45)+.004).rotation.y=.4;
    [-1,1].forEach(s=>prim(G,new T.TorusGeometry(.022,.007,8,14),0xb08a3a,mt,s*.12,2.33,frontZ(apronFn,s*.12,2.33)+.006)); }
  if(id==='rebecca'){ const bagC=0x6a4426, st=shoulderPts(.19,2.38,3.05,.5,10,.012);
    for(let i=1;i<=12;i++){ const t=i/12, x=.19-t*.5, y=2.47-t*1.08; st.push(V(x,y,frontZ((xx,yy,zz)=>core(xx,yy,zz)-.034,x,y)+.012)); }
    G.add(new T.Mesh(tube(st,.02,.02,6),new T.MeshStandardMaterial({color:bagC,roughness:.5})));
    prim(G,new T.BoxGeometry(.3,.26,.11),bagC,{r:.5},-.4,1.36,.03).rotation.y=-.08; prim(G,new T.BoxGeometry(.3,.13,.115),0x7c5230,{r:.5},-.4,1.44,.03).rotation.y=-.08; prim(G,new T.CylinderGeometry(.016,.016,.02,10),0xc9ae6a,mt,-.4,1.36,.092).rotation.x=PI/2;
    [-1,1].forEach(s=>prim(G,new T.TorusGeometry(.024,.007,8,14),0xa07a38,mt,s*.14,2.38,frontZ(apronFn,s*.14,2.38)+.004));
    const cm=new T.Group(); cm.position.set(0,-.55,.07); prim(cm,new T.BoxGeometry(.2,.12,.09),0x1d1d20,{r:.4}); prim(cm,new T.BoxGeometry(.2,.04,.092),0xc3c7cc,{m:.9,r:.22},0,.045,0); prim(cm,new T.CylinderGeometry(.045,.05,.08,22),0x1d1d20,{r:.35},0,-.01,.08).rotation.x=PI/2; prim(cm,new T.CircleGeometry(.036,20),0x1b2a3a,{r:.08,m:.4},0,-.01,.121); P.armR.userData.el.add(cm);
    const cs=[]; for(let i=0;i<=10;i++){ const t=i/10; cs.push(V(.09-Math.sin(t*3.14)*.05,-.52+t*.2,.06)); } prim(P.armR.userData.el,tube(cs,.008,.008,5),0x3a2418,{r:.6}); }
  const glass=prim(P.armR.userData.el,new T.CylinderGeometry(.07,.055,.2,12),0xffb040,{r:.4},0,-.42,.09); glass.material.transparent=true; glass.material.opacity=.85; glass.material.emissive=new T.Color(0x884400); glass.material.emissiveIntensity=.5; glass.visible=false; P.glass=glass;
  P.G=G; P.gs=G.scale.y; P.tris=tris; P.buildMs=Math.round(performance.now()-t0);
  return {group:root,parts:P,hip:HP*sp.scale}; }
window.makeCharFigure=makeCharFigure;
})();
