/* chars.js — 노위스키 바텐더 3명용 고품질 3D 캐릭터 (약 7~8등신, 큰 눈, 가닥 헤어, 의상 디테일)
   makeCharFigure({fig:'jinsu'|'dana'|'rebecca'}) → {group, parts, hip}  (기존 makeCharReal 과 같은 모양이라 animChar 가 그대로 움직여요) */
(function(){
const T=THREE;
const RX=.205, RY=.225, RZ=.215;                 // 머리 반지름
function rng(seed){ let s=(seed>>>0)||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; }; }

/* ── 재료 ── */
function M(c,o){ o=o||{}; const P={color:c,roughness:o.r==null?.8:o.r,metalness:o.m||0,side:o.side||T.FrontSide};
  if(o.map) P.map=o.map; if(o.bump){ P.bumpMap=o.bump; P.bumpScale=o.bs||.015; } if(o.emi){ P.emissive=new T.Color(o.emi); P.emissiveIntensity=o.ei||.2; }
  if(o.cc){ P.clearcoat=o.cc; P.clearcoatRoughness=.4; return new T.MeshPhysicalMaterial(P); }
  return new T.MeshStandardMaterial(P); }
function canvasTex(w,h,draw,rep){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; if(rep) t.repeat.set(rep[0],rep[1]); t.anisotropy=4; return t; }
/* 천 질감: 올 무늬 + 잔 얼룩 (색상용, 요철용) */
function fabric(hex,o){ o=o||{}; const r=rng(o.seed||7);
  const map=canvasTex(256,256,(g,w,h)=>{ g.fillStyle=hex; g.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++){ g.fillStyle=`rgba(${r()<.5?255:0},${r()<.5?255:0},${r()<.5?255:0},${.02+r()*.045})`; g.fillRect(r()*w,r()*h,1+r()*2,1+r()*2); }
    if(o.weave){ g.strokeStyle='rgba(0,0,0,.07)'; for(let i=0;i<w;i+=4){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,h); g.stroke(); g.beginPath(); g.moveTo(0,i); g.lineTo(w,i); g.stroke(); } }
    if(o.splat){ for(let i=0;i<o.splat;i++){ const x=r()*w,y=r()*h,s=.8+r()*3; g.fillStyle=`rgba(${o.sc||'226,214,190'},${.35+r()*.5})`; g.beginPath(); g.ellipse(x,y,s*(.6+r()),s*(.6+r()),r()*3,0,6.3); g.fill(); if(r()<.35){ g.fillRect(x,y,1,3+r()*9); } } }
    if(o.wear){ for(let i=0;i<o.wear;i++){ g.fillStyle=`rgba(255,255,255,${.015+r()*.03})`; g.fillRect(r()*w,r()*h,10+r()*40,6+r()*20); } } },o.rep||[2,2]);
  const bump=canvasTex(128,128,(g,w,h)=>{ g.fillStyle='#808080'; g.fillRect(0,0,w,h); for(let i=0;i<1600;i++){ const v=100+r()*60|0; g.fillStyle=`rgb(${v},${v},${v})`; g.fillRect(r()*w,r()*h,1,1+r()*2); } g.strokeStyle='rgba(255,255,255,.18)'; for(let i=0;i<w;i+=3){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,h); g.stroke(); } },o.rep||[2,2]);
  return M('#ffffff',{map,bump,bs:.012,r:o.r==null?.88:o.r,side:o.side}); }

/* ── 지오메트리 도우미 ── */
function merge(list){ const pos=[],nor=[],idx=[]; let off=0;
  list.forEach(g=>{ const p=g.attributes.position,n=g.attributes.normal; for(let i=0;i<p.count;i++){ pos.push(p.getX(i),p.getY(i),p.getZ(i)); nor.push(n.getX(i),n.getY(i),n.getZ(i)); }
    if(g.index){ for(let i=0;i<g.index.count;i++) idx.push(g.index.getX(i)+off); } else { for(let i=0;i<p.count;i++) idx.push(i+off); } off+=p.count; g.dispose(); });
  const G=new T.BufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute(pos,3)); G.setAttribute('normal',new T.Float32BufferAttribute(nor,3)); G.setIndex(idx); return G; }
function tube(pts,r0,r1,rad){ rad=rad||5; const n=pts.length, pos=[], idx=[]; const t=new T.Vector3(), nx=new T.Vector3(), by=new T.Vector3(), ref=new T.Vector3();
  for(let i=0;i<n;i++){ t.copy(pts[Math.min(n-1,i+1)]).sub(pts[Math.max(0,i-1)]).normalize(); ref.set(0,1,0); if(Math.abs(t.y)>.92) ref.set(1,0,0);
    nx.crossVectors(t,ref).normalize(); by.crossVectors(t,nx); const r=r0+(r1-r0)*(i/(n-1));
    for(let k=0;k<rad;k++){ const a=k/rad*6.2832, c=Math.cos(a)*r, s=Math.sin(a)*r; pos.push(pts[i].x+nx.x*c+by.x*s, pts[i].y+nx.y*c+by.y*s, pts[i].z+nx.z*c+by.z*s); } }
  for(let i=0;i<n-1;i++) for(let k=0;k<rad;k++){ const a=i*rad+k, b=i*rad+(k+1)%rad, c=(i+1)*rad+k, d=(i+1)*rad+(k+1)%rad; idx.push(a,c,b,b,c,d); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function curvePts(ctrl,N){ return new T.CatmullRomCurve3(ctrl.map(a=>new T.Vector3(a[0],a[1],a[2]))).getPoints(N||14); }
function rbox(w,h,d,r,bev){ const s=new T.Shape(), x=-w/2, y=-h/2; r=Math.min(r,w/2,h/2); s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h); s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y);
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:bev||.006,bevelSize:bev||.006,bevelSegments:2,curveSegments:6}); g.translate(0,0,-d/2); return g; }
/* 주름: 정점을 법선 방향으로 살짝 일렁이게 */
function wrinkle(g,amp,fq,seed){ g.computeVertexNormals(); const p=g.attributes.position, n=g.attributes.normal; seed=seed||0;
  for(let i=0;i<p.count;i++){ const x=p.getX(i),y=p.getY(i),z=p.getZ(i); const w=Math.sin(x*fq*1.3+y*fq*.7+seed)+Math.sin(y*fq*1.9-z*fq*1.1+seed*2)*.6+Math.sin(z*fq*2.3+x*fq*.5-seed)*.4;
    p.setXYZ(i,x+n.getX(i)*w*amp,y+n.getY(i)*w*amp*.6,z+n.getZ(i)*w*amp); } g.computeVertexNormals(); return g; }
const add=(par,geo,m,x,y,z)=>{ const me=new T.Mesh(geo,m); me.position.set(x||0,y||0,z||0); me.castShadow=true; me.receiveShadow=true; me.userData.noOutline=true; par.add(me); return me; };
const ell=(par,m,rx,ry,rz,x,y,z,seg)=>{ const me=add(par,new T.SphereGeometry(1,seg||22,16),m,x,y,z); me.scale.set(rx,ry,rz); return me; };
const lathe=(prof,seg)=>new T.LatheGeometry(prof.map(a=>new T.Vector2(a[0],a[1])),seg||36);
const wrapG=(rt,rb,h,arc,seg,hs)=>new T.CylinderGeometry(rt,rb,h,seg||40,hs||10,true,-arc/2,arc);

/* ── 머리 위 점 ── */
const hp=(u,v,k)=>[RX*k*Math.sin(u)*Math.sin(v), RY*k*Math.cos(u), RZ*k*Math.sin(u)*Math.cos(v)];

/* ── 머리카락 가닥 ── */
function strand(r,o){ const N=o.n||16, pts=[], ph=(o.coh!=null)?o.v0*o.coh+r()*.5:r()*6.283, arcU=Math.max(.001,(o.uEnd-o.u0)*.225);
  for(let i=0;i<=N;i++){ const t=i/N, s=o.len*t, v=o.v0+(o.wave||0)*Math.sin(t*(o.freq||3)*6.283+ph)*Math.min(1,t*2);
    let x,y,z; if(s<=arcU){ const u=o.u0+(o.uEnd-o.u0)*(s/arcU); [x,y,z]=hp(u,v,o.k); }
    else { const b=hp(o.uEnd,v,o.k), rem=s-arcU; x=b[0]*(1+rem*(o.flare||0)); y=b[1]-rem; z=b[2]-rem*(o.back||0); if(o.curl){ x+=Math.sin(rem*18+ph)*o.curl; z+=Math.cos(rem*18+ph)*o.curl*.6; } }
    pts.push(new T.Vector3(x,y,z)); }
  return tube(pts,o.r0||.018,o.r1||.005,5); }
function hairCaps(par,m,uFront){ // 두피 덮개: 윗머리 전체 + 옆·뒤
  const a=new T.SphereGeometry(1,40,20,0,6.2832,0,.93); const top=add(par,a,m); top.scale.set(RX*1.045,RY*1.045,RZ*1.045);
  const b=new T.SphereGeometry(1,40,14,Math.PI*0.5+.9,6.2832-1.8,0.9,.9); const back=add(par,b,m); back.scale.set(RX*1.045,RY*1.045,RZ*1.045); }
function hairMat(c){ return M(c,{r:.38,m:.08,cc:.35}); }

function buildHair(kind,col,P){ const r=rng(kind.length*101+7), g=new T.Group(), hm=hairMat(col), S=[], front=(o)=>S.push(strand(r,o));
  hairCaps(g,hm);
  if(kind==='wavy'){ // 진수: 중간 길이 웨이브
    for(let i=0;i<120;i++){ const v=r()*6.283; if(Math.cos(v)>.55&&Math.abs(Math.sin(v))<.7) continue; front({u0:.2+r()*.9,v0:v,uEnd:1.7,len:.4+r()*.2+(Math.abs(Math.cos(v))<.5?.1:0),k:1.05+r()*.07,wave:.1,freq:1+r()*.4,curl:0,flare:.5,back:.1,r0:.022,r1:.006,coh:1.1}); }
    for(let i=0;i<26;i++){ const side=i%2?1:-1, a=.1+r()*.55; S.push(tube(curvePts([hp(.15,side*(.1+r()*.4),1.06),hp(.6,side*(.15+r()*.3),1.1),[side*(.12+r()*.1),.1-r()*.03,.22],[side*(.16+r()*.1),-.02-r()*.05,.2+r()*.02]],12),.011,.003,5)); }
    for(let i=0;i<34;i++){ const v=(r()-.5)*1.5, sd=v>0?1:-1, e=.06+r()*.07; S.push(tube(curvePts([hp(.3,v,1.06),hp(.7,v*.85,1.1),hp(.95,v*.7+sd*.25,1.12),[v*.18+sd*(.08+r()*.07),e,.2-Math.abs(v)*.03]],12),.016,.0045,5)); } }
  else if(kind==='long'){ // 다나: 긴 생머리 + 가운데 가르마
    for(let i=0;i<150;i++){ const v=r()*6.283; if(Math.cos(v)>.35&&Math.abs(Math.sin(v))<.85) continue; front({u0:.15+r()*.9,v0:v,uEnd:1.7,len:.95+r()*.5,k:1.05+r()*.06,wave:.045,freq:1.2+r(),flare:.05,back:.16,n:22}); }
    for(let i=0;i<34;i++){ const side=i%2?1:-1, j=(i>>1)/17; S.push(tube(curvePts([hp(.12,side*.04,1.07),hp(.55,side*(.18+j*.25),1.11),hp(1.0,side*(.7+j*.5),1.12),[side*.215,-.1,.12],[side*.225,-.45-r()*.2,.06],[side*.235,-.9-r()*.3,.0]],20),.0105,.0032,5)); } }
  else { // 레베카: 똑똑 올린 번 + 얼굴 옆 잔머리
    const bc=[0,.26,-.19];
    for(let i=0;i<70;i++){ const v=r()*6.283; if(Math.cos(v)<-.9) continue; const u0=.7+r()*.55; S.push(tube(curvePts([hp(u0,v,1.045),hp(u0*.6,v*.8,1.09),hp(.35,v*.5,1.1),[bc[0]+(r()-.5)*.08,bc[1]+(r()-.5)*.05,bc[2]+(r()-.5)*.05]],12),.0095,.004,5)); }
    for(let k=0;k<9;k++){ const a=k/9*6.283, pts=[]; for(let i=0;i<=18;i++){ const t=i/18, aa=a+t*7.5, rr=.085-t*.045; pts.push(new T.Vector3(bc[0]+Math.cos(aa)*rr,bc[1]+Math.sin(aa)*rr*.85,bc[2]-t*.04+Math.sin(aa*2)*.01)); } S.push(tube(pts,.017,.012,6)); }
    for(let i=0;i<20;i++){ const side=i%2?1:-1, j=r(); S.push(tube(curvePts([hp(.3,side*(.1+j*.3),1.07),hp(.8,side*(.4+j*.4),1.11),[side*(.19+j*.02),.0,.14],[side*(.2),-.12-r()*.08,.14],[side*(.19),-.2-r()*.08,.12]],14),.0085,.002,5)); }
    for(let i=0;i<9;i++){ const x=(r()-.5)*.2; S.push(tube(curvePts([[x,-.1,-.2],[x*1.1,-.2-r()*.04,-.19],[x*1.2,-.28-r()*.06,-.17]],8),.007,.002,5)); } }
  const mesh=add(g,merge(S),hm); mesh.castShadow=true; P.hairMesh=mesh; return g; }

/* ── 얼굴 ── */
function irisTex(c1,c2){ return canvasTex(128,128,(g,w,h)=>{ const gr=g.createRadialGradient(64,70,6,64,64,60); gr.addColorStop(0,'#0b0605'); gr.addColorStop(.28,c1); gr.addColorStop(.8,c2); gr.addColorStop(1,'#0a0605'); g.fillStyle=gr; g.beginPath(); g.arc(64,64,62,0,6.3); g.fill();
  const lg=g.createLinearGradient(0,64,0,128); lg.addColorStop(0,'rgba(255,255,255,0)'); lg.addColorStop(1,'rgba(255,230,190,.45)'); g.fillStyle=lg; g.beginPath(); g.arc(64,64,56,0,6.3); g.fill();
  g.fillStyle='#0b0605'; g.beginPath(); g.ellipse(64,62,20,24,0,0,6.3); g.fill(); g.strokeStyle='rgba(255,255,255,.12)'; for(let i=0;i<24;i++){ const a=i/24*6.283; g.beginPath(); g.moveTo(64+Math.cos(a)*24,64+Math.sin(a)*24); g.lineTo(64+Math.cos(a)*52,64+Math.sin(a)*52); g.stroke(); } }); }
function buildFace(head,sp,skinM,hairCol){ const sid=[-1,1];
  const white=M('#f7f2ee',{r:.25}), lash=M('#120b09',{r:.5}), browM=M(hairCol,{r:.6});
  sid.forEach(s=>{ const eg=new T.Group(); eg.position.set(s*.088,-.028,.178); eg.rotation.y=s*.42; head.add(eg);
    ell(eg,white,.054,.063,.026,0,0,0); // 흰자
    const it=irisTex(sp.eye[0],sp.eye[1]); const iris=add(eg,new T.CircleGeometry(.043,32),new T.MeshStandardMaterial({map:it,roughness:.15,metalness:0,emissive:0x331a10,emissiveIntensity:.25}),0,-.004,.0255); iris.scale.set(1,1.16,1);
    const hl=new T.MeshBasicMaterial({color:0xffffff}); add(eg,new T.CircleGeometry(.0125,16),hl,-s*.012,.02,.0265); add(eg,new T.CircleGeometry(.006,12),hl,s*.014,-.018,.0265); add(eg,new T.CircleGeometry(.004,10),hl,s*.004,.034,.0266);
    const sh=add(eg,new T.CircleGeometry(.05,24),new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.18,depthWrite:false}),0,.03,.0257); sh.scale.set(1,.5,1); // 윗눈꺼풀 그림자
    const arc=[]; for(let i=0;i<=14;i++){ const a=2.95-i/14*2.75; arc.push(new T.Vector3(Math.cos(a)*.058*s,Math.sin(a)*.068+.002,.0235+Math.sin(a)*.002)); }
    arc.push(new T.Vector3(.072*s*-1*-1,.0,.0235)); add(eg,tube(arc,.0055,.0032,5),lash); const wing=[new T.Vector3(-.056*s,.01,.0235),new T.Vector3(-.07*s,.02,.0235),new T.Vector3(-.086*s,.034,.023)]; add(eg,tube(wing,.0035,.0012,4),lash);
    const low=[]; for(let i=0;i<=8;i++){ const a=3.6+i/8*1.9; low.push(new T.Vector3(Math.cos(a)*.05*s,Math.sin(a)*.058,.0235)); } add(eg,tube(low,.0018,.0012,4),new T.MeshBasicMaterial({color:0x6a4034}));
    const bw=sp.brow||1; add(head,tube(curvePts([[s*.05,.078,.2],[s*.095,.09*bw+(1-bw)*.08,.192],[s*.14,.072,.172]],8),.0042,.0022,5),browM);
    add(head,new T.CircleGeometry(.032,16),new T.MeshBasicMaterial({color:sp.blush||0xf09a8e,transparent:true,opacity:.28,depthWrite:false}),s*.118,-.088,.168).rotation.y=s*.55; // 볼 홍조
    ell(head,skinM,.016,.04,.02,s*.205,-.03,-.005); }); // 귀
  ell(head,skinM,.018,.022,.02,0,-.075,.212); // 코
  const lip=M(sp.lip||'#c8665e',{r:.35}); add(head,tube(curvePts([[-.04,-.128,.19],[-.015,-.139,.2],[.015,-.139,.2],[.04,-.128,.19]],8),.0048,.0045,5),lip); if(sp.smile){ add(head,tube(curvePts([[-.05,-.122,.184],[0,-.152,.2],[.05,-.122,.184]],8),.0058,.0048,5),lip); } }

/* ── 신발 ── */
function boot(par,sx,sole,leather,o){ const g=new T.Group(); par.add(g);
  const shaft=add(g,lathe([[.0,.22],[.1,.22],[.112,.19],[.12,.12],[.125,.02],[.0,.0]],24),leather,0,-.3,0); shaft.scale.set(1,1,1);
  const foot=ell(g,leather,.128,.085,.2,0,-.62,.075); const toe=ell(g,leather,.125,.08,.12,0,-.63,.19);
  const so=add(g,rbox(.27,.07,.5,.09,.012),sole,0,-.715,.06+.04); so.rotation.x=Math.PI/2; so.rotation.set(Math.PI/2,0,0); so.scale.set(1,1,1);
  const soleG=add(g,new T.BoxGeometry(.265,.065,.5),sole,0,-.7,.09); soleG.visible=false;
  for(let i=0;i<5;i++){ const l=add(g,new T.BoxGeometry(.13,.012,.012),M('#d8d2c6',{r:.7}),0,-.5+i*.0,.12); l.visible=false; }
  return g; }
function sneaker(par,body,sole,o){ const g=new T.Group(); par.add(g);
  const up=ell(g,body,.115,.085,.21,0,-.628,.085); const hl=ell(g,body,.1,.1,.1,0,-.58,-.02);
  const cap=ell(g,M('#f2efe8',{r:.5}),.108,.07,.085,0,-.64,.205); const tong=add(g,rbox(.1,.17,.025,.04,.006),body,0,-.54,.09); tong.rotation.x=-.5;
  add(g,rbox(.26,.5,.05,.1,.01),sole,0,-.715,.095).rotation.x=Math.PI/2; const st=add(g,new T.BoxGeometry(.262,.016,.5),M('#c0392b',{r:.5}),0,-.7,.095);
  for(let i=0;i<4;i++){ const l=add(g,new T.CylinderGeometry(.006,.006,.12,6),M('#fff',{r:.6}),0,-.565+i*.0,.15-i*.03); l.rotation.z=Math.PI/2; l.position.y=-.56+i*.02; }
  add(g,new T.CircleGeometry(.018,16),M('#2a2a2a'),.117,-.62,-.01).rotation.y=Math.PI/2; return g; }

/* ── 본체 ── */
const SPEC={
  jinsu:{male:true,scale:1.05,skin:'#ecc7a2',hair:'#171210',hairKind:'wavy',eye:['#6b4a32','#2a1a12'],brow:1,lip:'#b4766a',
    shirt:'#cbb596',pants:'#2d2927',apron:'#2b2826',boots:'#1d1816',sole:'#0f0d0c'},
  dana:{male:false,scale:.96,skin:'#f2d4b8',hair:'#1b1311',hairKind:'long',eye:['#5a3e2e','#20140e'],brow:1,lip:'#c4605e',smile:false,
    shirt:'#f4f0ea',dress:'#2c2826',tights:'#3b3331',boots:'#1d1816',sole:'#0f0d0c'},
  rebecca:{male:false,scale:.96,skin:'#f0cdb0',hair:'#241a15',hairKind:'bun',eye:['#6a4a34','#26170f'],brow:1,lip:'#c26a5e',smile:true,
    shirt:'#cbb99d',apron:'#a8692c',pants:'#ece7dd',shoe:'#f1ede4',sole:'#efe9dd'}
};

function makeCharFigure(o){ const sp=SPEC[o.fig]||SPEC.jinsu, fem=!sp.male, root=new T.Group(), G=new T.Group(), P={fig:true}; root.add(G); const HP=1.45;
  G.scale.setScalar(sp.scale);
  const skinM=M(sp.skin,{r:.55,emi:'#3a1608',ei:.18}), tx=fem?.92:1.08, dz=.8;
  const shirtM=fabric(sp.shirt,{seed:3,weave:true,rep:[3,3],wear:40});
  /* 다리 */
  const legMat=fem&&sp.tights?M(sp.tights,{r:.62}):(sp.pants?fabric(sp.pants,{seed:5,weave:true,rep:[2,3],wear:50}):skinM);
  const shoeM=M(sp.boots||sp.shoe||'#222',{r:.42,cc:.25}), soleM=M(sp.sole||'#111',{r:.7});
  const wide=sp.male?1.28:(o.fig==='rebecca'?1.42:1.0);
  const leg=(sx)=>{ const th=new T.Group(); th.position.set(sx*.15,HP,0); G.add(th);
    ell(th,legMat,.15*wide,.15*wide,.15*wide,0,0,0);
    const tg=new T.CylinderGeometry(.14*wide,.1*wide,.74,22,8); if(sp.pants) wrinkle(tg,.006,9,sx); add(th,tg,legMat,0,-.37,0);
    if(o.fig==='rebecca'){ const pk=add(th,rbox(.13,.17,.05,.02,.007),fabric(sp.pants,{seed:9,weave:true}),sx*.1,-.3,.0); pk.position.set(sx*.1,-.3,.19*wide/1.42+.05); pk.rotation.y=sx*.18; add(th,new T.CylinderGeometry(.012,.012,.012,10),M('#b9b2a2',{m:.6,r:.3}),sx*.1,-.25,.25).rotation.x=Math.PI/2; }
    const sh=new T.Group(); sh.position.set(0,-.72,0); th.add(sh);
    ell(sh,legMat,.105*wide,.105*wide,.105*wide,0,0,0);
    const sg=new T.CylinderGeometry(.1*wide,(sp.male?.1:.075)*wide,.6,22,6); if(sp.pants) wrinkle(sg,.005,10,sx+2); add(sh,sg,legMat,0,-.31,0);
    if(sp.male){ add(sh,new T.CylinderGeometry(.128*wide,.132*wide,.08,22),fabric(sp.pants,{seed:11}),0,-.5,0); } // 접어 올린 밑단
    if(o.fig==='rebecca'){ const f=sneaker(sh,M(sp.shoe,{r:.55}),soleM); } else { const bt=add(sh,lathe([[.0,.3],[.113,.3],[.122,.26],[.128,.12],[.13,-.02],[.0,-.04]],24),shoeM,0,-.43,0); bt.scale.set(1,1,1);
      ell(sh,shoeM,.13,.085,.2,0,-.62,.085); ell(sh,shoeM,.123,.075,.11,0,-.64,.19);
      add(sh,rbox(.245,.47,.06,.1,.012),soleM,0,-.72,.095).rotation.x=Math.PI/2; add(sh,new T.TorusGeometry(.128,.007,6,22),M('#d8d2c6',{r:.6}),0,-.4,0).rotation.x=Math.PI/2;
      for(let i=0;i<4;i++){ const l=add(sh,new T.CylinderGeometry(.007,.007,.14,6),M('#c9c2b4',{r:.6}),0,-.52+i*.032,.12); l.rotation.z=Math.PI/2; l.position.z=.125-i*.006; } }
    return {th,sh}; };
  const L=leg(-1), R=leg(1); P.legL=L.th; P.shinL=L.sh; P.legR=R.th; P.shinR=R.sh;
  /* 골반 + 몸통 */
  const pelM=fem&&sp.tights?legMat:legMat; const pel=ell(G,pelM,.3*(fem?1:1.05),.2,.2,0,HP+.1,0);
  const tp=fem?[[.0,1.46],[.27,1.5],[.285,1.6],[.215,1.8],[.2,1.9],[.245,2.15],[.255,2.3],[.19,2.46],[.085,2.54],[0,2.56]]
             :[[.0,1.46],[.26,1.5],[.275,1.6],[.245,1.8],[.24,1.9],[.28,2.15],[.29,2.3],[.21,2.46],[.09,2.54],[0,2.56]];
  const tg=lathe(tp.map(a=>[a[0]+.006,a[1]]),40); tg.scale(tx,1,dz); wrinkle(tg,.005,10,4); add(G,tg,shirtM);
  const skinT=add(G,lathe([[0,2.5],[.1,2.52],[.1,2.62],[0,2.62]],18),skinM); // 목
  add(G,new T.CylinderGeometry(.066,.078,.14,18),skinM,0,2.58,0);
  /* 앞치마 / 원피스 / 벨트 등 의상 */
  const apM=(c,seed,extra)=>fabric(c,Object.assign({seed,weave:true,rep:[2,2],side:T.DoubleSide,wear:60},extra||{}));
  if(o.fig==='jinsu'){
    const ap=apM(sp.apron,21,{splat:46,sc:'214,204,184'}); const bib=wrapG(.282,.285,.62,2.0,40,10); wrinkle(bib,.006,9,1); const b=add(G,bib,ap,0,2.17,0); b.scale.set(tx,1,dz*1.02);
    const sk=wrapG(.29,.34,.62,3.2,44,10); wrinkle(sk,.008,8,3); const s2=add(G,sk,ap,0,1.7,0); s2.scale.set(tx,1,dz*1.02);
    const pk=add(G,rbox(.3,.22,.025,.03,.008),ap,0,2.08,.225); [-1,1].forEach(s=>{ add(G,new T.CylinderGeometry(.012,.012,.014,10),M('#b09050',{m:.8,r:.3}),s*.12,2.16,.24).rotation.x=Math.PI/2; });
    [-1,1].forEach(s=>{ const st=add(G,rbox(.055,.5,.012,.01,.004),ap,s*.17*tx/1.2*1.12,2.37,.07); st.rotation.set(-.06,0,s*.11); const rg=add(G,new T.TorusGeometry(.036,.011,10,18),M('#c0a050',{m:.85,r:.28}),s*.15*1.1,2.2,.235); rg.rotation.y=Math.PI*.05; add(G,rbox(.05,.07,.012,.01,.004),M('#6a3d1e',{r:.55}),s*.15*1.1,2.27,.228); });
    const tw=add(G,rbox(.15,.34,.02,.015,.006),fabric('#aab1c0',{seed:2,weave:true}),-.27,1.52,.2); tw.rotation.set(.05,.15,.1);
    [-1,1].forEach(s=>{ const a=add(G,new T.TorusGeometry(.012,.004,6,10),M('#b0b0b8',{m:.8,r:.3}),s*.17,1.9,.26); });
    /* 벌어진 셔츠 칼라 */
    [-1,1].forEach(s=>{ const c=add(G,rbox(.1,.13,.012,.01,.004),shirtM,s*.095,2.5,.18); c.rotation.set(-.35,s*.3,-s*.4); });
    add(G,new T.BoxGeometry(.14,.3,.02),skinM,0,2.38,.205).rotation.x=-.1;
  } else if(o.fig==='dana'){
    const dm=apM(sp.dress,31,{splat:18,sc:'180,150,110'}); const top=wrapG(.265,.26,.62,5.4,44,10); wrinkle(top,.004,10,2); add(G,top,dm,0,2.05,0).scale.set(tx,1,dz*1.03);
    const sk=new T.CylinderGeometry(.27,.42,.6,44,10,true); wrinkle(sk,.01,7,6); const sr=add(G,sk,dm,0,1.38,0); sr.scale.set(1.0,1,.82); // 치마
    const bt=add(G,new T.TorusGeometry(1,.028,8,44),M('#3a2a1e',{r:.45,cc:.3}),0,1.76,0); bt.rotation.x=Math.PI/2; bt.scale.set(.27*tx,.205*dz*1.35,1); add(G,rbox(.07,.055,.02,.008,.004),M('#caa85a',{m:.9,r:.25}),0,1.76,.205);
    const chain=[]; for(let i=0;i<=8;i++) chain.push(new T.Vector3(.22+Math.sin(i/8*3)*.015,1.76-i*.028,.17)); add(G,tube(chain,.0045,.0045,5),M('#c9c9d2',{m:.9,r:.25})); add(G,new T.TorusGeometry(.02,.006,6,12),M('#d4b060',{m:.9,r:.25}),.22,1.52,.17);
    [-1,1].forEach(s=>{ const st=add(G,rbox(.04,.52,.012,.008,.004),dm,s*.13*tx/1.2*1.08,2.37,.08); st.rotation.set(-.04,0,s*.05); add(G,new T.TorusGeometry(.024,.007,8,14),M('#b08a3a',{m:.85,r:.3}),s*.14,2.31,.215); });
    add(G,rbox(.14,.12,.02,.012,.006),dm,.2,1.5,.25).rotation.set(0,.4,0);
  } else { // rebecca
    const ap=apM(sp.apron,41,{splat:26,sc:'240,226,196'}); const bib=wrapG(.283,.288,.7,2.9,40,10); wrinkle(bib,.007,9,2); add(G,bib,ap,0,2.12,0).scale.set(tx,1,dz*1.03);
    const sk=wrapG(.3,.34,.55,3.3,44,10); wrinkle(sk,.008,8,5); add(G,sk,ap,0,1.65,0).scale.set(tx,1,dz*1.03);
    [-1,1].forEach(s=>{ const st=add(G,rbox(.05,.62,.012,.01,.004),ap,s*.14*tx/1.2*1.05,2.3,.1); st.rotation.set(-.06,0,s*.07); add(G,new T.TorusGeometry(.024,.007,8,14),M('#a07a38',{m:.85,r:.3}),s*.14,2.38,.22); });
    add(G,rbox(.22,.16,.022,.02,.008),ap,.0,1.58,.236); { const bl=add(G,new T.TorusGeometry(1,.022,8,44),M('#5a3a20',{r:.5,cc:.2}),0,1.72,0); bl.rotation.x=Math.PI/2; bl.scale.set(.29*tx,.23*dz*1.3,1); }
    const bagF=M('#6a4426',{r:.5,cc:.25}); const st=add(G,new T.CylinderGeometry(.022,.022,1.5,8),bagF,-.02,1.95,.05); st.rotation.set(.0,0,-.62); st.scale.set(1,1,.45); st.visible=false;
    const strap=[]; for(let i=0;i<=16;i++){ const t=i/16; strap.push(new T.Vector3(.34-t*.82+Math.sin(t*3.1)*.01,2.52-t*1.15,.17*(1-Math.abs(t-.5)*.9)+.09)); } add(G,tube(strap,.026,.026,6),bagF);
    const bag=add(G,rbox(.3,.27,.12,.04,.012),bagF,-.52,1.38,.02); bag.rotation.y=-.1; add(G,rbox(.3,.14,.125,.04,.01),M('#7c5230',{r:.5,cc:.2}),-.52,1.45,.02).rotation.y=-.1; add(G,new T.CylinderGeometry(.018,.018,.02,10),M('#c9ae6a',{m:.9,r:.25}),-.52,1.36,.085).rotation.x=Math.PI/2;
  }
  /* 팔 */
  const sleeve=o.fig==='jinsu'?'rolled':'short';
  const arm=(sx)=>{ const a=new T.Group(); a.position.set(sx*(fem?.285:.345),2.4,0); G.add(a); ell(a,shirtM,.088,.088,.088,0,0,0);
    const ug=new T.CylinderGeometry(.072,.058,.52,20,6); wrinkle(ug,.005,10,sx); add(a,ug,shirtM,0,-.27,0);
    const el=new T.Group(); el.position.set(0,-.54,0); el.rotation.x=-.2; a.add(el); ell(el,shirtM,.058,.058,.058,0,0,0);
    const bare=sleeve!=='long'; const fg=new T.CylinderGeometry(.052,.04,.46,18,4); add(el,fg,bare?skinM:shirtM,0,-.24,0);
    if(sleeve==='rolled'){ const cf=add(el,new T.CylinderGeometry(.076,.072,.09,20),shirtM,0,-.015,0); wrinkle(cf.geometry,.004,12,3); }
    const hand=ell(el,skinM,.054,.082,.034,0,-.54,.012); const th=ell(el,skinM,.016,.04,.018,sx*-.045,-.52,.03); th.rotation.z=sx*.4;
    [0,1,2,3].forEach(i=>{ const f=add(el,new T.CapsuleGeometry(.0105,.05,4,8),skinM,(i-1.5)*.02,-.6,.014); f.rotation.x=.12; });
    a.userData.el=el; return a; };
  P.armL=arm(-1); P.armR=arm(1);
  if(o.fig==='jinsu'){ const tr=add(P.armL.userData.el,new T.TorusGeometry(.058,.008,8,24),M('#d4d4dc',{m:.9,r:.22}),0,-.44,0); tr.rotation.x=Math.PI/2; [-1,1].forEach(s=>{ const ring=add(P.armR.userData.el,new T.TorusGeometry(.01,.004,6,10),M('#c8c8d0',{m:.9,r:.25}),s*.01,-.57,.03); }); }
  if(o.fig==='rebecca'){ const cm=new T.Group(); cm.position.set(.0,-.54,.07); const camB=M('#1d1d20',{r:.4,cc:.2}), chrome=M('#c3c7cc',{m:.9,r:.22});
    add(cm,rbox(.2,.12,.09,.01,.004),chrome,0,.0,0); add(cm,rbox(.2,.08,.092,.01,.004),camB,0,-.02,0); const ln=add(cm,new T.CylinderGeometry(.045,.05,.08,22),camB,0,-.01,.08); ln.rotation.x=Math.PI/2; add(cm,new T.CircleGeometry(.036,20),M('#1b2a3a',{r:.08,m:.4}),0,-.01,.121); P.armR.userData.el.add(cm);
    const cs=[]; for(let i=0;i<=10;i++){ const t=i/10; cs.push(new T.Vector3(.09-Math.sin(t*3.14)*.05,-.52+t*.2,.06)); } add(P.armR.userData.el,tube(cs,.008,.008,5),M('#3a2418',{r:.6})); }
  /* 머리 */
  const head=new T.Group(); head.position.set(0,2.88,0); G.add(head); P.head=head;
  const hd=ell(head,skinM,RX,RY,RZ,0,0,0,40); const jaw=ell(head,skinM,RX*.86,RY*.62,RZ*.86,0,-.1,.02,32);
  buildFace(head,sp,skinM,sp.hair); head.add(buildHair(sp.hairKind,sp.hair,P));
  const glass=add(P.armR.userData.el,new T.CylinderGeometry(.07,.055,.2,12),new T.MeshStandardMaterial({color:0xffb040,transparent:true,opacity:.85,emissive:0x884400,emissiveIntensity:.5}),0,-.42,.09); glass.visible=false; P.glass=glass;
  P.G=G; P.gs=G.scale.y; G.traverse(m=>{ if(m.isMesh){ m.castShadow=true; } });
  return {group:root,parts:P,hip:HP*sp.scale}; }
window.makeCharFigure=makeCharFigure;
})();
