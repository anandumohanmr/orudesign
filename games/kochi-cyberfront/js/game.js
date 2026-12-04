(()=>{
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const touch='ontouchstart' in window||navigator.maxTouchPoints>0;
document.body.classList.toggle('touch',touch);
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const R=new THREE.WebGLRenderer({canvas:$('c'),antialias:!touch,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,touch?1.5:2));
const S=new THREE.Scene();S.background=new THREE.Color(0x070a1c);S.fog=new THREE.FogExp2(0x0b1030,.012);
const cam=new THREE.PerspectiveCamera(72,1,.1,600);cam.rotation.order='YXZ';S.add(cam);
function resize(){R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
S.add(new THREE.HemisphereLight(0x5a6cff,0x25103a,.75));
const moon=new THREE.DirectionalLight(0x9fbcff,.7);moon.position.set(-60,90,-70);S.add(moon);
[[0,7,-55,0x00e5ff],[-70,9,-25,0xff2bd6],[70,9,-25,0x7a5cff],[0,12,40,0x00e5ff],[-50,12,100,0xff2bd6]].forEach(([x,y,z,c])=>{const l=new THREE.PointLight(c,1.4,70);l.position.set(x,y,z);S.add(l)});
function ctex(w,h,fn,rx,ry){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);t.anisotropy=4;return t}
{const p=[];for(let i=0;i<500;i++){const a=rnd()*6.283,e=rnd()*1.3+.1,r=450;p.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r)}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));S.add(new THREE.Points(g,new THREE.PointsMaterial({size:2,color:0xcfe0ff,fog:false})));
const m=new THREE.Mesh(new THREE.SphereGeometry(16,24,16),new THREE.MeshBasicMaterial({color:0xdfe8ff,fog:false}));m.position.set(-170,130,-320);S.add(m)}
const gt=ctex(256,256,g=>{g.fillStyle='#0c0f1e';g.fillRect(0,0,256,256);for(let i=0;i<500;i++){g.fillStyle='rgba(255,255,255,'+rnd()*.06+')';g.fillRect(rnd()*256,rnd()*256,2,2)}g.strokeStyle='rgba(0,229,255,.28)';g.lineWidth=3;g.strokeRect(0,0,256,256)},64,64);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(330,330),new THREE.MeshStandardMaterial({map:gt,roughness:.35,metalness:.4}));ground.rotation.x=-Math.PI/2;ground.position.set(0,0,70);S.add(ground);
const sea=new THREE.Mesh(new THREE.PlaneGeometry(700,320,56,28),new THREE.MeshStandardMaterial({color:0x053a5a,roughness:.15,metalness:.7,flatShading:true}));sea.rotation.x=-Math.PI/2;sea.position.set(0,-1.2,-250);S.add(sea);
const boxes=[],bmesh=[];
const wt=ctex(128,256,g=>{g.fillStyle='#000';g.fillRect(0,0,128,256);const cs=['#ffd27a','#66ffff','#ff66e0','#9ab8ff'];for(let r=0;r<16;r++)for(let c=0;c<8;c++)if(rnd()>.5){g.fillStyle=cs[Math.floor(rnd()*4)];g.globalAlpha=.5+rnd()*.5;g.fillRect(c*16+3,r*16+4,10,8)}});
const bm=new THREE.MeshStandardMaterial({color:0x10142a,emissive:0xffffff,emissiveMap:wt,emissiveIntensity:.9,roughness:.45,metalness:.65});
const neon=[0x00e5ff,0xff2bd6,0x7a5cff,0xffb347];
for(let i=-4;i<=4;i++)for(let j=0;j<=4;j++){
  const w=16+rnd()*10,d=16+rnd()*10,h=18+rnd()*rnd()*95,x=i*34,z=j*34+8;
  const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*Math.max(w,d)/20,uv.getY(k)*h/32);
  const m=new THREE.Mesh(g,bm);m.position.set(x,h/2,z);S.add(m);bmesh.push(m);
  const s=new THREE.Mesh(new THREE.BoxGeometry(w+.6,.5,d+.6),new THREE.MeshBasicMaterial({color:neon[Math.floor(rnd()*4)]}));s.position.set(x,h+.25,z);S.add(s);
  boxes.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,h});
}
function net(x,z){const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:0x2a3350,roughness:.6,metalness:.5,emissive:0x00e5ff,emissiveIntensity:.3});
 [-2.2,2.2].forEach(s=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.25,.35,11),m);p.position.set(s,5.5,0);p.rotation.z=-s*.1;g.add(p)});
 const b=new THREE.Mesh(new THREE.CylinderGeometry(.15,.2,24),m);b.rotation.x=Math.PI/2-.3;b.position.set(0,10,-9);g.add(b);
 const n=new THREE.Mesh(new THREE.ConeGeometry(5.5,4,12,4,true),new THREE.MeshBasicMaterial({color:0x00e5ff,wireframe:true,transparent:true,opacity:.7}));n.rotation.x=Math.PI;n.position.set(0,3.5,-20);g.add(n);
 g.position.set(x,0,z);S.add(g)}
[-45,5,55].forEach(x=>net(x,-76));
const P={pos:V(0,1.7,-40),yaw:Math.PI,pitch:0,hp:100};
let state='menu',kills=0,hacked=0,t=0,fireCD=0,spawnT=0,shotsOn=false,bob=0,sfxOn=true;
const nodes=[],drones=[],bullets=[],fx=[];let ext=null;
function beam(x,z,c,hgt){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,hgt,16,1,true),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.28,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));b.position.y=hgt/2;
 const r=new THREE.Mesh(new THREE.TorusGeometry(2,.12,8,32),new THREE.MeshBasicMaterial({color:c}));r.rotation.x=Math.PI/2;r.position.y=.2;g.add(b,r);g.position.set(x,0,z);S.add(g);return g}
[[-51,25],[85,93],[-85,127],[119,59]].forEach(([x,z])=>nodes.push({x,z,p:0,done:false,g:beam(x,z,0x00e5ff,70)}));
ext={x:-100,z:-60,on:false,g:beam(-100,-60,0x39ff88,90)};ext.g.visible=false;
const gun=new THREE.Group();
gun.add(new THREE.Mesh(new THREE.BoxGeometry(.09,.11,.55),new THREE.MeshStandardMaterial({color:0x1a1f36,metalness:.9,roughness:.3})));
const strip=new THREE.Mesh(new THREE.BoxGeometry(.095,.02,.4),new THREE.MeshBasicMaterial({color:0x00e5ff}));strip.position.y=.06;gun.add(strip);
const flash=new THREE.Mesh(new THREE.SphereGeometry(.07,8,8),new THREE.MeshBasicMaterial({color:0xaaf6ff}));flash.position.z=-.35;flash.visible=false;gun.add(flash);
gun.position.set(.26,-.24,-.55);cam.add(gun);
let ac;function snd(f,d,ty,v){if(!sfxOn)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type=ty||'square';o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(Math.max(30,f*.35),n+d);g.gain.setValueAtTime(v||.04,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(n+d)}catch(e){}}
const dm=new THREE.MeshStandardMaterial({color:0x1b1f33,metalness:.9,roughness:.3}),rm=new THREE.MeshBasicMaterial({color:0xff2a55});
function spawnDrone(){const g=new THREE.Group(),b=new THREE.Mesh(new THREE.SphereGeometry(.7,16,12),dm);b.scale.y=.6;
 const e=new THREE.Mesh(new THREE.SphereGeometry(.22,8,8),rm);e.position.set(0,.05,.6);const r=new THREE.Mesh(new THREE.TorusGeometry(1,.06,6,20),rm);r.rotation.x=Math.PI/2;g.add(b,e,r);
 const a=rnd()*6.283,d=35+rnd()*25;g.position.set(clamp(P.pos.x+Math.cos(a)*d,-140,140),4+rnd()*6,clamp(P.pos.z+Math.sin(a)*d,-70,145));
 g.userData={hp:3,t:rnd()*9,cd:2+rnd()*2,b};b.userData.drone=g;S.add(g);drones.push(g)}
function addFx(mesh,life,grow){S.add(mesh);fx.push({mesh,life,max:life,grow})}
function boom(p){const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),new THREE.MeshBasicMaterial({color:0xff7a3c,transparent:true,opacity:.9}));m.position.copy(p);addFx(m,.4,6);snd(120,.3,'sawtooth',.07)}
const keys={};let locked=false,mx=0,my=0;
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyM')toggleSfx()});addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===$('c');if(!locked&&state==='play'&&!touch)pause()});
addEventListener('mousemove',e=>{if(locked&&state==='play'){P.yaw-=e.movementX*.0022;P.pitch=clamp(P.pitch-e.movementY*.0022,-1.4,1.4)}});
addEventListener('mousedown',e=>{if(locked&&e.button===0)shotsOn=true});addEventListener('mouseup',()=>shotsOn=false);
const T={};
$('c').addEventListener('touchstart',e=>{e.preventDefault();for(const q of e.changedTouches){if(q.clientX<innerWidth*.45&&!T.mv)T.mv={id:q.identifier,x:q.clientX,y:q.clientY};else if(!T.lk)T.lk={id:q.identifier,x:q.clientX,y:q.clientY}}},{passive:false});
$('c').addEventListener('touchmove',e=>{e.preventDefault();for(const q of e.changedTouches){if(T.mv&&q.identifier===T.mv.id){mx=clamp((q.clientX-T.mv.x)/50,-1,1);my=clamp((q.clientY-T.mv.y)/50,-1,1);$('knob').style.transform=`translate(${mx*35}px,${my*35}px)`}
 else if(T.lk&&q.identifier===T.lk.id){P.yaw-=(q.clientX-T.lk.x)*.006;P.pitch=clamp(P.pitch-(q.clientY-T.lk.y)*.006,-1.4,1.4);T.lk.x=q.clientX;T.lk.y=q.clientY}}},{passive:false});
const tend=e=>{for(const q of e.changedTouches){if(T.mv&&q.identifier===T.mv.id){T.mv=null;mx=my=0;$('knob').style.transform=''}if(T.lk&&q.identifier===T.lk.id)T.lk=null}};
$('c').addEventListener('touchend',tend);$('c').addEventListener('touchcancel',tend);
const fb=$('fire');fb.addEventListener('touchstart',e=>{e.preventDefault();shotsOn=true},{passive:false});fb.addEventListener('touchend',()=>shotsOn=false);fb.addEventListener('touchcancel',()=>shotsOn=false);
function toggleSfx(){sfxOn=!sfxOn;$('sfx').textContent=sfxOn?'SFX On':'SFX Off'}
$('sfx').onclick=toggleSfx;
$('fs').onclick=()=>{const d=document;d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen&&d.documentElement.requestFullscreen().catch(()=>{})};
function reset(){seed=11;P.pos.set(0,1.7,-40);P.yaw=Math.PI;P.pitch=0;P.hp=100;kills=0;hacked=0;t=0;spawnT=0;
 drones.splice(0).forEach(d=>S.remove(d));bullets.splice(0).forEach(b=>S.remove(b.m));
 nodes.forEach(n=>{n.p=0;n.done=false;n.g.children.forEach(c=>c.material.color.set(0x00e5ff))});ext.on=false;ext.g.visible=false;
 for(let i=0;i<3;i++)spawnDrone();hud()}
function start(){if(state==='over'||state==='win')reset();state='play';$('menu').hidden=true;$('hud').hidden=false;if(!touch&&$('c').requestPointerLock)$('c').requestPointerLock();snd(440,.2,'sine',.05)}
function pause(){state='paused';$('hud').hidden=true;$('menu').hidden=false;$('mt').textContent='Paused. Resume to jump back in.';$('go').textContent='Resume';shotsOn=false}
function end(win){state=win?'win':'over';shotsOn=false;if(document.exitPointerLock)document.exitPointerLock();$('hud').hidden=true;$('menu').hidden=false;
 $('mt').textContent=win?`Extraction complete in ${t.toFixed(0)}s with ${kills} drones down. Kochi's grid is yours.`:`Signal lost after ${t.toFixed(0)}s. You hacked ${hacked}/4 nodes and downed ${kills} drones.`;$('go').textContent=win?'Play again':'Retry mission'}
$('go').onclick=start;
function hud(){$('hpb').style.width=Math.max(0,P.hp)+'%';$('hpt').textContent=Math.max(0,Math.round(P.hp));$('kills').textContent=kills}
const RC=new THREE.Raycaster(),fwd=V(0,0,0);
function shoot(){snd(900,.1,'square',.035);flash.visible=true;gun.position.z=-.48;
 cam.getWorldDirection(fwd);
 if(touch){let best=.13,tg=null;drones.forEach(d=>{const to=d.position.clone().sub(cam.position),a=to.angleTo(fwd);if(a<best){best=a;tg=to}});if(tg)fwd.copy(tg.normalize())}
 RC.set(cam.position,fwd);RC.far=120;
 const hit=RC.intersectObjects(drones.map(d=>d.userData.b).concat(bmesh),false)[0],from=gun.localToWorld(V(0,0,-.4)),to=hit?hit.point:cam.position.clone().add(fwd.clone().multiplyScalar(100));
 const ln=new THREE.Line(new THREE.BufferGeometry().setFromPoints([from,to]),new THREE.LineBasicMaterial({color:0x66f6ff,transparent:true}));addFx(ln,.07,0);
 if(hit&&hit.object.userData.drone){const d=hit.object.userData.drone;d.userData.hp--;$('hm').style.opacity=1;setTimeout(()=>$('hm').style.opacity=0,90);snd(300,.08,'triangle',.05);
  if(d.userData.hp<=0){boom(d.position);S.remove(d);drones.splice(drones.indexOf(d),1);kills++;hud()}}}
function collide(p,r){p.x=clamp(p.x,-150,150);p.z=clamp(p.z,-84,150);
 for(const b of boxes)if(p.x>b.x0-r&&p.x<b.x1+r&&p.z>b.z0-r&&p.z<b.z1+r){const l=p.x-(b.x0-r),rr=b.x1+r-p.x,f=p.z-(b.z0-r),k=b.z1+r-p.z,m=Math.min(l,rr,f,k);if(m===l)p.x=b.x0-r;else if(m===rr)p.x=b.x1+r;else if(m===f)p.z=b.z0-r;else p.z=b.z1+r}}
function update(dt){
 t+=dt;
 const mv=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-my,st=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+mx,
  spd=keys.ShiftLeft||keys.ShiftRight?14:9,len=Math.hypot(mv,st),sy=Math.sin(P.yaw),cy=Math.cos(P.yaw),n=Math.max(1,len);
 P.pos.x+=(-sy*mv+cy*st)/n*spd*dt;P.pos.z+=(-cy*mv-sy*st)/n*spd*dt;collide(P.pos,.6);
 const moving=len>.1;bob+=moving?dt*10:0;
 cam.position.set(P.pos.x,1.7+(moving?Math.sin(bob)*.05:0),P.pos.z);cam.rotation.set(P.pitch,P.yaw,0);
 gun.position.z+=(-.55-gun.position.z)*Math.min(1,dt*18);
 fireCD-=dt;if(fireCD<=0){flash.visible=false;if(shotsOn){shoot();fireCD=.13}}
 let tgt=null,td=1e9;
 nodes.forEach(n=>{if(n.done)return;const d=Math.hypot(n.x-P.pos.x,n.z-P.pos.z);if(d<td){td=d;tgt=n}
  if(d<4){n.p+=dt/2.5;if(n.p>=1){n.done=true;hacked++;n.g.children.forEach(c=>c.material.color.set(0x39ff88));snd(660,.5,'sine',.07);P.hp=Math.min(100,P.hp+20);hud();if(hacked===4){ext.on=true;ext.g.visible=true}}}else n.p=Math.max(0,n.p-dt)});
 if(ext.on){tgt=ext;td=Math.hypot(ext.x-P.pos.x,ext.z-P.pos.z);if(td<4)return end(true)}
 const hk=nodes.find(n=>!n.done&&n.p>0);
 $('ot').textContent=ext.on?'Reach the green extraction point':`Hack data nodes ${hacked}/4`;
 $('od').textContent=hk?`Hacking ${Math.round(hk.p*100)}%`:`Nearest: ${Math.round(td)} m`;
 if(tgt)$('arrow').style.transform=`rotate(${-(Math.atan2(-(tgt.x-P.pos.x),-(tgt.z-P.pos.z))-P.yaw)*57.3}deg)`;
 const want=Math.min(11,3+hacked*2);spawnT-=dt;if(drones.length<want&&spawnT<=0){spawnDrone();spawnT=3}
 for(const d of drones){const u=d.userData;u.t+=dt;const dx=P.pos.x-d.position.x,dz=P.pos.z-d.position.z,dist=Math.hypot(dx,dz)||1;
  const sp=dist>16?6:0,str=Math.sin(u.t*.8)*4;
  d.position.x+=(dx/dist*sp+(-dz/dist)*str)*dt;d.position.z+=(dz/dist*sp+(dx/dist)*str)*dt;
  let ty=4.5+Math.sin(u.t*2)*1.2;for(const b of boxes)if(d.position.x>b.x0-2&&d.position.x<b.x1+2&&d.position.z>b.z0-2&&d.position.z<b.z1+2)ty=Math.max(ty,b.h+3);
  d.position.y+=(ty-d.position.y)*Math.min(1,dt*2);d.lookAt(cam.position);
  u.cd-=dt;if(u.cd<=0&&dist<42){u.cd=1.6+rnd()*1.6;const m=new THREE.Mesh(new THREE.SphereGeometry(.2,8,8),new THREE.MeshBasicMaterial({color:0xff2a55}));m.position.copy(d.position);
   const v=cam.position.clone().add(V((rnd()-.5)*2,-.3,(rnd()-.5)*2)).sub(d.position).normalize().multiplyScalar(20);S.add(m);bullets.push({m,v,l:4});snd(200,.15,'sawtooth',.03)}}
 for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.m.position.addScaledVector(b.v,dt);b.l-=dt;let dead=b.l<=0;
  if(b.m.position.distanceTo(cam.position)<.9){P.hp-=9;hud();dead=true;$('dmg').style.opacity=1;setTimeout(()=>$('dmg').style.opacity=0,150);snd(90,.2,'sawtooth',.07);if(P.hp<=0)return end(false)}
  else for(const bx of boxes)if(b.m.position.y<bx.h&&b.m.position.x>bx.x0&&b.m.position.x<bx.x1&&b.m.position.z>bx.z0&&b.m.position.z<bx.z1){dead=true;break}
  if(dead){S.remove(b.m);bullets.splice(i,1)}}
}
let last=performance.now();const sp=sea.geometry.attributes.position;
function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;const s=now/1000;
 for(let i=0;i<sp.count;i+=2)sp.setZ(i,Math.sin(sp.getX(i)*.05+s)*.7+Math.cos(sp.getY(i)*.08+s*1.3)*.5);sp.needsUpdate=true;
 nodes.forEach(n=>{n.g.children[1].rotation.z+=dt*2});ext.g.children[1].rotation.z+=dt*2;
 if(state==='play')update(dt);
 else{cam.position.set(0,22,-60);cam.rotation.set(-.12,Math.PI+Math.sin(s*.1)*.5,0)}
 for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.life-=dt;const k=f.life/f.max;if(f.mesh.material)f.mesh.material.opacity=Math.max(0,k);if(f.grow)f.mesh.scale.setScalar(1+f.grow*(1-k));if(f.life<=0){S.remove(f.mesh);fx.splice(i,1)}}
 R.render(S,cam)}
reset();requestAnimationFrame(loop);
})();
