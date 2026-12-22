import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mat,box,ball,group,colors} from './model.js';
import {makeStormi,applyPose} from './stormi.js';
import {furWind} from './fur.js';
import {makeEffects,softDot} from './effects.js';
import {makeRoom} from './furniture.js';
import {actions,createDirector,FLOOR} from './actions.js';
import './style.css';
import {poseFor,blendPose} from './poses.js';

document.querySelector('#app').innerHTML=`
 <header><a class="brand" href="./"><span class="brand-mark">✿</span><div><strong>stormi<span>のおうち</span></strong><small>A LITTLE LIFE, A LOT OF JOY</small></div></a><div class="weather"><span>☀</span> こもれびの日 <i></i> A cozy afternoon</div><button id="help" class="round" aria-label="Show controls">?</button></header>
 <main><div class="intro"><div class="eyebrow">WELCOME TO HER LITTLE WORLD</div><h1>Small paws.<br>Simple pleasures.</h1><p>ストーミーの、のんびりな毎日。</p></div>
 <div id="world" role="img" aria-label="Interactive 3D dollhouse of Stormi's burrow. Choose activities with the buttons below."></div>
 <div class="name-tag"><span>✿</span> stormi’s burrow <small>est. with love</small></div>
 <div class="profile"><img src="./stormi-avatar.jpg" alt="Stormi, the black and white dog who inspired this world"><div><strong>stormi <span>ストーミー</span></strong><small><i></i> Happy to be home</small></div><span class="heart">♡</span></div>
 <div class="view-controls"><button id="zoom-in" class="round" aria-label="Zoom in">＋</button><button id="zoom-out" class="round" aria-label="Zoom out">−</button><button id="reset" class="round" aria-label="Reset view">⌂</button><button id="follow" class="round" aria-label="Follow Stormi" aria-pressed="false">◎</button><span></span><button id="pause" class="round" aria-label="Pause" aria-pressed="false">Ⅱ</button></div>
 <div class="hint">↔ Drag to rotate <b>·</b> ${matchMedia('(pointer: coarse)').matches?'Pinch':'Scroll'} to get closer <b>·</b> Tap Stormi to pet her</div>
 <div class="status" aria-live="polite"><span id="status-icon">♨</span><div><strong id="activity">Settling in…</strong><small id="thought">Make yourself at home.</small></div><span class="status-dots">•••</span></div>
 </main><footer><div class="tray-label"><span>今日は、なにしよう？</span><small>What shall we do?</small></div><div class="actions">${actions.map(a=>`<button class="action" data-action="${a.id}" aria-label="${a.name}" aria-pressed="false"><span>${a.icon}</span><strong>${a.label}</strong></button>`).join('')}</div><div class="auto-control"><button id="auto" role="switch" aria-checked="true"><span></span></button><div><strong>おまかせ</strong><small>Let Stormi choose</small></div></div></footer>
 <dialog id="help-dialog"><button id="close-help" class="round" aria-label="Close controls">×</button><h2>Make yourself at home.</h2><p>Drag to orbit the burrow. Scroll or pinch to zoom.</p><p>Click furniture or choose an activity below. Stormi walks over and gets to work. Turn off おまかせ to stay with your chosen routine.</p><p>Tap Stormi to give her a pet. Press ◎ to follow her around up close.</p><p>Press Space to pause, + / − to zoom, F to follow, or R to reset the view.</p></dialog><div id="error" hidden></div>`;

const container=document.querySelector('#world');
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}catch(e){document.querySelector('#error').hidden=false;document.querySelector('#error').textContent='Stormi needs WebGL to open her home. Enable hardware acceleration or try another browser.';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.28;container.append(renderer.domElement);
const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(35,1,.1,100);camera.position.set(9,8.3,12.6);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.8,0);controls.enableDamping=true;controls.minDistance=3;controls.maxDistance=23;controls.maxPolarAngle=Math.PI*.47;controls.minPolarAngle=.24;controls.enablePan=false;controls.maxAzimuthAngle=Math.PI*.65;controls.minAzimuthAngle=-Math.PI*.65;controls.saveState();
scene.add(new THREE.HemisphereLight('#fff4d7','#a7aa90',2.8));const sun=new THREE.DirectionalLight('#ffe9c7',4);sun.position.set(-3,8,6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-9;sun.shadow.camera.right=9;sun.shadow.camera.top=10;sun.shadow.camera.bottom=-9;sun.shadow.camera.far=30;sun.shadow.normalBias=.03;sun.shadow.bias=-.0002;sun.shadow.radius=4;scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.14}));ground.rotation.x=-Math.PI/2;ground.position.y=-.64;ground.receiveShadow=true;scene.add(ground);

const {interactables,lamp}=makeRoom(scene);
const phone=matchMedia('(pointer: coarse)').matches;
const dog=makeStormi(scene,{shells:phone?12:20,fine:!phone});dog.root.position.set(-.1,FLOOR,.6);dog.root.rotation.y=-.12;
const effects=makeEffects(scene);

// Things she holds. Two-ended props run from a paw to a tip along −Y, one unit long.
const props={spoon:group(dog.root),cheese:group(dog.root),book:group(dog.root),broom:group(dog.root)};
box(props.spoon,colors.wood,0,-.42,0,.034,1.1,.034,.014);ball(props.spoon,colors.gold,0,-1,0,.055,.075,.03);
box(props.cheese,mat('#edc552'),0,0,0,.21,.15,.13,.025);for(let i=0;i<3;i++)ball(props.cheese,mat('#c99a35'),-.06+i*.06,i%2?.03:-.02,.064,.018,.018,.008);
for(const s of [-1,1]){const cover=group(props.book);cover.rotation.y=-s*.3;box(cover,mat('#9b6a61'),s*.13,0,0,.26,.32,.02,.008);box(cover,colors.cream,s*.125,0,-.018,.235,.29,.025,.008);}
const page=group(props.book);box(page,mat('#fffaf0'),.115,0,-.034,.23,.28,.006,.002);
box(props.broom,colors.wood,0,-.42,0,.036,.92,.036,.014);box(props.broom,colors.pink,0,-.8,0,.15,.05,.08,.02);box(props.broom,colors.gold,0,-.91,0,.28,.2,.08,.03);
const heldFrom=Object.fromEntries(interactables.filter(f=>f.userData.held).map(f=>[f.userData.action,f.userData.held]));
const soup=interactables.find(f=>f.userData.bubbles);

// Dust motes drifting through the lamplight.
const moteCount=60,moteSeed=Float32Array.from({length:moteCount*3},()=>Math.random()),motes=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({map:softDot(),color:'#fff1c4',size:.06,transparent:true,opacity:.75,depthWrite:false}));
motes.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(moteCount*3),3));motes.frustumCulled=false;scene.add(motes);

let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,time=0,petted=9;
const $=q=>document.querySelector(q);
const director=createDirector(dog,(a,walking)=>{$('#activity').textContent=walking?`On her way · ${a.jp}`:a.name;$('#thought').textContent=walking?'Little paws, coming through.':a.status;$('#status-icon').textContent=a.icon;document.querySelectorAll('[data-action]').forEach(b=>{const selected=b.dataset.action===a.id;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});},{hello:3.6});
function setPaused(v){paused=v;const b=$('#pause');b.textContent=paused?'▶':'Ⅱ';b.setAttribute('aria-label',paused?'Resume':'Pause');b.setAttribute('aria-pressed',String(paused));document.body.classList.toggle('paused',paused);}setPaused(paused);
function choose(id){setPaused(false);director.choose(id);} // asking her to do something also un-pauses her
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>choose(b.dataset.action));
$('#pause').onclick=()=>setPaused(!paused);
$('#auto').onclick=e=>{director.setAuto(!director.auto);e.currentTarget.setAttribute('aria-checked',String(director.auto));};

// Camera: a close-up hello that pulls back to the whole burrow, then manual, or following her.
const wide=camera.position.clone(),home=controls.target.clone(),near=new THREE.Vector3(-1.15,1.6,4.9),nearTarget=new THREE.Vector3(-.1,.72,.6);
let intro=paused?null:0,follow=false;const shift=new THREE.Vector3(),want=new THREE.Vector3();
function endIntro(){intro=null;}
function setFollow(v){endIntro();follow=v;$('#follow').setAttribute('aria-pressed',String(v));}
function moveCamera(dt){
 if(intro!==null){if(!paused)intro+=dt;const t=THREE.MathUtils.smootherstep(intro,2.9,5.6);camera.position.lerpVectors(near,wide,t);controls.target.lerpVectors(nearTarget,home,t);if(t===1)endIntro();return;}
 want.copy(home);if(follow)want.copy(dog.root.position).setY(dog.root.position.y+.62);
 shift.copy(want).sub(controls.target).multiplyScalar(1-Math.exp(-3.5*dt));controls.target.add(shift);camera.position.add(shift);
 if(follow){const v=camera.position.clone().sub(controls.target),d=v.length();if(d>followDistance+.02){v.setLength(d+(followDistance-d)*(1-Math.exp(-3*dt)));camera.position.copy(controls.target).add(v);}}
}
let followDistance=5.2;
function zoom(f){endIntro();const v=camera.position.clone().sub(controls.target);v.setLength(THREE.MathUtils.clamp(v.length()*f,controls.minDistance,controls.maxDistance));if(follow)followDistance=v.length();camera.position.copy(controls.target).add(v);controls.update();}
function resetView(){setFollow(false);followDistance=5.2;controls.reset();}
controls.addEventListener('start',endIntro);
renderer.domElement.addEventListener('wheel',()=>{if(follow)followDistance=camera.position.distanceTo(controls.target)*1.2;},{passive:true});
$('#zoom-in').onclick=()=>zoom(.86);$('#zoom-out').onclick=()=>zoom(1.16);$('#reset').onclick=resetView;$('#follow').onclick=()=>setFollow(!follow);
$('#help').onclick=()=>$('dialog').showModal();$('#close-help').onclick=()=>$('dialog').close();
// After a mouse or touch click, let go of focus so Space means "pause" again.
addEventListener('click',e=>{if(e.detail>0)e.target.closest('main button, footer button')?.blur();});
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('dialog,input'))return;if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();setPaused(!paused);}if(e.key==='+'||e.key==='=')zoom(.86);if(e.key==='-')zoom(1.16);const k=e.key.toLowerCase();if(k==='r')resetView();if(k==='f')setFollow(!follow);});

const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),clickable=[dog.root,...interactables];let down=null,hover=null;
function hit(x,y){const r=renderer.domElement.getBoundingClientRect();pointer.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);let o=ray.intersectObjects(clickable,true)[0]?.object;while(o&&!o.userData.action&&o!==dog.root)o=o.parent;return o;}
const headAt=new THREE.Vector3();
function pet(){setPaused(false);petted=0;dog.head.getWorldPosition(headAt);headAt.y+=.35;for(let i=0;i<6;i++)effects.emit('heart',headAt,.7+Math.random()*.6);}
renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
renderer.domElement.addEventListener('pointercancel',()=>{down=null;});
renderer.domElement.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<8){const o=hit(e.clientX,e.clientY);if(o===dog.root)pet();else if(o)choose(o.userData.action);}down=null;});
renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')hover=[e.clientX,e.clientY];});
// The canvas fills the page; the view offset keeps the burrow clear of the headline.
function resize(){const W=container.clientWidth,H=container.clientHeight;if(!W||!H)return;renderer.setSize(W,H);
 const [x,y,w,h]=W<=650?[-.17*W,70,1.34*W,H-98]:W<=1100?[.05*W,0,.95*W,H]:[.13*W,0,.84*W,H];camera.aspect=w/h;camera.setViewOffset(w,h,-x,-y,W,H);}new ResizeObserver(resize).observe(container);resize();

// ---------------------------------------------------------------- animation
let shown=null,from=null,blend=1,stageKey='',wagPhase=0,nextBlink=2,blinkAt=-9,double=false;
const last=new THREE.Vector3(),velocity=new THREE.Vector3(),smoothed=new THREE.Vector3(),spring={out:0,vOut:0,swing:0,vSwing:0,back:0,vBack:0},DOWN=new THREE.Vector3(0,-1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),mouth=new THREE.Vector3();
function placeProp(name,p,size){const o=props[name];o.visible=true;
 if(p.to){a.fromArray(p.from);b.fromArray(p.to).sub(a);const length=b.length();o.position.copy(a);o.quaternion.setFromUnitVectors(DOWN,b.divideScalar(length));o.scale.set(size,length*size,size);}
 else{o.position.fromArray(p.at);o.scale.setScalar(size*(p.size??1));}
 if(name==='book'){o.rotation.set(.62,0,0);page.visible=p.page>0&&p.page<1;page.rotation.y=-.3+p.page*(Math.PI+.6);}
}
function springTo(key,vKey,target,dt){spring[vKey]+=((target-spring[key])*130-spring[vKey]*9)*dt;spring[key]+=spring[vKey]*dt;}
function update(dt){
 time+=dt;petted+=dt;
 const state=director.tick(dt),{pose,props:held,beat}=poseFor(state);
 // Cross-fade from whatever she looked like when the stage changed.
 const key=state.stage+(state.active?.id??'');if(key!==stageKey){stageKey=key;from=shown;blend=from?0:1;}
 blend=Math.min(1,blend+dt/(state.stage.startsWith('hop')?.16:.42));const k=blend*blend*(3-2*blend);
 const p=shown=blend<1?blendPose(from,pose,k):pose;
 const live={...p,head:[...p.head]};

 // Layers on top of the pose: blinking, being petted, floppy ears, wagging.
 if(time>nextBlink){blinkAt=time;double=Math.random()<.25;nextBlink=time+1.8+Math.random()*3.4;}
 const since=time-blinkAt,blink=s=>s>0&&s<.17?Math.sin(s/.17*Math.PI):0;live.lid=Math.max(live.lid,blink(since),double?blink(since-.24):0);
 const joy=petted<2.4?Math.sin(Math.min(petted/2.4,1)*Math.PI)**.6:0,asleep=state.stage==='act'&&state.active.id==='nap';
 if(joy>0){live.smile=Math.max(live.smile,joy);live.wag=Math.max(live.wag,(asleep?.35:.75)*joy);live.wagSpeed+=(asleep?4:9)*joy;live.head[2]+=joy*Math.sin(petted*7)*(asleep?.05:.14);if(!asleep){live.tongue=Math.max(live.tongue,joy*.8);live.jaw=Math.max(live.jaw,joy*.45);live.head[0]-=joy*.1;}}
 wagPhase+=dt*live.wagSpeed;applyPose(dog,live,wagPhase);

 dog.root.updateMatrixWorld(true);dog.head.getWorldPosition(headAt);
 if(dt>0){velocity.copy(headAt).sub(last).divideScalar(dt).clampLength(0,4);smoothed.lerp(velocity,1-Math.exp(-14*dt));}last.copy(headAt);
 const yaw=dog.root.rotation.y,side=smoothed.x*Math.cos(yaw)-smoothed.z*Math.sin(yaw),ahead=smoothed.x*Math.sin(yaw)+smoothed.z*Math.cos(yaw);
 for(let left=dt;left>0;left-=1/120){const h=Math.min(left,1/120);springTo('out','vOut',THREE.MathUtils.clamp(-smoothed.y*.3,-.1,.42)+live.ears*.4,h);springTo('swing','vSwing',THREE.MathUtils.clamp(-side*.3,-.5,.5)-live.head[2]*.7,h);springTo('back','vBack',THREE.MathUtils.clamp(ahead*.16,-.35,.35)-live.head[0]*.55,h);}
 const twitch=Math.max(0,Math.sin(time*1.1)-.985)*66*Math.sin(time*42)*.13;
 dog.ears.forEach((ear,i)=>{const s=i?1:-1;ear.rotation.z=s*(.1+Math.max(spring.out,-.1))+spring.swing+(i?twitch:0);ear.rotation.x=spring.back;});
 furWind.value.set(-smoothed.x*.5+Math.sin(time*1.3)*.05,-1-smoothed.y*.35,-smoothed.z*.5);

 for(const name in props)props[name].visible=false;
 const inHand=state.stage==='act';for(const name in held)placeProp(name,held[name],Math.min(1,k*1.2));
 for(const id in heldFrom)heldFrom[id].visible=!(inHand&&state.active.id===id);

 mouth.set(0,-.12,.6).applyMatrix4(dog.head.matrixWorld);
 if(beat==='crumbs')effects.every('crumbs',.09,dt,mouth);
 if(beat==='yum')effects.every('heart',.75,dt,headAt.clone().setY(headAt.y+.45));
 if(beat==='zzz'&&blend===1)effects.every('zzz',1.15,dt,headAt.clone().add(a.set(.25,.42,.1)));
 if(beat==='dust'){a.set(0,-1,0).applyMatrix4(props.broom.matrix).applyMatrix4(dog.root.matrixWorld);a.y=FLOOR+.06;effects.every('dust',.13,dt,a);}
 effects.every('steam',.38,dt,a.set(-1.6,1.42,-2.4));effects.tick(dt);
 soup?.userData.bubbles.forEach((o,i)=>{const t=(time*(.5+i*.07)+i*.37)%1,r=.17*((i*.618)%1);o.position.x=Math.cos(i*2.4)*r;o.position.z=Math.sin(i*2.4)*r;o.scale.setScalar(.012+.042*Math.sin(t*Math.PI));});
 lamp.rotation.z=Math.sin(time*.9)*.025;lamp.rotation.x=Math.cos(time*.7)*.018;
 const m=motes.geometry.attributes.position;for(let i=0;i<moteCount;i++){const sx=moteSeed[i*3],sy=moteSeed[i*3+1],sz=moteSeed[i*3+2],r=3.4*Math.sqrt(sx),w=sz*6.28+time*.03*(sy-.5);m.setXYZ(i,Math.cos(w)*r+Math.sin(time*.3+i)*.12,.4+((sy*2.2+time*.045*(.5+sx))%2.2),Math.sin(w)*r+Math.cos(time*.23+i)*.12);}m.needsUpdate=true;
}
function render(dt){
 moveCamera(dt);controls.update();document.body.classList.toggle('closeup',camera.position.distanceTo(controls.target)<8.5);
 if(hover){const o=hit(...hover);renderer.domElement.style.cursor=o?'pointer':'grab';hover=null;}
 renderer.render(scene,camera);
}
// If a device struggles, trade a little sharpness for smooth motion.
let slow=0,ratio=renderer.getPixelRatio();
function keepSmooth(dt){slow=dt>1/38?slow+dt:Math.max(0,slow-dt*2);if(slow>1.5&&ratio>1){slow=0;ratio=Math.max(1,ratio-.5);renderer.setPixelRatio(ratio);resize();}}
const clock=new THREE.Clock();let manual=false;
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(manual)return;keepSmooth(dt);if(!paused)update(dt);render(dt);}
update(0);animate();
// Development only: step time by hand to inspect exact frames.
if(import.meta.env.DEV)window.burrow={state:()=>director.tick(0),THREE,dog,director,camera,controls,renderer,scene,props,endIntro,pet,hold(){manual=true;},step(seconds){for(let t=0;t<seconds-1e-6;t+=1/60)update(1/60);},frame(dt){update(dt);render(dt);},draw(){endIntro();renderer.render(scene,camera);}};
