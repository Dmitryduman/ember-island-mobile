
const SHORE_ASSET='shore.mp3';
'use strict';
const $=id=>document.getElementById(id),cv=$('game');let ctx=cv.getContext('2d',{alpha:false,willReadFrequently:false});
let core,W,H,DPR,active=false,last=0,acc=0,t=0,hp=1000,hunger=1000,wood=0,berries=0,rawFish=0,cookedFish=0,totalFish=0,p={x:850,y:1155},fire=null,resources=[],particles=[],target=null,joy={x:0,y:0},keys={},cam={x:0,y:0},hintUntil=0,seed=3321;
const WORLD=1700,HEIGHT=1300,PAD=2100,DAYS=10,DAY=1580,START={x:850,y:1155},BOAT_START={x:850,y:1258};let boat={...BOAT_START,angle:0},aboard=false,rowing=false,fish=null,holding=false,soundOn=true,soundContext=null,ambience=null,crackleAt=0,paddleAt=0,saveAt=0;
let landing=null;
const banks=Array.from({length:8},(_,i)=>({x:850+1610*Math.sin(i*Math.PI/4),y:655+1610*Math.cos(i*Math.PI/4),kind:3}));
const shoals=[...banks,{x:850,y:1380,kind:1},{x:1515,y:1090,kind:2},{x:1740,y:640,kind:1},{x:1450,y:160,kind:2},{x:850,y:-50,kind:1},{x:230,y:130,kind:2},{x:-50,y:665,kind:1},{x:210,y:1160,kind:2}];
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let mode=0,light=false,fps=0,lastSample=0,samples=0,slow=0,hudAt=0,waves=null,sky=null,lens=null;
try{mode=Number(localStorage.getItem('ember-graphics'))||0}catch{}
let cap=60,deadline=0;
try{if(localStorage.getItem('ember-cap')==='30')cap=30}catch{}
function capLabel(){$('rate').textContent=cap===30?'Экономия · 30 FPS':'Плавность · 60 FPS'}
capLabel();
$('rate').onclick=()=>{cap=90-cap;deadline=0;slow=0;light=false;resize();capLabel();try{localStorage.setItem('ember-cap',cap)}catch{}};
function perfLabel(){$('perf').textContent=['Авто','Легко','Чётко'][mode]+' · '+(fps||'…')+' FPS'}
$('perf').onclick=()=>{mode=(mode+1)%3;light=false;slow=0;try{localStorage.setItem('ember-graphics',mode)}catch{}resize();perfLabel()};
function resize(){W=innerWidth;H=innerHeight;let low=mode===1||(!mode&&light);DPR=Math.min(devicePixelRatio||1,mode===2?2:low?1:1.55,Math.sqrt((mode===2?4800000:low?530000:1650000)/(W*H)));sky=lens=null;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
function island(x,y){let a=(x-850)/790,b=(y-655)/570;return a*a+b*b<1+.025*Math.sin(x/35)+.035*Math.sin(y/57)}
function gen(){seed=3321;resources=[];for(let i=0;i<320;i++){let x=70+rand()*1560,y=90+rand()*1120;if(!island(x,y)||Math.hypot(x-START.x,y-START.y)<75)continue;let r=rand(),type=r<.46?'tree':r<.69?'stick':r<.86?'berry':'rock';resources.push({x,y,type,v:rand(),used:false,renew:0})}resources.push({x:895,y:1134,type:'stick',v:.2},{x:801,y:1130,type:'berry',v:.5},{x:850,y:1090,type:'stick',v:.4},{x:795,y:1100,type:'stick',v:.65})}
gen();
// Generated ambience, responsive real-time effects (no music).
function audioStart(){if(!soundOn)return;try{if(!soundContext){const AC=window.AudioContext||window.webkitAudioContext;if(AC)soundContext=new AC()}soundContext?.resume().catch(()=>{});if(!ambience){ambience=new Audio(SHORE_ASSET);ambience.loop=true;ambience.volume=.26;ambience.preload='auto'}if(ambience.paused)ambience.play().catch(()=>{})}catch{}}
function noiseFX(kind){if(!soundOn||!soundContext||soundContext.state!=='running')return;let a=soundContext,n=a.currentTime,d=kind==='splash'?.31:kind==='paddle'?.42:kind==='step'?.12:kind==='crackle'?.07:.15;let b=a.createBuffer(1,Math.ceil(a.sampleRate*d),a.sampleRate),v=b.getChannelData(0),smooth=0;for(let i=0;i<v.length;i++){let r=Math.random()*2-1;smooth=smooth*.77+r*.23;let e=1-i/v.length;v[i]=(kind==='splash'||kind==='paddle'?smooth*.8+r*.2:r)*e*e}let src=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();src.buffer=b;filter.type='lowpass';filter.frequency.value=kind==='crackle'?3600:kind==='step'?950:kind==='paddle'?1250:2200;gain.gain.value=kind==='crackle'?.034:kind==='paddle'?.14:kind==='splash'?.25:.12;src.connect(filter).connect(gain).connect(a.destination);src.start(n)}
function tone(freq=450,d=.12){if(!soundOn||!soundContext||soundContext.state!=='running')return;let a=soundContext,o=a.createOscillator(),g=a.createGain(),n=a.currentTime;o.type='sine';o.frequency.setValueAtTime(freq,n);o.frequency.exponentialRampToValueAtTime(freq*.65,n+d);g.gain.setValueAtTime(.055,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g).connect(a.destination);o.start();o.stop(n+d)}
function toggleSound(){soundOn=!soundOn;$('sound').textContent=soundOn?'🔊':'🔇';if(soundOn)audioStart();else{ambience?.pause();soundContext?.suspend().catch(()=>{})}}
function message(s){$('hint').textContent=s;hintUntil=performance.now()+2400}
let kit,job=null,menu=false;
let plan=null;
function safeHut(){return !aboard&&kit.hut&&Math.hypot(p.x-kit.hut.x,p.y-kit.hut.y)<64}
function canPay(){return !kit.hut&&kit.stone>=3&&kit.poles>=2&&kit.planks>=4}
function freeSite(a){return a&&Math.hypot(a.x-p.x,a.y-p.y)<=135&&[-48,48].every(dx=>[-26,26].every(dy=>island(a.x+dx,a.y+dy)))&&(!fire||Math.hypot(a.x-fire.x,a.y-fire.y)>60)&&!resources.some(r=>!r.used&&['tree','log','stump'].includes(r.type)&&Math.abs(r.x-a.x)<50&&Math.abs(r.y-a.y)<32)}
function planUI(){
 $('place').hidden=!plan;
 if(!plan)return;
 $('buildNow').disabled=!freeSite(plan);$('placeText').textContent=freeSite(plan)?'Коснись земли, чтобы переместить шалаш':'Нужна свободная площадка поблизости'
}
$('blueprint').onclick=()=>{if(!menu||aboard||!canPay())return;shop(false);plan={x:p.x,y:p.y};for(let k=0;k<16;k++){let q={x:p.x+Math.sin(k*.393)*76,y:p.y-Math.cos(k*.393)*76};if(freeSite(q)){plan=q;break}}planUI()};
$('cancelPlan').onclick=()=>{plan=null;planUI()};
function buildHut(){if(!plan||!freeSite(plan)||!canPay()||aboard)return;kit.stone-=3;kit.poles-=2;kit.planks-=4;kit.hut={...plan};plan=null;planUI();job={i:3,age:0,hit:0};save()}
$('buildNow').onclick=buildHut;
function hutArt(h,ghost=false){
 let age=job?.i===3?job.age:3;ctx.save();ctx.translate(h.x,h.y);
 if(ghost)ctx.globalAlpha=.72;
 ellipse(5,5,55,18,'#162a2088');
 for(let i=0;i<11;i++){let x=i*9-44;ellipse(x,5+Math.sin(i)*2,6,5,'#4b5043');ellipse(x-1,3+Math.sin(i)*2,5,3,'#a1a383')}
 if(age>.45){
 for(let d of [-1,1]){line(-9,-54,d*37-10,5,'#4c3525',7);line(-9,-54,d*37-10,5,'#b58650',4)}
 line(-9,-54,18,-65,'#d7ad71',6);
 if(age>1){
 polygon(ctx,[[-10,-53],[30,-62],[47,-3],[-45,3]],'#392f21');
 polygon(ctx,[[-9,-54],[18,-65],[54,-7],[28,6]],'#82572e');
 for(let i=0;i<9;i++){let y=i*6.6-55,x=-10+i*4.3;line(x,y,x+29,y-11,'#432f21',8);line(x,y-1,x+29,y-12,i%2?'#b78547':'#c69b58',6)}
 for(let i=0;i<23;i++){let x=-10+i*1.25;line(x,-55-i*.47,x+7,-43-i*.47,i%2?'#a89753':'#d0bb75',3)}
 line(-46,5,-10,-54,'#c59861',5);line(-10,-54,28,5,'#e1b979',5);line(-16,-47,-3,-47,'#84623d',4);
 ellipse(-10,1,16,4,'#a4804e');line(-19,-1,-5,-1,'#e0c995',2);
 }}
 if(ghost){ctx.strokeStyle=freeSite(h)?'#d8fa92':'#fc7056';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,57,23,0,0,Math.PI*2);ctx.stroke()}
 ctx.restore()
}

const recipes=[['Топор','Сруби дерево и обруби ветки. Подбери связку и очищенный ствол.'],['Пила','Распили ствол из рюкзака на 2 доски и 5 дров.'],['Лопата','Копай землю. С наживкой рыба клюёт быстрее.'],['Кирка','Расколи валун и подбери 5 камней.'],['Меч','Удар по дуге. Удерживай кнопку в бою.'],['Лук','Стреляет в ближайшего зомби. Нужны стрелы.'],['Стрелы ×6','Два попадания побеждают зомби.'],['Ледяные ×4','Замедляют врага на 3,7 секунды.']];
const gearNames=['','','','Кирка','Меч','Лук','Стрелы','Ледяные'];
function gearPic(g,i){
 if(i===3){stroke(g,0,15,0,-10,'#c69965',4);polygon(g,[[-17,-4],[-11,-12],[0,-15],[11,-12],[17,-4],[7,-8],[-7,-8]],'#ccded6','#4d5e59');stroke(g,0,-14,0,-8,'#976435',6)}
 if(i===4){polygon(g,[[-4,6],[-4,-13],[0,-21],[4,-13],[4,6]],'#e7eef0','#3c5a62');stroke(g,1,-14,1,6,'#789ba5',2);stroke(g,0,6,0,16,'#925533',5);stroke(g,-8,6,8,6,'#efc477',4);ellipseIcon(g,0,16)}
 if(i===5){g.strokeStyle='#e2ac63';g.lineWidth=3;g.beginPath();g.moveTo(-7,-20);g.quadraticCurveTo(20,0,-7,20);g.stroke();stroke(g,-7,-20,-7,20,'#fae3b2',1);stroke(g,6,-3,6,3,'#623d32',4)}
 if(i>=6){let c=i===7?'#93edff':'#e6d3ac';stroke(g,0,-13,0,16,'#c49b64',2);polygon(g,[[-5,-9],[0,-20],[5,-9],[0,-11]],c);for(let y of [8,12])for(let d of [-1,1])stroke(g,0,y,4*d,y+4,c,2)}
}
function ellipseIcon(g,x,y){oval(g,x,y,3,3,'#e1ba76')}
function initExtra(){
 kit.logs??=0;kit.arrows??=0;kit.ice??=0;kit.wins??=0;kit.wave??=null;
 if(!kit.quarry){kit.quarry=true;for(let [x,y] of [[733,1085],[978,1080],[850,962],[450,535],[1160,810],[1080,465],[680,320],[430,855],[1280,655]])resources.push({x,y,v:.6,type:'boulder'})}
 shots=[];swing=null;cool=0;redHit=0;pressed=0;combatUI()
}
function partsArt(r){
 let x=r.x,y=r.y;
 if(r.type==='boulder'){ctx.save();ctx.translate(x,y);ellipse(4,4,36,13,'#192a2677');polygon(ctx,[[-33,-4],[-21,-32],[1,-41],[24,-31],[32,-9],[17,5],[-16,6]],'#46575b','#253e40');polygon(ctx,[[-33,-4],[-21,-32],[1,-41],[7,-18],[-13,-5]],'#8da49e');polygon(ctx,[[-21,-32],[1,-41],[24,-31],[7,-18]],'#bec7b7');polygon(ctx,[[7,-18],[24,-31],[32,-9],[14,-3]],'#687e80');line(-4,-35,3,-23,'#354845',2);line(3,-23,-5,-19,'#354845',2);line(-5,-19,-1,-10,'#354845',2);ctx.restore();return}
 if(r.type==='fallen'){for(let i=-1;i<=1;i++)for(let d of [-1,1]){let xx=x+15*i;line(xx,y,xx+9,y+d*21,'#674130',4);line(xx+8,y+d*20,xx+19,y+d*28,'#a3804e',2);ellipse(xx+10,y+d*24,10,7,'#52703c');ellipse(xx+9,y+d*27,7,4,'#94a656')}timber(r);return}
 if(r.type==='bundle'){for(let i=-1;i<=1;i++)line(x-15,y+5+i*4,x+14,y-6+i*4,i?'#c7935d':'#714328',3);line(x-3,y-6,x+2,y+5,'#edd395',3);return}
 for(let i=0;i<5;i++){let a=i*2.4,xx=x+Math.sin(a)*13,yy=y+Math.cos(a)*7;ellipse(xx,yy,7,5,'#526467');ellipse(xx-1,yy-2,5,3,'#bec9be')}
}
function addDrop(type,x,y,side=1){resources.push({type,x,y,v:.5,side,used:false});landDirty=true}
function processJob(){
 let j=job;let r=j.r,cut=j.i===4;
 if(j.age>.34+j.hit*.43&&j.hit<3){j.hit++;noiseFX('step');tone(cut?670:170,.09);for(let n=0;n<9;n++)particles.push({x:r.x,y:r.y-8,dx:Math.random()*90-45,dy:-Math.random()*80,life:.45,chip:true})}
 if(j.age<1.38)return;
 if(cut){r.used=true;r.renew=t+1800;addDrop('rubble',r.x,r.y);message('Валун расколот · подбери 5 камней')}
 else{r.type='log';addDrop('bundle',r.x,r.y-26);message('Ветки обрублены · подбери связку и ствол')}
 landDirty=true;job=null;save()
}
function takeDrop(r){
 if(r.type==='boulder'){if(!kit.owned[3])return shop(true);job={i:4,r,side:r.x<p.x?-1:1,age:0,hit:0};target=null;message('Дробим валун…');return}
 if(r.type==='fallen'){if(!kit.owned[0])return shop(true);job={i:5,r,side:r.x<p.x?-1:1,age:0,hit:0};target=null;message('Обрубаем ветки…');return}
 if(r.type==='bundle'){wood+=3;kit.poles++;message('+3 ветки и 1 жердь')}
 if(r.type==='log'){kit.logs++;message('Ствол в рюкзаке · распили через «Крафт»')}
 if(r.type==='rubble'){kit.stone+=5;message('+5 камней в рюкзаке')}
 act(7,440,r.x-p.x);r.used=true;landDirty=true;noiseFX('step');save()
}
function sawLog(){
 if(!menu||aboard||!kit.logs||!kit.owned[1])return;
 shop(false);job={i:1,r:{type:'log',x:p.x+24,y:p.y+9,v:.5},side:1,age:0,hit:0};message('Распиливаем ствол…')
}
$('sawLog').onclick=sawLog;
let shots=[],swing=null,cool=0,redHit=0,pressed=0;
function armory(){
 writeLabel('supplies','Стволы '+kit.logs+' · Жерди '+kit.poles+' · Доски '+kit.planks+' · Стрелы '+kit.arrows+' · Ледяные '+kit.ice);
 $('sawLog').disabled=!kit.logs||!kit.owned[1]||aboard;
 writeLabel('sawLog',!kit.owned[1]?'Для распила нужна пила':!kit.logs?'Нет стволов':'Распилить 1 ствол');
 $('raid').disabled=aboard||!(kit.owned[4]||(kit.owned[5]&&(kit.arrows||kit.ice)));
 writeLabel('raid',aboard?'Сначала выйди на берег':$('raid').disabled?'Нужен меч или лук со стрелами':'Вызвать 4 зомби');
}
function startWave(auto=false){
 if(aboard||kit.wave||auto!==true&&(!menu||!(kit.owned[4]||(kit.owned[5]&&(kit.arrows||kit.ice)))))return;
 shop(false);let foes=[];
 for(let i=0;i<4;i++){let center=Math.atan2(655-p.y,850-p.x),a=center+(i-1.5)*.8,dist=135+i*31;
 let x=p.x+Math.cos(a)*dist,y=p.y+Math.sin(a)*dist;
 if(!island(x,y)){a=center+(i-1.5)*.3;x=p.x+Math.cos(a)*dist;y=p.y+Math.sin(a)*dist}
 let boss=i===3;
 foes.push({x,y,boss,kind:i,phase:i*2,h:boss?240:70,slow:0,hit:0,delay:boss?12:i*5,attack:8})}
 kit.wave={foes,wait:30};target=null;combatUI();save()
}
$('raid').onclick=startWave;
function combatUI(){
 let on=!!kit.wave&&active;let changed=$('combat').hidden===on;$('combat').hidden=!on;$('actionbar').style.display=on?'none':'';if(changed)applyLayout();if(!on)return;
 $('workshop').hidden=$('dig').hidden=true;
 writeLabel('blade',kit.owned[4]?'⚔ Меч':'Кулак');writeLabel('bow','Лук · '+kit.arrows);writeLabel('frost','Лёд · '+kit.ice);
 $('bow').disabled=!kit.owned[5]||!kit.arrows;$('frost').disabled=!kit.owned[5]||!kit.ice;
 let brute=kit.wave.foes.find(z=>z.boss);
 writeLabel('hint',brute?.wind?'Уходи из красного круга!':brute?.rest?'Громила оглушён · атакуй!':kit.wave.wait?'Волна через '+Math.ceil(kit.wave.wait/10)+' с':'Зомби · '+kit.wave.foes.length+(brute?' · Громила '+brute.h+'/240':' из 4 · тяни для прицела'))
}
function closestEnemy(){return kit.wave.foes.reduce((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)<Math.hypot(b.x-p.x,b.y-p.y)?a:b)}
function hurt(z,k,power=1){z.h-=Math.round(core.strike_damage(k)*power*(z.rest?1.5:1));z.hit=2;if(k===7)z.slow=37;noiseFX('step');if(k<=4&&!z.boss){let a=Math.atan2(z.y-p.y,z.x-p.x);z.x+=Math.cos(a)*9;z.y+=Math.sin(a)*9}}
function attack(k,angle=null,power=.67){
 let w=kit.wave;if(!active||!w||w.wait||cool||!w.foes.length)return;
 let z=closestEnemy(),d=Math.hypot(z.x-p.x,z.y-p.y),a=angle??Math.atan2(z.y-p.y,z.x-p.x);
 if(k===4){if(angle===null&&d>65)return;cool=5;swing={a,life:4,at:performance.now()};noiseFX('step');for(let v of w.foes){let delta=Math.atan2(v.y-p.y,v.x-p.x)-a;if(Math.cos(delta)>.15&&Math.hypot(v.x-p.x,v.y-p.y)<66)hurt(v,kit.owned[4]?4:0)}}
 else{let key=k===6?'arrows':'ice';if(!kit.owned[5]||!kit[key]||(angle===null&&d>175+235*power))return;kit[key]--;let range=175+235*power;
 act(11,350,Math.cos(a));shots.push({x:p.x,y:p.y,k,a,left:range,range,power,speed:25+power*29});cool=5;tone(240+power*135,.09);noiseFX('crackle')}
}
function fightTick(){
 let w=kit.wave;if(!w)return;if(w.wait){w.wait--;return}
 if(cool)cool--;if(swing&&!--swing.life)swing=null;if(redHit)redHit--;
 if(pressed)attack(pressed);
 for(let v of shots){

  let dx=Math.cos(v.a),dy=Math.sin(v.a),step=Math.min(v.speed,v.left),hit=null,best=Infinity;
  for(let enemy of w.foes){
   let x=enemy.x-v.x,y=enemy.y-v.y,q=x*dx+y*dy;
   if(enemy.h>0&&q>=-5&&q<=step+4&&q<best&&Math.abs(x*dy-y*dx)<(enemy.boss?24:15)){hit=enemy;best=q}
  }
  if(hit)hurt(hit,v.k,.6+.65*v.power);
  v.x+=step*dx;v.y+=step*dy;v.left-=step;v.dead=!!hit||v.left<=0
 }
 shots=shots.filter(v=>!v.dead);w.foes=w.foes.filter(z=>z.h>0);
 if(!w.foes.length){resetAim();kit.wins++;kit.wave=null;pressed=0;shots=[];cool=0;swing=null;redHit=0;combatUI();message('Волна отбита! Побед — '+kit.wins);save();return}
 for(let z of w.foes){if(z.delay>0){z.delay--;continue}if(z.slow)z.slow--;if(z.hit)z.hit--;if(z.attack)z.attack--;
 let a=Math.atan2(p.y-z.y,p.x-z.x),d=Math.hypot(z.x-p.x,z.y-p.y),speed=z.slow?1.1:4.7;
 if(z.boss){
   if(z.rest){z.rest--;continue}
   if(z.wind){
     if(!--z.wind){
       z.rest=14;tone(67,.28);noiseFX('step');
       if(Math.hypot(p.x-z.tx,p.y-z.ty)<=62){hp=Math.max(0,hp-190);redHit=5}
     }
     continue
   }
   if(d<52){z.wind=11;z.tx=p.x;z.ty=p.y;tone(155,.22);continue}
   speed=z.slow?1:3.9
 }
 if(d>24){z.x+=Math.cos(a)*speed;z.y+=Math.sin(a)*speed}
 else if(!z.attack){hp=Math.max(0,hp-55);z.attack=14;z.swipe=5;redHit=3;tone(94,.15)}
 }
}
// Simulation runs at 10 Hz. Interpolate only the display coordinates.
let drowned=null;
const fallen=[];
function drawFoe(z,now,death=-1){
 const q=Math.min(1,Math.max(0,acc*10)),boss=z.boss;
 const x=z.x+((z.oldX??z.x)-z.x)*(1-q), y=z.y+((z.oldY??z.y)-z.y)*(1-q);
 if(x<cam.x-65||x>cam.x+W+65||y<cam.y-22||y>cam.y+H+102)return;
 const side=(z.wind||z.rest?z.tx:p.x)>=x?1:-1;
 const kind=boss?3:(z.kind??0)%3;
 const clock=(t+q)*100;
 let row=kind*4,col=Math.floor((z.phase??0)+q*(z.rate||0))%10;
 if(death>=0){row+=boss?5:3;col=Math.min(9,Math.floor(death*13))}
 else if(boss&&z.wind){
  const progress=(11-z.wind+q)/11;
  if(progress<.83){row=13;col=Math.min(9,Math.floor(progress*14))}
  else{row=14;col=Math.min(2,Math.floor((progress-.83)*17.65))}
 }else if(boss&&z.rest){
  const since=14-z.rest+q;
  if(since<3.5){row=14;col=3+Math.floor(since*2)}
  else{row=15;col=Math.floor(since*1.6)%10}
 }else if(z.hit){row+=boss?4:2;col=Math.min(9,Math.floor((2-z.hit+q)*5))}
 else if(!boss&&z.swipe>0){row++;col=Math.floor((5-z.swipe+q)*2)}
 else if(!z.rate){col=Math.floor(clock/340+kind*3)%2+2}
 const size=boss?112:91,bar=boss?23:14,top=boss?-84:-56;
 ctx.save();ctx.translate(x,y);ctx.scale(side,1);
 if(death>=0)ctx.globalAlpha=Math.min(1,(1-death)*3);
 ellipse(1,5,bar,5,'#100e20a8');
 ctx.drawImage(drowned,col*96,row*96,96,96,-size/2,-size*133/168,size,size);
 if(death>=0){ctx.restore();return}
 if(z.slow){
  for(let i=-1;i<=1;i++){
   const h=7+4*Math.sin(clock*.007+i*2);
   polygon(ctx,[[i*10-4,5],[i*10-2,-h],[i*10+4,3]],'#68dff5a6','#cdffff')
  }
 }
 if(z.hit){
  const r=6+(2-z.hit+q)*5;
  for(let i=0;i<5;i++){
   const a=i*1.256+q*.2,dx=Math.cos(a),dy=Math.sin(a);
   line(dx*r,dy*r-24,dx*(r+6),dy*(r+6)-24,'#fff6b0',2)
  }
 }
 if(boss&&z.rest){
  for(let i=0;i<3;i++){
   const angle=i*2.094+clock*.009,u=Math.sin(angle)*19,v=-65+Math.cos(angle)*4;
   polygon(ctx,[[u-5,v],[u-1,v-1],[u,v-5],[u+2,v-1],[u+5,v],[u+1,v+2],[u,v+5],[u-1,v+1]],'#fff494','#8d5122')
  }
 }
 z.barX=x;z.barY=y+top;
 ctx.restore()
}
function foeBars(){
 const foes=kit.wave.foes;
 for(let i=0;i<foes.length;i++){
  const z=foes[i],bar=z.boss?23:14,x=z.barX;
  if(!Number.isFinite(x))continue;
  let y=z.barY;
  for(let pass=0;pass<i;pass++){
   for(let j=0;j<i;j++){
    const prev=foes[j];
    if(Math.abs(x-prev.barX)<bar+(prev.boss?23:14)+4&&Math.abs(y-prev.labelY)<8)y=prev.labelY-8
   }
  }
  z.labelY=y;
  line(x-bar,y,x+bar,y,'#1b1322',5);
  line(x-bar,y,x-bar+2*bar*Math.max(0,z.h)/(z.boss?240:70),y,z.slow?'#79faff':z.boss?'#ffb02f':'#fc7463',3)
 }
}
function drawFalls(now){
 for(let i=fallen.length-1;i>=0;i--){
  const z=fallen[i],u=(t+acc*10-z.fellAt)/(z.boss?8:5);
  if(u>=1)fallen.splice(i,1);
  else drawFoe(z,now,Math.max(0,u))
 }
}
function combatArt(now){
 if(!kit?.wave)return;
 for(let z of kit.wave.foes){
 let x=z.x,y=z.y;
 if(!drowned){let side=p.x>x?1:-1,b=Math.sin(now*.009+x)*3;
 ctx.save();ctx.translate(x,y);ctx.scale(side,1);
 if(z.boss){ctx.scale(1.65,1.65);if(z.rest)ctx.scale(1,.74);else if(z.wind)ctx.rotate(-.16)}
 ellipse(0,4,14,5,'#15231d88');
 line(-5,-4,-5+b,5,'#362f38',5);line(4,-4,4-b,5,'#413845',5);
 let skin=z.hit?'#ffddac':z.slow?'#87e2fe':'#a4b972';
 polygon(ctx,[[-10,-19],[7,-21],[11,-2],[3,-5],[-2,0],[-10,-3]],z.boss?'#af3a26':'#794653','#392c32');
 line(2,-15,14,-13+b,skin,5);line(-6,-11,9,-7+b,skin,4);
 ellipse(0,-24+b*.4,11,11,'#324736');ellipse(1,-24+b*.4,10,10,skin);
 polygon(ctx,[[-9,-27],[-7,-35],[0,-33],[5,-36],[8,-30],[0,-29],[-4,-24]],'#354534');
 for(let i of [-2,6]){ellipse(i,-24,3,3,'#3f2a31');ellipse(i,-24,1.5,1.6,'#ffb464')}
 line(0,-18,6,-18,'#42362e',2);if(z.boss){
  polygon(ctx,[[-12,-20],[0,-23],[11,-20],[8,-13],[-9,-13]],'#3b3436','#f3ac52');
  for(let i of [-8,0,8])ellipse(i,-17,1.6,1.6,'#ffb94b');
  polygon(ctx,[[-10,-29],[-12,-39],[-5,-34],[0,-41],[5,-34],[11,-39],[9,-29]],'#f9bc56','#512f22');
  let fist=z.wind?-30:z.rest?0:-9+b;
  line(7,-14,16,fist,skin,6);ellipse(16,fist,6,6,'#54312b');ellipse(16,fist,5,4,z.wind?'#ff8141':'#c48649');
  if(z.rest)for(let i=0;i<3;i++)ellipse(Math.sin(i*2+now*.009)*12,-48+Math.cos(i*2+now*.009)*2,1.8,1.8,'#fff686')
 }
 line(-12,-42,12,-42,'#321f24',4);line(-12,-42,-12+24*z.h/(z.boss?240:70),-42,z.slow?'#96edff':'#fc9277',3);ctx.restore();
 }
 let sx=x-cam.x,sy=y-cam.y;if(sx<10||sx>W-10||sy<45||sy>H-25){let a=Math.atan2(y-p.y,x-p.x);ctx.save();ctx.translate(p.x+Math.cos(a)*85,p.y+Math.sin(a)*85);ctx.rotate(a);polygon(ctx,[[8,0],[-5,5],[-5,-5]],'#ffe0a2');ctx.restore()}
 }
 if(swing){ctx.save();ctx.translate(p.x,p.y-10);ctx.rotate(swing.a);ctx.strokeStyle='#ffecb4cc';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,45,-1.25,1.25);ctx.stroke();ctx.rotate(Math.min(1,(now-swing.at)/320)*2.1-1);line(0,0,14,0,'#bc8952',5);if(kit.owned[4]){line(14,-6,14,6,'#ecc66e',4);line(15,0,44,0,'#eff6db',5)}ctx.restore()}
 for(let v of shots){
 let q=Math.min(.99,acc/.1),s=Math.max(0,v.left-v.speed*q),f=1-s/v.range,dx=Math.cos(v.a),dy=Math.sin(v.a),x=v.x+(v.left-s)*dx,y=v.y+(v.left-s)*dy;
 ellipse(x,y,5,1.8,'#03172166');ctx.save();ctx.translate(x,y-12-34*f*(1-f));ctx.rotate(Math.atan2(dy-34*(1-2*f)/v.range,dx)+Math.PI/2);ctx.scale(.68,.68);toolPic(ctx,v.k);ctx.restore()
 }
 if(redHit){ctx.fillStyle='#ff533121';ctx.fillRect(cam.x,cam.y,W,H)}
}
let aim=null;
function resetAim(){if(aim)$(aim.id).style.transform='';aim=null}
for(let [id,k] of [['blade',4],['bow',6],['frost',7]]){
 let b=$(id);
 b.onpointerdown=e=>{
  if(aim||!kit.wave)return;e.preventDefault();audioStart();b.setPointerCapture(e.pointerId);
  aim={start:performance.now(),id,k,pid:e.pointerId,x:e.clientX,y:e.clientY,a:null}
 };
 b.onpointermove=e=>{
  if(!aim||aim.pid!==e.pointerId)return;
  let x=e.clientX-aim.x,y=e.clientY-aim.y,d=Math.hypot(x,y);
  aim.a=d>9?Math.atan2(y,x):null;
  b.style.transform='translate('+x/Math.max(1,d/17)+'px,'+y/Math.max(1,d/17)+'px)'
 };
 b.onpointerup=e=>{if(aim?.pid===e.pointerId){attack(k,aim.a,drawPower());resetAim()}};
 b.onpointercancel=b.onlostpointercapture=e=>{if(aim?.pid===e.pointerId)resetAim()};
 b.onclick=e=>{if(e.detail===0)attack(k)}
}
function drawPower(){let dt=performance.now()-aim.start;return aim.a===null&&dt<160?.67:Math.min(1,.32+dt/1050)}
function combatGuide(){
 if(!aim||!kit.wave)return;
 let z=closestEnemy(),a=aim.a??Math.atan2(z.y-p.y,z.x-p.x);
 ctx.save();ctx.translate(W/2,H*.47);ctx.rotate(a);
 ctx.fillStyle=aim.k===7?'#55e7ff55':'#f8da8055';ctx.strokeStyle=aim.k===7?'#aaf4ff':'#fff1c1';ctx.lineWidth=2;
 if(aim.k===4){ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,65,-1.42,1.42);ctx.closePath();ctx.fill();ctx.stroke()}
 else{
 let force=drawPower(),range=175+235*force;
 ctx.rotate(-a);ctx.translate(0,-12);ctx.rotate(a);
 ctx.save();ctx.strokeStyle='#e7ae65';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(12,-21);ctx.quadraticCurveTo(32,0,12,21);ctx.stroke();
 let n=10-force*24;
 line(12,-21,n,0,'#f9e4c6',1.3);line(n,0,12,21,'#f9e4c6',1.3);line(n,0,n+40,0,'#ead69a',2);
 ctx.restore();ctx.fillRect(25,-3,range-25,6);ctx.setLineDash([8,5]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(range,0);ctx.stroke();polygon(ctx,[[range,0],[range-13,-7],[range-13,7]],'#fff9cd');line(32,6,32+force*52,6,force===1?'#8affaa':'#f9cf76',3)}
 ctx.restore()
}

function initKit(s){landDirty=true;
 kit=s?.kit||{stone:0,bait:0,owned:[0,0,0],holes:[]};initExtra();kit.poles??=0;kit.planks??=0;plan=null;job=null;menu=false;$('shop').hidden=true;
 if(!s?.kit)resources.push({x:819,y:1140,type:'rock',v:.7},{x:914,y:1090,type:'rock',v:.5},{x:932,y:1140,type:'rock',v:.4},{x:767,y:1110,type:'rock',v:.6},{x:883,y:1075,type:'tree',v:.6});
}
function toolPic(g,i){if(i>=3)return gearPic(g,i);
 stroke(g,0,10,0,-12,'#523c29',6);stroke(g,0,10,0,-12,'#cea16a',3);
 if(i===0){polygon(g,[[-5,-15],[3,-15],[12,-19],[14,-7],[3,-10],[-5,-10]],'#96afaa','#344640');stroke(g,12,-18,14,-7,'#f9efce',2)}
 if(i===1){polygon(g,[[-5,-13],[6,-13],[4,14],[-4,14]],'#bccbc0','#485752');for(let j=-9;j<14;j+=4)stroke(g,4,j,7,j-2,'#dde6ce',1.8);stroke(g,-5,13,5,13,'#c38b4a',6)}
 if(i===2){polygon(g,[[-7,-9],[-6,-15],[0,-21],[6,-15],[7,-9]],'#b2c7ba','#35483c');stroke(g,-4,10,4,10,'#e1ba7d',4)}
}
function shop(open){if(plan||kit.wave)return;
 if(!active||job||fish)return;landing=null;
 menu=open;target=null;keys={};joy={x:0,y:0};$('shop').hidden=!open;if(!open)return;
 showRecords();armory();$('hutInfo').textContent=kit.hut?'Построен · Укрывает от ночного холода':'Камни '+kit.stone+'/3 · Жерди '+kit.poles+'/2 · Доски '+kit.planks+'/4';
 $('blueprint').disabled=!canPay()||aboard;$('blueprint').textContent=kit.hut?'Готово':aboard?'Нужна суша':'Выбрать место';
 $('stock').textContent='Ветки '+wood+'   ·   Камни '+kit.stone+'   ·   Наживка '+kit.bait;
 $('cards').innerHTML=recipes.map(([name,desc],i)=>{
 let cost=core.craft_cost(i),a=Math.floor(cost/10),b=cost%10,has=kit.owned[i]||0,ok=core.can_craft(i,wood,kit.stone,has);
 return '<div class="recipe"><canvas width="96" height="96"></canvas><div><strong>'+name+'</strong><p>'+desc+'</p>'+(has?'<em>В рюкзаке</em>':'<small>Ветки '+Math.min(wood,a)+'/'+a+' · Камни '+Math.min(kit.stone,b)+'/'+b+'</small>')+'</div><button '+(ok?'':'disabled')+' data-tool="'+i+'">'+(has?'✓':'Создать')+'</button></div>'}).join('');
 $('cards').querySelectorAll('canvas').forEach((el,i)=>{let g=el.getContext('2d');g.translate(48,54);g.scale(2,2);g.rotate(i===1?.7:.5);toolPic(g,i)});
}
function craft(i){if(!menu||!Number.isInteger(i)||i<0||i>7||!core.can_craft(i,wood,kit.stone,kit.owned[i]||0))return false;
 let cost=core.craft_cost(i);wood-=Math.floor(cost/10);kit.stone-=cost%10;if(i===6)kit.arrows+=6;else if(i===7)kit.ice+=4;else kit.owned[i]=1;noiseFX('step');save();return true}
$('cards').onclick=e=>{let b=e.target.closest('button');if(b&&craft(+b.dataset.tool))shop(true)};
$('workshop').onclick=()=>shop(true);$('closeShop').onclick=()=>shop(false);
function work(i,r){
 if(kit.wave||plan||!active||job||fish||menu||aboard)return;
 if(!kit.owned[i]){shop(true);return}
 if(i===2&&kit.holes.some(h=>Math.hypot(h.x-p.x,h.y-p.y)<32)){message('Здесь уже копали. Отойди на пару шагов.');return}
 target=null;job={i,r,age:0,side:r&&r.x<p.x?-1:1,hit:0};message(['Рубим дерево…','Пилим ствол…','Копаем…'][i])
}
$('dig').onclick=()=>work(2,null);
function stepWork(dt){
 let j=job;if(!j)return;let {i,r,side}=j;j.age+=dt;
 if(i>=4)return processJob();if(i===3){if(j.age>j.hit*.55){noiseFX('step');j.hit++}if(j.age>=1.8){job=null;message('Шалаш готов · Здесь тепло ночью');save()}return}
 let limit=[3,5,1][i],interval=[.52,.23,.6][i];
 if(j.hit<limit&&j.age>interval*(j.hit+.8)){j.hit++;noiseFX('step');if(i===0)tone(145,.1);
 for(let n=0;n<10;n++)particles.push({x:r?r.x:p.x+10,y:r?r.y-7:p.y+4,dx:(Math.random()-.5)*95,dy:-Math.random()*65,life:.42,chip:true})}
 if(j.age<[2.52,1.3,.85][i])return;
 if(i===0){r.type='stump';addDrop('fallen',r.x+side*35,r.y,side);noiseFX('paddle');tone(87,.24);message('Дерево упало · обруби ветки')}
 if(i===1){kit.logs--;wood+=5;kit.planks+=2;message('+2 доски и 5 дров')}
 if(i===2){kit.holes.push({x:p.x,y:p.y});kit.bait+=2;message('+2 наживки · Используются при забросе')}
 landDirty=true;job=null;save()
}
function workArt(){
 if(!job||job.i===3)return;let {i,r,age,side}=job;if(i===0&&age>1.56)return;
 let x=p.x+side*7,y=p.y-9,ax=r?r.x:p.x+15,ay=r?r.y-6:p.y+5;
 if(i===1)timber(r);let q=age/[.52,.23,.6,1,.43,.43][i]%1,z=i===1?.88:Math.pow(Math.sin(Math.min(1,q/.82)*Math.PI/2),3);
 if(heroAtlas){
  const reach=Math.min(1,z),angle=Math.atan2(ay-handY,(ax-handX)*side);
  ctx.save();ctx.translate(handX,handY);ctx.scale(side,1);
  ctx.rotate(i===1?1.45:-.65+(angle+Math.PI/2+.65)*reach);
  const length=Math.hypot(ax-handX,ay-handY);
  if(i!==1&&length>29)ctx.scale(1,Math.min(1.7,1+reach*(length/26-1)));
  ctx.translate(0,i===1?-10:-8);toolPic(ctx,i===4?3:i===5?0:i);ctx.restore();return
 }
 let tx=x+(ax-x)*z,ty=y+(ay-y)*z-14*(1-z);
 ctx.save();ctx.translate(tx,ty);ctx.scale(side,1);ctx.rotate((i===0||i>=4)?-.95+z*2.15:i===1?1.45:Math.PI*z);ctx.translate(0,i===1?Math.sin(age*27)*9:13);toolPic(ctx,i===4?3:i===5?0:i);ctx.restore()
}
function timber(r){let x=r.x,y=r.y;line(x-26,y+5,x+26,y+5,'#23312766',17);line(x-26,y,x+26,y,'#593e2c',16);line(x-26,y-3,x+26,y-3,'#9b683e',8);line(x-25,y-5,x+26,y-5,'#c99d62',2);ellipse(x+26,y,5,8,'#e6b778');ellipse(x+26,y,3,5,'#986637');ellipse(x+26,y,2,4,'#d7ad75')}

function save(){try{if(active)localStorage.setItem('ember-v3-save',JSON.stringify({cycle:DAY,kit,t,hp,hunger,wood,berries,rawFish,cookedFish,totalFish,p,fire,boat,aboard,resources,seed}))}catch{}}
function saved(){try{let s=JSON.parse(localStorage.getItem('ember-v3-save'));if(s&&!s.cycle){let v=s.t%900,shift=Math.floor(s.t/900)*DAY+Math.floor(v<750?v*2:1500+(v-750)*80/150)-s.t;s.t+=shift;for(let r of s.resources)if(r.renew)r.renew+=shift;s.cycle=DAY}return s&&s.hp>0&&s.t<DAY*DAYS&&Array.isArray(s.resources)?s:null}catch{return null}}
function resetSave(){try{localStorage.removeItem('ember-v3-save')}catch{}}
function restart(continueGame=false){fallen.length=0;gesture=null;lastStep=0;heading=0;look=1;let s=continueGame?saved():null;if(s){({t,hp,hunger,wood,berries,rawFish,cookedFish,totalFish,p,fire,boat,aboard,resources,seed}=s)}else{p={...START};boat={...BOAT_START,angle:0};aboard=false;t=0;hp=hunger=1000;wood=berries=rawFish=cookedFish=totalFish=0;fire=null;gen();resetSave()}resetAim();landing=null;initKit(s);fish=null;holding=false;target=null;particles=[];acc=0;active=true;$('overlay').hidden=true;$('fishing').hidden=true;audioStart();message('Для топора нужны 2 ветки и 1 камень');save()}
// Positions are static. A new world, a restored save or a new drop changes the index.
let indexed=null, count=-1, cells=new Map(), depth=[], visible=[], bounds='';
function indexWorld(){
 if(indexed===resources&&count===resources.length)return;
 indexed=resources;count=resources.length;cells.clear();bounds='';
 depth=resources.slice().sort((a,b)=>a.y-b.y);
 for(const r of resources){
  const k=Math.floor(r.x/160)+64*Math.floor(r.y/160);
  if(!cells.has(k))cells.set(k,[]);
  cells.get(k).push(r);
 }
}
function inView(x,y,w,h){
 indexWorld();
 const a=Math.floor(x/160),b=Math.floor(y/160),c=Math.ceil((x+w)/160),d=Math.ceil((y+h)/160);
 const key=[a,b,c,d].join('/');
 if(bounds!==key){
  bounds=key;
  visible=depth.filter(r=>r.x>=a*160-140&&r.x<=c*160+140&&r.y>=b*160-80&&r.y<=d*160+180);
 }
 return visible;
}
function closest(){if(aboard)return null;let near=null,best=Infinity;indexWorld();
for(let j=Math.floor((p.y-56)/160);j<=Math.floor((p.y+56)/160);j++)
for(let i=Math.floor((p.x-56)/160);i<=Math.floor((p.x+56)/160);i++)
for(let r of cells.get(i+64*j)||[]){if(r.used||!['stick','berry','tree','rock','log','fallen','bundle','boulder','rubble'].includes(r.type))continue;if(Math.abs(p.x-r.x)>56||Math.abs(p.y-r.y)>56)continue;let d=(p.x-r.x)**2+(p.y-r.y)**2;if(d<best&&core.near(p.x|0,p.y|0,r.x|0,r.y|0,55)){near=r;best=d}}return near}
function nearBoat(){return !aboard&&Math.hypot(p.x-boat.x,p.y-boat.y)<90}
function findLand(max=95){if(!aboard)return null;for(let rad=20;rad<=max;rad+=8){for(let i=0;i<24;i++){let a=i/24*Math.PI*2,x=boat.x+Math.cos(a)*rad,y=boat.y+Math.sin(a)*rad;if(island(x,y))return {x,y}}}return null}
function board(){landing=null;if(fish){message('Сначала убери удочку');return}if(aboard){let land=findLand();if(!land){message('Подплыви ближе к берегу');return}p={...land};aboard=false;target=null;rowing=false;noiseFX('splash');message('Ты на берегу')}else if(nearBoat()){p={x:boat.x,y:boat.y};aboard=true;target=null;noiseFX('splash');message('Греби джойстиком. Ищи круги на воде.')}save()}
function gather(){landing=null;if(kit.wave||plan||!active||menu||fish||job)return;audioStart();let r=closest();if(aboard||(nearBoat()&&(!r||Math.hypot(p.x-r.x,p.y-r.y)>31))){board();return}if(!r){message('Подойди к веткам или камням');return}
if(r.type==='tree')return work(0,r);
if(['log','fallen','bundle','boulder','rubble'].includes(r.type))return takeDrop(r);
if(r.type==='berry'){berries+=3;message('+3 ягоды')}else if(r.type==='rock'){kit.stone++;message('+1 камень')}else{wood++;message('+1 ветка')}
act(7,440,r.x-p.x);landDirty=true;r.used=true;r.renew=t+(r.type==='berry'?1800:900);noiseFX('step');save()}
function eat(){if(kit.wave||plan||!active||job||menu)return;audioStart();if(!berries&&!cookedFish){message(rawFish?'Рыбу надо приготовить на костре':'Нет еды');return}if(hunger===1000){message('Ты пока сыт');return}act(8,670,look);if(cookedFish&& (hunger<720||!berries)){cookedFish--;hunger=core.eat_fish(hunger);message('Съедена жареная рыба')}else{berries--;hunger=core.eat(hunger);message('Съедены ягоды')}noiseFX('step');save()}
function warmFire(){return !aboard&&fire&&fire.life>0&&core.near(p.x|0,p.y|0,fire.x|0,fire.y|0,110)}
function makeFire(){if(kit.wave||plan||!active||job||menu)return;audioStart();if(aboard){message('Костёр можно развести только на берегу');return}if(fire&&core.near(p.x|0,p.y|0,fire.x|0,fire.y|0,95)){if(wood<1){message('Нужна ветка');return}wood--;fire.life=Math.min(1200,fire.life+360);message('Костёр поддержан');noiseFX('crackle');save();return}if(wood<3){message('Для костра нужны 3 ветки');return}wood-=3;fire={x:p.x+24,y:p.y+18,life:750};tone(180,.2);message('Костёр готов. Ночью держись рядом');save()}
function nearShore(){for(let rad=18;rad<=80;rad+=18)for(let i=0;i<16;i++){let a=i/16*6.283,x=p.x+Math.cos(a)*rad,y=p.y+Math.sin(a)*rad;if(!island(x,y))return {x,y}}return null}
function fishSpot(){let nearest=null,dist=Infinity;for(let s of shoals){let d=Math.hypot(p.x-s.x,p.y-s.y);if(d<dist){dist=d;nearest=s}}return dist<(nearest.kind===3?205:150)?nearest:null}
function bobberPos(){let sp=fishSpot();if(sp&&aboard){let dx=sp.x-p.x,dy=sp.y-p.y,l=Math.hypot(dx,dy);if(l>28){let dist=Math.max(50,Math.min(96,l*.65));let x=p.x+dx/l*dist,y=p.y+dy/l*dist;if(!island(x,y))return {x,y}}}if(!aboard){let shore=nearShore();if(shore){let dx=shore.x-p.x,dy=shore.y-p.y,l=Math.hypot(dx,dy);return {x:shore.x+dx/l*34,y:shore.y+dy/l*34}}}let dx=Math.sin(boat.angle),dy=-Math.cos(boat.angle);for(let i=0;i<8;i++){let a=boat.angle+i*Math.PI/4,x=p.x+Math.sin(a)*68,y=p.y-Math.cos(a)*68;if(!island(x,y))return{x,y}}return{x:p.x+dx*50,y:p.y+dy*50}}
function fishingAction(){landing=null;if(kit.wave||plan||!active||job||menu)return;audioStart();if(fish){cancelFish('Удочка убрана');return}if(rawFish&&warmFire()){rawFish--;cookedFish++;noiseFX('crackle');message('Рыба приготовлена');save();return}if(!aboard&&!nearShore()){message('Рыбачить можно у воды или с лодки');return}fish={stage:'cast',bob:bobberPos()};target=null;holding=false;$('fishing').hidden=false;planCast(fish);renderFishing()}
const trophy='Трофейный тунец',blue='Синий тунец';
const species={
 'Плотва':[7,35,12,16,19,.011,'#3c5a63','#c9593d',13],
 'Окунь':[10,24,13,17,24,.014,'#475629','#e57537',16],
 'Лещ':[13,41,20,27,33,.018,'#826537','#665449',20],
 'Щука':[16,29,17,45,54,.007,'#405937','#d09742',9],
 [blue]:[20,49,26,145,79,.018,'#092e60','#ffca53',14],
 [trophy]:[34,54,30,224,55,.018,'#102344','#ffd269',15]
};
let records={},zoom=1;
try{records=JSON.parse(localStorage.getItem('ember-records'))||{}}catch{}
function showRecords(){
 $('records').innerHTML=Object.keys(species).map(name=>{
  let r=records[name];return '<p>'+name+' · '+(r?formatCatch(r)+' · ×'+r.count:'—')+'</p>'
 }).join('')
}
function formatCatch(q){return q.cm+' см · '+q.kg.toFixed(q.kg>=10?1:2).replace('.',',')+' кг'}
function control(){
 let x=joy.x+(keys.d||keys.ArrowRight?1:0)-(keys.a||keys.ArrowLeft?1:0),y=joy.y+(keys.s||keys.ArrowDown?1:0)-(keys.w||keys.ArrowUp?1:0);
 return {x,y,l:Math.hypot(x,y)}
}
function planCast(f){
 let {x,y,l}=control();
 if(l>.13){
  let r=30+Math.min(1,l)*116;
  f.bob={x:p.x+x/l*r,y:p.y+y/l*r}
 }
 let b=f.bob;f.valid=!island(b.x,b.y)&&b.x>=-PAD&&b.y>=-PAD&&b.x<=WORLD+PAD&&b.y<=HEIGHT+PAD;
 f.spot=shoals.find(s=>Math.hypot(b.x-s.x,b.y-s.y)<(s.kind===3?112:64));
 f.range=Math.round(Math.hypot(b.x-p.x,b.y-p.y)/4);
}
function castLine(){
 let f=fish;planCast(f);if(!f.valid)return;
 let r=rand(),type=f.spot?.kind;
 let name=type===3?(r<.18?trophy:blue):type===2?(r>.45?'Щука':'Окунь'):type===1?'Лещ':r>.6?'Окунь':'Плотва';
 let [seconds,period,run,base,span,k,back,fin,h]=species[name],cm=base+Math.floor(rand()*span),kg=k*cm**3/1000,big=base>=145;
 let baited=kit.bait>0;if(baited)kit.bait--;
 Object.assign(f,{stage:'wait',castAge:0,timer:(baited?22:38)+Math.floor(rand()*24),phase:0,tension:380,progress:0,slack:0,kind:name,name,seconds,period,run,cm,kg,big,back,fin,h,
  distance:big?name===trophy?130:85:f.range,side:rand()<.5?-1:1,cycle:0,stamina:100,burst:false,jump:0,dir:0,lastRun:0,angle:Math.atan2(f.bob.y-p.y,f.bob.x-p.x)});
 tone(340,.08);save();renderFishing()
}
function cancelFish(msg){if(!fish)return;fish=null;holding=false;$('fishing').hidden=true;message(msg);save()}
function strike(){
 if(!fish)return;audioStart();
 if(fish.stage==='cast')return castLine();
 if(fish.stage==='net')return takeCatch();
 if(fish.stage==='wait')return cancelFish('Слишком рано! Рыба ушла.');
 if(fish.stage==='bite'){fish.stage='fight';fish.tension=410;holding=false;noiseFX('splash');renderFishing()}
}
function takeCatch(){
 let f=fish;if(!f||f.stage!=='net')return;
 rawFish++;totalFish++;noiseFX('splash');tone(520,.2);
 let r=records[f.name];f.record=!r||r.kg<f.kg;
 records[f.name]={kg:f.record?f.kg:r.kg,cm:f.record?f.cm:r.cm,count:(r?.count||0)+1};
 try{localStorage.setItem('ember-records',JSON.stringify(records))}catch{}
 cancelFish((f.record?'Рекорд · ':'Улов · ')+f.kind);landing={...f,age:0}
}
function spool(rate){
 if(!soundOn||!soundContext||soundContext.state!=='running')return;
 let a=soundContext,n=a.currentTime;
 for(let i=0;i<rate;i++){
  let o=a.createOscillator(),g=a.createGain(),at=n+i*.1/rate;
  o.type='triangle';o.frequency.value=560+rate*155;g.gain.setValueAtTime(.052,at);g.gain.exponentialRampToValueAtTime(.0001,at+.017);o.connect(g).connect(a.destination);o.start(at);o.stop(at+.02)
 }
}
function tow(f,match){
 let a=f.angle+f.dir*.56,turn=a-boat.angle+Math.PI/2;
 boat.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*.13;
 let v=match?1.2:f.name===trophy?4:2.9;
 let x=p.x+v*Math.sin(boat.angle),y=p.y-v*Math.cos(boat.angle);
 if(!island(x,y)&&x>-PAD&&y>-PAD&&x<WORLD+PAD&&y<HEIGHT+PAD){p.x=boat.x=x;p.y=boat.y=y}
}
function fishTick(){
 if(!fish)return;let f=fish;
 if(f.stage==='cast')planCast(f);
 else if(f.stage==='wait'){
  if(++f.castAge===5)noiseFX('splash');if(--f.timer<=0){f.stage='bite';f.timer=25;noiseFX('splash');tone(750,.13);try{globalThis.navigator?.vibrate?.([70,55,90])}catch{}}
 }else if(f.stage==='bite'){
  if(--f.timer<=0)return cancelFish('Пропустил поклёвку')
 }else if(f.stage==='net'){
  if(--f.timer<=0){f.stage='fight';f.progress=905;f.tension=350;f.lastRun=14;noiseFX('splash')}
 }else{
  f.phase++;if(f.jump)f.jump--;
  if(f.cycle===0){
   f.side*=-1;f.periodNow=f.period+Math.floor(rand()*7);f.duration=f.run+Math.floor(rand()*5);
   f.dive=f.name==='Лещ'||(f.big&&rand()<.44);
   if(f.name==='Щука'||f.big&&rand()<.28){f.jump=9;noiseFX('splash')}
  }
  if(!f.final&&f.progress>=895){f.final=true;f.lastRun=f.big?15:f.name==='Щука'?17:7;f.progress-=f.big?58:21;noiseFX('splash')}
  f.burst=f.lastRun>0||f.cycle<f.duration;
  f.cycle=(f.cycle+1)%f.periodNow;
  f.dir=f.burst&&!f.dive?f.side:0;
  let c=control(),match=f.dir*c.x<-.32,wrong=f.dir*c.x>.32;
  f.counter=match;
  let delta=f.burst?(holding?57: -16)+(wrong?37:match?-15:0)+(f.dive?(holding?18:0):0):holding?26:-37;
  f.tension=Math.max(f.burst&&!wrong&&!holding?155:0,f.tension+delta);
  f.slack=f.tension===0?f.slack+1:0;
  if(f.tension>=1000){noiseFX('splash');return cancelFish('Леска оборвалась — ослабь натяжение раньше')}
  if(f.slack>=13)return cancelFish('Рыба сошла — леска провисла');
  if(f.big&&aboard&&f.burst)tow(f,match);
  let speed=100/f.seconds;
  if(f.burst){
   if(match)f.progress+=speed*.76;
   else if(wrong||f.tension<130)f.progress=Math.max(0,f.progress-speed*.44);
   if(f.phase%2===0)spool(match?1:f.big?4:2)
  }
  if(holding&&f.tension>=120&&f.tension<=860){
   f.progress+=speed*(f.burst?(match?.8:.18):2.32);
   if(!f.burst&&f.phase%2===0)spool(1)
  }
  if(f.lastRun)f.lastRun--;
  f.stamina=Math.max(0,100-f.progress/10);
  if(f.progress>=1000&&!f.lastRun){f.progress=1000;f.stage='net';holding=false;f.timer=45;f.burst=false;f.dir=0;noiseFX('splash')}
 }
 renderFishing()
}
function renderFishing(){
 if(!fish)return;let f=fish,b=$('reel'),fight=f.stage==='fight',cast=f.stage==='cast',net=f.stage==='net';
 $('fishMeters').hidden=!fight;
 $('cancelFish').textContent=fight||net?'Срезать':'×';
 $('fishPhase').textContent=cast?(f.valid?(f.spot?'Косяк · ':'Заброс · ')+f.range+' м':'Целься в воду'):net?'Рыба у подсака':fight?f.kind+' · '+Math.ceil((1-f.progress/1000)*f.distance)+' м':f.stage==='bite'?'ПОКЛЁВКА!':'Следи за поплавком';
 $('fishHelp').textContent=cast?'Левым стиком задай направление и дальность':net?'Нажми, пока рыба рядом!':fight?
 (f.tension>785?'Отпусти катушку!':f.tension<170?'Подмотай леску!':f.burst?(f.lastRun?'Последний рывок! ':'')+(f.dir?(f.counter?'Удерживай удочку':f.dir>0?'← Удочку влево':'Удочку вправо →'):'Ныряет! Отпусти катушку'):'Рыба устала · крути катушку'):
 f.stage==='bite'?'Подсекай сейчас!':'Дождись полного погружения';
 if(fight){
 $('tensionFill').style.width=f.tension/10+'%';$('tensionFill').style.background=f.tension>785?'#e46856':f.tension<150?'#8aa8a6':'#b4d18c';
 $('catchFill').style.width=f.stamina+'%';$('tensionPercent').textContent=Math.round(f.tension/10)+'%';$('catchPercent').textContent=Math.ceil(f.stamina)+'%'
 }
 b.textContent=cast?'Забросить':net?'Подсак · '+Math.ceil(f.timer/10):fight?'Катушка · держи':'Подсечь';b.classList.toggle('bite',net||f.stage==='bite');b.disabled=cast&&!f.valid;if(f.layoutStage!==f.stage){f.layoutStage=f.stage;applyLayout()}
}

function onReelDown(e){e?.preventDefault();if(!fish)return;if(e?.pointerId!==undefined)try{$('reel').setPointerCapture(e.pointerId)}catch{}if(fish.stage!=='fight')return strike();holding=true}
function onReelUp(){holding=false}
function end(won){resetAim();active=false;fish=null;holding=false;$('fishing').hidden=true;resetSave();$('overlay').hidden=false;$('heading').textContent=won?'Ты выжил!':'Огонь погас';$('intro').textContent=won?`Десять ночей позади. Поймано рыб: ${totalFish}.`:`Ты продержался до дня ${Math.floor(t/DAY)+1}. В следующий раз запасись едой и ветками.`;$('resume').hidden=true;$('start').textContent='Начать заново'}
function tick(){t++;const night=core.is_night(t),warm=warmFire()||safeHut()?1:0;if(t%2===0)hunger=core.advance_hunger(hunger,0);hp=core.advance_health(hp,hunger,night,warm);if(fire&&fire.life>0)fire.life--;fishTick();if(t%50===0){for(let r of resources)if(r.used&&r.renew&&r.renew<=t){landDirty=true;r.used=false;r.renew=0}save()}let day=Math.floor(t/DAY)+1;
if(day%2===0&&!aboard&&!kit.wave){
 if(t%DAY===1400)message('На закате приготовься к нападению!');
 if(night&&!fish&&!job&&!landing&&kit.lastRaid!==day){kit.lastRaid=day;startWave(true)}
}
if(kit.wave){
 const pack=kit.wave.foes;
 for(let i=0;i<pack.length;i++){
  const z=pack[i];z.kind??=i;z.oldX=z.x;z.oldY=z.y;
  if(z.swipe)z.swipe--;
 }
 fightTick();
 for(const z of pack){
  const delta=Math.hypot(z.x-z.oldX,z.y-z.oldY);
  z.phase=((z.phase??0)+(z.rate||0))%10;
  z.rate=Math.min(1.7,delta/(z.boss?5.8:3.8));
  if(z.h<=0&&drowned){z.fellAt=t;fallen.push(z)}
 }
}if(hp===0)end(false);else if(t>=DAY*DAYS)end(true)}
function move(dt){rowing=false;if(fish)return;let x=joy.x+(keys.d||keys.ArrowRight?1:0)-(keys.a||keys.ArrowLeft?1:0),y=joy.y+(keys.s||keys.ArrowDown?1:0)-(keys.w||keys.ArrowUp?1:0);if(x||y)target=null;else if(target){x=target.x-p.x;y=target.y-p.y;if(Math.hypot(x,y)<6){target=null;x=y=0}}let l=Math.hypot(x,y);if(!l)return;let speed=aboard?103:143,sx=x/l*speed*dt,sy=y/l*speed*dt,offset=aboard?PAD:0,nx=core.move_axis(Math.round((p.x+offset)*100),Math.round(sx*100),(WORLD+offset*2)*100)/100-offset,ny=core.move_axis(Math.round((p.y+offset)*100),Math.round(sy*100),(HEIGHT+offset*2)*100)/100-offset,allowed=(a,b)=>aboard?!island(a,b):island(a,b),oldX=p.x,oldY=p.y;if(allowed(nx,ny)){p.x=nx;p.y=ny}else if(allowed(nx,p.y))p.x=nx;else if(allowed(p.x,ny))p.y=ny;if(aboard){boat.x=p.x;boat.y=p.y;let a=Math.atan2(y,x)+Math.PI/2,delta=Math.atan2(Math.sin(a-boat.angle),Math.cos(a-boat.angle));boat.angle+=delta*Math.min(1,dt*7);rowing=Math.abs(oldX-p.x)+Math.abs(oldY-p.y)>.02}}
function ellipse(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}function line(x,y,a,b,c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()}

// Procedural graphics v2 — cached painted terrain and individually seeded sprites.
const artRand=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
function oval(g,x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
function stroke(g,x,y,a,b,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}
function shore(g,sc){g.beginPath();for(let i=0;i<=360;i++){let a=i/360*Math.PI*2,rr=1+.016*Math.sin(a*17)+.02*Math.cos(a*11);let x=850+790*sc*rr*Math.cos(a),y=655+570*sc*rr*Math.sin(a);i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath()}
function patch(g,x,y,rx,ry,color){let r=g.createRadialGradient(x,y,0,x,y,Math.max(rx,ry));r.addColorStop(0,color);r.addColorStop(1,'#ffffff00');g.save();g.translate(x,y);g.scale(rx/Math.max(rx,ry),ry/Math.max(rx,ry));g.translate(-x,-y);oval(g,x,y,Math.max(rx,ry),Math.max(rx,ry),r);g.restore()}
let terrain,palms;
async function loadPlate(name,w,h){
 const img=new Image();
 img.src=name+'.webp';
 await img.decode();
 if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error(name);
 return img;
}
async function artReady(){
 const [land,trees,hero,grips,enemies,sea]=await Promise.allSettled([loadPlate('cay',WORLD,HEIGHT),loadPlate('palms',720,615),loadPlate('hero',1080,1400),fetch('grips.json').then(r=>r.json()),loadPlate('drowned',960,1728),loadPlate('lagoon',1536,1248)]);
 if(sea.value){lagoon=sea.value;waterBase=seaPattern(0);waterLight=seaPattern(1);underGlass=floatGlass()}
 drowned=enemies.value;
 if(grips.value?.length===336&&hero.value){heroAtlas=hero.value;heroGrips=grips.value}
 palms=trees.value;
 terrain=land.value;
 if(!terrain){terrain=surface(WORLD,HEIGHT);paintTerrain()}
}
const ar=artRand(9981);
function paintTerrain(){
 let g=terrain.getContext("2d");g.clearRect(0,0,WORLD,HEIGHT);
 for(let [sc,c] of [[1.065,'#468d82'],[1.044,'#75ac92'],[1.025,'#b3c0a0'],[1.008,'#f3d9a0'],[.991,'#dabb80'],[.96,'#d0b17a'],[.928,'#81955a'],[.907,'#536b42']]){shore(g,sc);g.fillStyle=c;g.fill()}
 // Fine beach speckles, drift lines and stones.
 g.save();shore(g,1.008);g.clip();for(let i=0;i<24000;i++){let x=ar()*WORLD,y=ar()*HEIGHT,v=ar(),a=(x-850)/790,b=(y-655)/570;if(a*a+b*b<.82)continue;oval(g,x,y,.4+v*1.3,.35+v*.65,v>.5?'#f8e6bd77':'#a97b4355')}
 g.restore();g.save();shore(g,.921);g.clip();let base=g.createLinearGradient(380,140,1300,1050);base.addColorStop(0,'#778b4d');base.addColorStop(.48,'#536d40');base.addColorStop(1,'#354f3e');g.fillStyle=base;g.fillRect(0,0,WORLD,HEIGHT);
 for(let i=0;i<125;i++){let x=ar()*WORLD,y=ar()*HEIGHT,rx=35+ar()*130,ry=30+ar()*80;patch(g,x,y,rx,ry,['#b6b56133','#334d3044','#8e9f483b','#856c3b35','#294a3955'][i%5])}
 // Meandering worn path with a little clearing around the player.
 g.lineCap='round';g.lineJoin='round';let path=()=>{g.beginPath();g.moveTo(290,940);g.bezierCurveTo(450,850,590,830,660,730);g.bezierCurveTo(715,620,890,655,956,573);g.bezierCurveTo(1025,472,1185,360,1380,410)};
 path();g.strokeStyle='#b7a56c26';g.lineWidth=44;g.stroke();path();g.strokeStyle='#bea67535';g.lineWidth=23;g.stroke();patch(g,850,620,100,65,'#afa16640');
 for(let i=0;i<20000;i++){let x=ar()*WORLD,y=ar()*HEIGHT,v=ar();if(v<.7){oval(g,x,y,.4+v*1.6,.4+v*.6,v>.4?'#d8d49817':'#162f2720')}else{stroke(g,x,y,x-1-ar()*4,y-2-ar()*6,['#9eac6549','#bfc68b38','#2f523747','#3b613b55'][i%4],.5+ar()*.8)}}
 for(let i=0;i<650;i++){let x=ar()*WORLD,y=ar()*HEIGHT,v=ar();if(Math.hypot(x-850,y-620)<45)continue;let c=v>.6?'#b8bf76a0':'#3b693c9a';for(let j=0;j<4;j++)stroke(g,x,y,x+(j-1.5)*2.8,y-3-ar()*6,c,.9);if(v>.92){oval(g,x-4,y-5,1.5,1.5,'#e4cb81');oval(g,x+3,y-7,1.5,1.5,'#ebd9b4')}}
 // Ground-level ferns and wildflowers, all painted onto the cached terrain.
 for(let i=0;i<180;i++){let x=ar()*WORLD,y=ar()*HEIGHT,v=ar();if(Math.hypot(x-850,y-620)<70)continue;let col=v>.5?'#77975a':'#466e48';for(let j=0;j<5;j++){let a=-2.6+j*.67,dx=Math.cos(a),dy=Math.sin(a),l=7+ar()*8;stroke(g,x,y,x+dx*l,y+dy*l,col,1);for(let z=3;z<l;z+=3){let bx=x+dx*z,by=y+dy*z;stroke(g,bx,by,bx-dy*3,by+dx*3,col,1.3);stroke(g,bx,by,bx+dy*3,by-dx*3,col,1.3)}}if(v>.88){for(let j=0;j<4;j++){let dx=(ar()-.5)*17,dy=(ar()-.5)*10;stroke(g,x+dx,y+dy,x+dx,y+dy-5,'#b1aa68',1);oval(g,x+dx,y+dy-5,2.4,1.8,j%2?'#e1ac8d':'#e6d3a0')}}}
 g.restore();
}
waves=surface(360,280);let wg=waves.getContext('2d');for(let i=0;i<50;i++){let x=ar()*312,y=ar()*275;
if(i%3===0){wg.fillStyle=i%2?'#b3f4db28':'#052d4529';wg.beginPath();wg.moveTo(x,y);wg.quadraticCurveTo(x+10,y-5,x+31,y);wg.lineTo(x+15,y-1);wg.lineTo(x+8,y+1);wg.fill();}wg.strokeStyle='rgba(184,232,212,'+(.055+ar()*.08)+')';wg.beginPath();wg.moveTo(x,y);wg.quadraticCurveTo(x+13,y-3,x+19+ar()*18,y);wg.stroke()}
const sprites=new Map();
function polygon(g,pts,fill,edge){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=.85;g.stroke()}}
function treeSprite(v){let c=surface(180,205),g=c.getContext('2d'),r=artRand(100+v*97|0),x=90,y=178;let tall=v%3===0,tones=[['#263d2b','#426b38','#648a40','#9ba951'],['#253e32','#3c6549','#669357','#a2b876'],['#34472e','#657640','#91a34c','#c9bc65']][v%3];
 let shadow=g.createRadialGradient(x+22,y+3,1,x+22,y+3,57);shadow.addColorStop(0,'#172a2377');shadow.addColorStop(1,'#172a2300');g.save();g.translate(x+22,y+3);g.scale(1,.34);g.translate(-x-22,-y-3);oval(g,x+22,y+3,57,57,shadow);g.restore();
 // Forked trunk, roots and bark facets.
 polygon(g,[[76,182],[83,166],[84,95],[94,87],[98,164],[105,179],[96,176],[92,184],[87,176]],'#504435');polygon(g,[[76,182],[84,164],[84,96],[89,91],[90,173],[86,178]],'#8c7351');stroke(g,89,137,69,105,'#6d5438',8);stroke(g,94,134,115,98,'#5d4b35',8);stroke(g,86,163,86,130,'#b09563',1.2);stroke(g,94,155,94,116,'#3b3428',1.4);
 const clumps=tall?[[91,47,38,44],[61,86,41,38],[117,85,42,38],[84,111,43,38],[98,66,45,43]]:[[57,91,41,35],[114,86,44,40],[85,111,48,36],[89,55,47,43],[46,66,26,26],[127,53,28,30]];
 for(let [cx,cy,rx,ry] of clumps){let gr=g.createRadialGradient(cx-rx*.26,cy-ry*.44,2,cx,cy,Math.max(rx,ry));gr.addColorStop(0,tones[3]);gr.addColorStop(.42,tones[2]);gr.addColorStop(.76,tones[1]);gr.addColorStop(1,tones[0]);g.beginPath();for(let i=0;i<=38;i++){let a=i/38*Math.PI*2,rr=.9+r()*.21;let xx=cx+Math.cos(a)*rx*rr,yy=cy+Math.sin(a)*ry*rr;i?g.lineTo(xx,yy):g.moveTo(xx,yy)}g.closePath();g.fillStyle=gr;g.fill();for(let i=0;i<40;i++){let a=r()*6.28,rr=Math.sqrt(r())*.88,xx=cx+Math.cos(a)*rx*rr,yy=cy+Math.sin(a)*ry*rr;let lit=yy<cy+5;oval(g,xx,yy,1+r()*4,1+r()*2,lit?(r()>.5?'#d4d89b37':'#a9c66c3b'):'#26442e45')}}
 // Scattered small leaf silhouettes and warm sunlit strokes.
 for(let i=0;i<35;i++){let [cx,cy,rx,ry]=clumps[i%clumps.length],a=r()*6.28,rr=.78+r()*.18,xx=cx+Math.cos(a)*rx*rr,yy=cy+Math.sin(a)*ry*rr;oval(g,xx,yy,3+r()*3,2+r()*2,yy<cy?tones[2]:tones[0])}
 return c;
}
function smallSprite(type,v){let c=surface(84,84),g=c.getContext('2d'),r=artRand(v*157+37|0),x=42,y=58;oval(g,x+6,y+5,23,8,'#1c30265e');if(type==='berry'){for(let i=0;i<12;i++){let a=i*2.39,rr=6+r()*14,xx=x+Math.cos(a)*rr,yy=y-8+Math.sin(a)*rr*.68;let gr=g.createRadialGradient(xx-3,yy-5,1,xx,yy,12);gr.addColorStop(0,'#a4b36d');gr.addColorStop(.5,'#6a8e4d');gr.addColorStop(1,'#284b39');oval(g,xx,yy,9+r()*4,7+r()*3,gr);stroke(g,xx-3,yy+2,xx+4,yy-3,'#c7c98744',.8)}for(let i=0;i<9;i++){let a=i*2.39,xx=x+Math.cos(a)*(9+r()*9),yy=y-9+Math.sin(a)*10;let gr=g.createRadialGradient(xx-1,yy-2,.1,xx,yy,4);gr.addColorStop(0,'#f8ab9d');gr.addColorStop(.5,'#c85b77');gr.addColorStop(1,'#713451');oval(g,xx,yy,3.8,3.8,gr);oval(g,xx-1,yy-1,1,1,'#ffe7c0')}}else if(type==='stick'){stroke(g,x-16,y+7,x+14,y-10,'#322b23',9);stroke(g,x-16,y+5,x+14,y-12,'#94673e',6);stroke(g,x-15,y+3,x+14,y-13,'#cda477',2);stroke(g,x-2,y-2,x-10,y-13,'#806243',5);stroke(g,x-2,y-3,x-10,y-14,'#c5a16c',1.5);oval(g,x-16,y+5,3.1,3.1,'#dbbb82')}else if(type==='rock'){polygon(g,[[20,58],[25,41],[39,32],[56,36],[65,51],[60,61],[39,65]],'#46584f');polygon(g,[[20,58],[25,41],[39,32],[44,46],[37,58]],'#9aa899');polygon(g,[[39,32],[56,36],[65,51],[44,46]],'#c5c6ab');polygon(g,[[44,46],[65,51],[60,61],[39,65],[37,58]],'#6c8273');stroke(g,27,42,39,34,'#e0ddbd',1.2);stroke(g,43,46,54,48,'#82917d',.8)}else{polygon(g,[[27,60],[31,43],[52,43],[56,59],[48,64],[43,61],[35,64]],'#73533a');oval(g,42,43,12,7,'#c2a16a');oval(g,42,43,9,5,'#967347');oval(g,42,43,5,3,'#c4a471');stroke(g,35,48,32,58,'#b48853',1.7)}return c}
function getSprite(r){let v=Math.min(11,Math.floor(r.v*12)||0),key=r.type+v;if(!sprites.has(key))sprites.set(key,r.type==='tree'?treeSprite(v):smallSprite(r.type,v));return sprites.get(key)}
function drawResource(r){if(r.used)return;if(['fallen','bundle','boulder','rubble'].includes(r.type))return partsArt(r);if(r.type==="log")return timber(r);const palm=palms&&r.type==='tree'&&(((r.x-850)/790)**2+((r.y-655)/570)**2>.51||r.v<.21);
let s=palm?null:getSprite(r);if(r.type==='tree'){let k=.72+r.v*.28;ctx.save();if(job?.r===r){let f=Math.max(0,(job.age-1.56)/.96);ctx.translate(r.x,r.y);ctx.rotate(job.side*(f*f*1.54+Math.sin(job.age*35)*.025));ctx.translate(-r.x,-r.y);if(f>.8)ctx.globalAlpha=(1-f)*5}else if(r.y>p.y&&r.y-p.y<95&&Math.abs(r.x-p.x)<37)ctx.globalAlpha=.5;if(palm){
 const n=Math.min(11,Math.floor(r.v*12)||0);
 ctx.drawImage(palms,n%4*180,Math.floor(n/4)*205,180,205,r.x-90*k,r.y-178*k,180*k,205*k);
}else ctx.drawImage(s,r.x-90*k,r.y-178*k,180*k,205*k);ctx.restore()}else{let k=.82+r.v*.16;ctx.drawImage(s,r.x-42*k,r.y-58*k,84*k,84*k)}}
// Hero strips share one pivot. Grip offsets are exported by hero.blood.
let heroAtlas,heroGrips,heroX=850,heroY=1155,heading=0,look=1,stridePhase=0,lastStep=0;
let gesture=null,handX=0,handY=0;
function act(row,ms,dir){
 gesture={row,ms,dir:Math.sign(dir)||look,at:performance.now()};
}
function stamp(row,col){
 ctx.drawImage(heroAtlas,col*90,row*100,90,100,-36,-62,72,80);
}
function player(now){
 if(!heroAtlas){handX=p.x;handY=p.y-8;return simplePlayer(now)}
 const dx=p.x-heroX,dy=p.y-heroY,d=Math.hypot(dx,dy);
 heroX=p.x;heroY=p.y;
 if(d>.02&&d<55){
  stridePhase=(stridePhase+d/46)%1;
  lastStep=now;
  heading=Math.abs(dy)>Math.abs(dx)*1.25?(dy<0?2:1):0;
  if(Math.abs(dx)>.01)look=Math.sign(dx);
 }
 const moving=now-lastStep<65&&lastStep>0;
 let row=heading+(moving?3:0),phase=moving?stridePhase:now/2450,dir=look;
 if(gesture&&now-gesture.at>=gesture.ms)gesture=null;
 if(job){
  dir=job.side||1;
  row=job.i===1?13:6;
  phase=job.age/[.52,.23,.6,.55,.43,.43][job.i];
  if(job.i===0&&job.age>1.56){row=0;phase=now/2100}
  else if(row===6)phase=(phase%1)*.84;
 }else if(fish){
  dir=Math.sign(fish.bob?.x-p.x)||look;
  row=9;phase=now/(fish.stage==='fight'?390:1500);
 }else if(swing){
  row=6;phase=Math.min(.99,Math.max(0,(now-swing.at)/385));dir=Math.sign(Math.cos(swing.a))||look;
 }else if(aim&&kit.wave?.foes.length){
  row=11;phase=now/900;
  const z=closestEnemy();
  dir=aim.a!==null?Math.sign(Math.cos(aim.a))||look:Math.sign((z?.x??p.x)-p.x)||look;
 }else if(gesture){
  row=gesture.row;phase=Math.max(0,(now-gesture.at)/gesture.ms);dir=gesture.dir;
 }else if(redHit){row=12;phase=now/300}
 const col=Math.floor((phase%1)*12),idx=(row*12+col)*2;
 handX=p.x+dir*heroGrips[idx];handY=p.y+heroGrips[idx+1];
 ctx.save();ctx.translate(p.x,p.y);
 ellipse(6,9,17,5,'#13242566');ellipse(1,10,10,3,'#211b2180');
 ctx.scale(dir,1);
 stamp(row,col);
 if(row===8&&col<7)ellipse(heroGrips[idx],heroGrips[idx+1]-3,2.6,2.6,'#ef5945');
 ctx.restore();
}
let gait=0,prevX=p.x,prevY=p.y,face=1;function simplePlayer(now){let moving=Math.abs(p.x-prevX)+Math.abs(p.y-prevY)>0;if(moving){gait+=Math.min(.8,Math.hypot(p.x-prevX,p.y-prevY)*.138);face=p.x!==prevX?(p.x>prevX?1:-1):face}prevX=p.x;prevY=p.y;let x=p.x,y=p.y,bob=moving?Math.sin(gait*2)*1.5:Math.sin(now*.003)*.6,step=moving?Math.sin(gait)*5:0;ctx.save();ctx.translate(x,y);ellipse(6,7,17,7,'#14231f75');ctx.translate(0,bob);ctx.scale(face,1);line(-5,0,-6+step,11,'#3d3b2e',6);line(5,0,6-step,11,'#574936',6);line(-6+step,11,-3+step,12,'#282e2a',5);line(6-step,11,9-step,12,'#292e28',5);polygon(ctx,[[-10,-18],[8,-18],[12,-5],[6,4],[-8,4],[-12,-5]],'#b29658','#4a4530');polygon(ctx,[[-10,-18],[-3,-18],[-2,3],[-8,4],[-12,-5]],'#d5bb78');line(-8,-10,8,-5,'#554d37',3);ellipse(-9,-5,5,7,'#68533b');ellipse(-10,-5,3,5,'#a68a58');line(8,-13,13,-4-step*.32,'#d7ad78',5);line(-8,-12,-12,-4+step*.32,'#c9a174',5);ellipse(1,-23,8.5,10,'#b97d50');ellipse(3,-23,6,8,'#e1ac79');ellipse(6,-23,1.1,1.2,'#48382e');ellipse(8,-20,2,1.4,'#e9b483');ellipse(0,-29,13,5,'#574630');ellipse(-1,-30,13,3.5,'#c6a262');polygon(ctx,[[-8,-31],[-6,-38],[5,-38],[8,-31]],'#b49558');line(-6,-34,5,-34,'#5c4d34',2);ctx.restore()}
function fireDraw(now){if(!fire)return;let x=fire.x,y=fire.y;ellipse(x,y+3,24,10,'#302b2255');for(let i=0;i<10;i++){let a=i*Math.PI/5;ellipse(x+Math.cos(a)*17,y+Math.sin(a)*9,5.5,4.2,'#7c8473');ellipse(x+Math.cos(a)*17-1,y+Math.sin(a)*9-1,3.8,2.4,'#c4c0a2')}line(x-13,y+4,x+13,y-4,'#4e3929',7);line(x-10,y-4,x+10,y+5,'#72503a',7);line(x-10,y-5,x+10,y+3,'#ad7747',2);if(fire.life<=0)return;function flame(w,h,c,shift){ctx.beginPath();ctx.moveTo(x-w,y);ctx.quadraticCurveTo(x-w*1.4,y-h*.45,x+shift,y-h);ctx.quadraticCurveTo(x+w*.6,y-h*.55,x+w,y-4);ctx.quadraticCurveTo(x,y+5,x-w,y);ctx.fillStyle=c;ctx.fill()}flame(12,30+Math.sin(now*.013)*5,'#e66c32',Math.sin(now*.006)*8);flame(8,21+Math.sin(now*.018)*4,'#ffb84d',-3);flame(4,13+Math.sin(now*.025)*3,'#fff5b4',2);for(let i=0;i<9;i++){let f=(now*.0008+i*.19)%1;ellipse(x+Math.sin(i*17+f*6)*f*20,y-14-f*54,1.6*(1-f)+.3,1.6*(1-f)+.3,`rgba(255,190,92,${1-f})`)}}

// Wrap both margins once so distant waves scroll continuously across tile seams.
let lagoon,waterBase,waterLight,underGlass;
const rowsFish={'Плотва':0,'Окунь':1,'Лещ':2,'Щука':3,'Синий тунец':4,'Трофейный тунец':5};
function seaPattern(layer){
 const w=424,h=336,tile=surface(w,h),g=tile.getContext('2d');
 if(!layer){
  // Paint the repeating swell once, never inside the frame loop.
  for(let j=0;j<14;j++){
   const y=j*24;
   for(let copy of [-h,0,h]){
    g.beginPath();
    for(let i=0;i<=106;i++){
     const a=i/106*2*Math.PI;
     const v=y+copy+12*Math.sin(a+j*.55)+6*Math.sin(a*3-j*.9)+1.4*Math.cos(a*11);
     if(!i)g.moveTo(0,v);else g.lineTo(i*4,v)
    }
    for(let i=106;i>=0;i--){
     const a=i/106*2*Math.PI;
     g.lineTo(i*4,y+copy+17+11*Math.sin(a+j*.55)+7*Math.cos(a*2-j*.9))
    }
    g.closePath();g.fillStyle=['#062e5340','#3ecabc25','#09789e38','#49d6b31e'][j%4];g.fill()
   }
  }
  for(const [x,y,r] of [[105,112,102],[312,232,99]]){
   const tint=g.createRadialGradient(x,y,0,x,y,r);
   tint.addColorStop(0,'#2fe4b644');tint.addColorStop(1,'#29c5a000');
   g.fillStyle=tint;g.fillRect(0,0,w,h)
  }
 }
 for(let x of [-w,0])for(let y of [-h,0])g.drawImage(lagoon,512*layer,0,512,384,x,y,512,384);
 return ctx.createPattern(tile,'repeat')
}
function currents(now,x,y,w,h,low){
 const u=now*.001;
 ctx.save();ctx.translate(x,y);
 const offsetX=8*Math.sin(u*.91)+u*5,offsetY=4*Math.cos(u*.84);
 ctx.translate(offsetX-x,offsetY-y);
 ctx.fillStyle=waterBase;ctx.globalAlpha=.81;
 ctx.fillRect(x-offsetX,y-offsetY,w,h);
 if(!low&&cap!==30){
  const dx=16*Math.sin(u*.74)+u*11,dy=u*4;
  ctx.translate(-dx,-dy);ctx.scale(1.34,.83);
  ctx.globalAlpha=.38+.14*Math.sin(u*1.6);ctx.fillStyle=waterLight;
  ctx.fillRect((x-offsetX+dx)/1.34,(y-offsetY+dy)/.83,w/1.34,h/.83)
 }
 ctx.restore()
}
function seaFish(type,phase,x,y,w){
 const frame=Math.floor(phase*8)%8;
 ctx.drawImage(lagoon,192*frame,384+144*type,192,144,x-w*.071,y-w*.426,w*1.136,w*.852)
}
function shoalArt(now){
 const u=now*.001;
 for(const s of shoals){
  if(Math.abs(s.x-p.x)>W*.7+100||Math.abs(s.y-p.y)>H*.78+100)continue;
  const deep=s.kind===3;
  ctx.save();ctx.translate(s.x,s.y);
  for(let i=0;i<3;i++){
   const a=u*.7+i*2.094+s.x,r=deep?36:20;
   ctx.save();ctx.translate(Math.cos(a)*r,Math.sin(a)*r*.58);
   ctx.rotate(Math.atan2(.58*Math.cos(a),-Math.sin(a))+Math.PI);
   ctx.globalAlpha=deep?.58:.45;
   const length=deep?54:24;
   seaFish(deep?4:s.kind===1?2:3,u*1.8+i*.23,-length/2,0,length);
   ctx.restore();
   const q=(u*.47+i/3)%1;
   ctx.beginPath();ctx.ellipse(0,0,(deep?65:46)*q+5,(deep?35:23)*q+3,0,0,Math.PI*2);
   ctx.strokeStyle=deep?'#ffe9a1':'#d7ffe9';ctx.globalAlpha=(1-q)*.81;ctx.lineWidth=1.6;ctx.stroke();ctx.globalAlpha=1
  }
  ctx.restore()
 }
}
function boatV5(now){
 const x=boat.x,y=boat.y;
 if(Math.abs(x-p.x)>W*.7+90||Math.abs(y-p.y)>H*.77+100)return;
 const u=now*.001,drive=aboard&&rowing&&!fish,phase=u*9;
 const stroke=drive?Math.sin(phase):0;
 ctx.save();ctx.translate(x,y+Math.sin(u*3.1)*1.6);
 const yaw=boat.angle+Math.sin(u*2.4)*.031+stroke*.019;ctx.rotate(yaw);
 if(drive||fish?.big&&fish.burst&&aboard){
  for(let i=0;i<2;i++){
   const q=(u*1.35+i*.5)%1;
   ctx.globalAlpha=(1-q)*.85;
   ctx.drawImage(lagoon,1408,0,128,256,-33-q*19,3+q*40,66+38*q,74+36*q)
  }
  ctx.globalAlpha=1
 }
 ellipse(3,5,23,43,'#08233677');
 ctx.strokeStyle='#c2ffdf88';ctx.lineWidth=1.45;
 ctx.beginPath();ctx.ellipse(0,2,23+Math.cos(u*3),43,0,.2,2.7);ctx.stroke();
 ctx.drawImage(lagoon,1024,0,256,256,-51,-51,102,102);
 for(let side of [-1,1]){
  ctx.save();ctx.scale(side,1);ctx.translate(18,3);
  const sweep=drive?stroke*.39:.24+Math.sin(u*2)*.034;
  ctx.rotate(sweep);ctx.scale(drive?.94+.06*Math.cos(phase):1,1);
  ctx.drawImage(lagoon,1024,256,160,64,-15,-12,60,24);
  if(drive){
   const q=(u*9/(Math.PI*2)+.18)%1;
   ctx.globalAlpha=.85*(1-q);
   ctx.strokeStyle='#c4fdef';ctx.lineWidth=2;ctx.beginPath();
   ctx.ellipse(36,4+q*9,5+q*11,3+q*7,-sweep,0,Math.PI*2);ctx.stroke();
   for(let j=0;j<4;j++)ellipse(33+j*3+q*6,-Math.sin(q*Math.PI)*(3+j*2),1.6,1,'#f5fff0')
  }
  ctx.restore()
 }
 if(aboard&&heroAtlas){
  ctx.save();ctx.translate(0,5);ctx.rotate(-yaw+.095*Math.sin(yaw)+stroke*.035);ctx.translate(0,5);ctx.scale(.8,.8);
  stamp(10,drive?Math.floor(((phase+Math.PI)%(Math.PI*2))*6/Math.PI):0);ctx.restore()
 }
 ctx.restore();
 if(!aboard&&nearBoat()){
  ctx.strokeStyle='#ffe18ecc';ctx.lineWidth=1.7;ctx.beginPath();ctx.ellipse(x,y+3,32+Math.sin(u*4)*2,22,0,0,2*Math.PI);ctx.stroke()
 }
}
function floatGlass(){
 const tile=surface(224,224),g=tile.getContext('2d');
 const grad=g.createLinearGradient(0,0,74,224);
 grad.addColorStop(0,'#67c7ac');grad.addColorStop(.48,'#247b84');grad.addColorStop(1,'#072c50');
 g.fillStyle=grad;g.fillRect(0,0,224,224);
 g.drawImage(lagoon,0,0,390,304,0,0,224,224);
 return tile
}
function drawShoals(now){if(lagoon)return shoalArt(now);for(let s of shoals){if(s.x<cam.x-100||s.x>cam.x+W+100||s.y<cam.y-100||s.y>cam.y+H+100)continue;for(let i=0;i<4;i++){let f=(now*.00045+i*.25)%1,rad=8+f*35;ctx.strokeStyle=`rgba(202,236,206,${.48*(1-f)})`;ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(s.x,s.y,rad,rad*.53,0,0,Math.PI*2);ctx.stroke()}for(let i=0;i<3;i++){let a=now*.0005+i*2.39,x=s.x+Math.cos(a)*20,y=s.y+Math.sin(a)*10;ctx.save();ctx.translate(x,y);ctx.rotate(a+Math.PI/2);if(s.kind===3)ctx.scale(3,3);ellipse(0,0,5.3,1.9,'#123b474f');polygon(ctx,[[-4,0],[-8,-2.3],[-8,2.3]],'#123b474f');ctx.restore()}}}
function boatArt(now){if(lagoon&&heroAtlas)return boatV5(now);let x=boat.x,y=boat.y,roll=rowing?Math.sin(now*.009)*.025:Math.sin(now*.002)*.018;ctx.save();ctx.translate(x,y+Math.sin(now*.004)*1.3);ctx.rotate(boat.angle+roll);if(rowing){for(let i=0;i<4;i++){let f=(now*.0015+i*.25)%1;ctx.strokeStyle=`rgba(206,226,194,${.34*(1-f)})`;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,18+f*23,10+f*18,3+f*5,0,.08,Math.PI-.08);ctx.stroke()}}ellipse(5,5,21,36,'#102e395f');
 // The small clinker-built rowing boat, dark hull, plank interior and benches.
 ctx.beginPath();ctx.moveTo(0,-39);ctx.bezierCurveTo(-23,-24,-20,22,-9,32);ctx.quadraticCurveTo(0,36,9,32);ctx.bezierCurveTo(20,22,23,-24,0,-39);ctx.closePath();let hull=ctx.createLinearGradient(-18,0,18,0);hull.addColorStop(0,'#5e3d2c');hull.addColorStop(.4,'#a37846');hull.addColorStop(1,'#674833');ctx.fillStyle=hull;ctx.fill();ctx.strokeStyle='#352e26';ctx.lineWidth=2;ctx.stroke();
 ctx.beginPath();ctx.moveTo(0,-32);ctx.bezierCurveTo(-15,-21,-14,19,-6,26);ctx.quadraticCurveTo(0,30,6,26);ctx.bezierCurveTo(14,19,15,-21,0,-32);ctx.closePath();ctx.fillStyle='#775a3d';ctx.fill();ctx.strokeStyle='#c89c61';ctx.lineWidth=2.2;ctx.stroke();for(let i=-9;i<=9;i+=4)line(i,-19+Math.abs(i)*.45,i,22-Math.abs(i)*.7,'#ad855646',1.2);line(-13,-12,13,-12,'#d0a76e',5);line(-13,10,13,10,'#c9a16b',5);line(-8,23,8,23,'#b68e59',3);line(-2,-30,-7,-24,'#edc28a',1.4);line(3,-30,8,-24,'#edc28a',1.4);
 if(aboard&&heroAtlas){
  ctx.save();ctx.translate(0,5);ctx.scale(.72,.72);
  stamp(10,rowing?Math.floor((now*.009/(2*Math.PI)%1)*12):0);
  ctx.restore()
 }else if(aboard){ellipse(0,4,8,11,'#746448');ellipse(0,0,9,11,'#c2a56d');ellipse(-1,-9,7,8,'#d6a373');ellipse(0,-14,11,4,'#59533d');ellipse(0,-15,11,3,'#c8af70');line(-6,0,-13,4,'#d2ac79',4);line(6,0,13,4,'#d2ac79',4)}
 for(let side of [-1,1]){let swing=aboard&&rowing?Math.sin(now*.009)*11:0,inner=side*12,outer=side*45,oy=5+swing;line(inner,5,outer,oy,'#513a2b',4.5);line(inner,4,outer,oy-1,'#c69c61',2.4);ctx.save();ctx.translate(outer,oy);ctx.rotate(Math.atan2(oy-5,outer-inner));polygon(ctx,[[0,-3],[10,-5],[13,-3],[13,3],[10,5],[0,3]],'#b78b53','#6f5034');ctx.restore();if(aboard&&rowing){let f=(now*.002)%1;ctx.strokeStyle=`rgba(211,240,217,${.42*(1-f)})`;ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(outer,oy,5+f*13,2+f*5,0,0,Math.PI*2);ctx.stroke()}}
 ctx.restore();if(!aboard&&nearBoat()){ctx.strokeStyle='#f6dc91b0';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(x,y+3,28,18,0,0,Math.PI*2);ctx.stroke()}}
function fishArt7(now){
 let f=fish,u=now/1000,b=f.bob;
 if(f.stage==='cast'){
  let c=!f.valid?'#fa7253':f.spot?'#ffde81':'#bdf9ec';
  ctx.save();ctx.setLineDash([6,5]);line(p.x,p.y-10,b.x,b.y,c,2);ctx.restore();
  ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(b.x,b.y,13+Math.sin(u*6)*2,0,Math.PI*2);ctx.stroke();ellipse(b.x,b.y,3,3,c);return
 }
 let net=f.stage==='net',c=control(),r=net?28:40+(1-f.progress/1000)*Math.min(83,H*.18,W*.23);
 f.sway=(f.sway||0)*.89+f.dir*.11;
 let a=f.angle+f.sway*.85+Math.sin(u*3)*.10;
 b.x=p.x+Math.cos(a)*r;b.y=p.y+Math.sin(a)*r*.77;
 let x=b.x,y=b.y,leap=f.jump?Math.sin(Math.PI*(f.jump-Math.min(.99,acc*10))/9):0;
 if(island(x,y)){x=b.x=p.x+Math.cos(f.angle)*r;y=b.y=p.y+Math.sin(f.angle)*r}let tx=p.x+Math.cos(a)*21+c.x*27,ty=p.y-41+f.tension*.026;
 const castSide=x>=p.x?1:-1;
 if(aboard)tx=p.x+castSide*Math.max(15,Math.abs(tx-p.x));
 ctx.save();ctx.beginPath();ctx.moveTo(aboard?p.x+castSide*10:handX,aboard?p.y+5:handY);ctx.quadraticCurveTo(p.x+(aboard?castSide*25+c.x*10:c.x*22),p.y-56,tx,ty);ctx.strokeStyle='#3d2927';ctx.lineWidth=4.2;ctx.stroke();ctx.strokeStyle='#ffca76';ctx.lineWidth=2.1;ctx.stroke();
 line(tx,ty,x,y-leap*32,f.tension>785?'#ff7157':'#effaf5',1.25);
 if(!lagoon&&f.big&&f.burst&&aboard){
 for(let side of [-1,1])for(let i=0;i<11;i++){let k=(i/11+u*.85)%1,d=boat.angle;ellipse(p.x-Math.sin(d)*95*k+side*Math.cos(d)*(13+k*18),p.y+Math.cos(d)*95*k+side*Math.sin(d)*(13+k*18),3,1.8,'rgba(215,255,255,'+(.65-k*.6)+')')}
 }
 ctx.translate(x,y);
 if(net){ctx.strokeStyle='#ffe2a1';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,25,19,0,0,7);ctx.stroke();ctx.save();ctx.clip();for(let i=-32;i<=32;i+=7){line(i-11,-19,i+11,19,'#fff8',1);line(i+11,-19,i-11,19,'#fff8',1)}ctx.restore();line(0,0,p.x-x,p.y-y,'#c99b66',4)}
 ellipse(0,3,f.big?32:15,f.big?11:6,'#001c3477');
 ctx.save();ctx.translate(0,-leap*32);ctx.rotate(a+Math.sin(u*9)*.13);let scale=net?.4:f.big?.73:.38;ctx.scale(scale,scale);ctx.translate(-50,0);ctx.globalAlpha=net||leap?.98:f.dive&&f.burst?.37:.86;specimen(f,u);ctx.restore();
 if(leap||f.burst){ctx.strokeStyle='#defdebaf';ctx.lineWidth=1.8;ctx.beginPath();ctx.ellipse(0,2,12+leap*18,4+leap*7,0,0,Math.PI*2);ctx.stroke()}
 if(f.burst||net||leap)for(let i=0;i<14;i++){let k=(i/14+u*1.6)%1;ellipse(Math.sin(i*9)*k*34,Math.cos(i*13)*12-k*14,2-k,1.5,'#dcffffbb')}
 ctx.restore()
}
function fishingArt(now){if(!fish)return;if(['cast','fight','net'].includes(fish.stage))return fishArt7(now);let b=fish.bob,phase=fish.stage,shift=phase==='fight'?Math.sin(now*.009)*12:phase==='bite'?Math.sin(now*.04)*2:Math.sin(now*.002)*.8,bx=b.x+shift,by=b.y+Math.sin(now*.006)*(phase==='bite'?4:1);if(phase==='wait'&&fish.castAge<5){let v=Math.min(1,(fish.castAge+acc*10)/5);bx=p.x+(bx-p.x)*v;by=p.y+(by-p.y)*v-135*v*(1-v)}let dx=bx-p.x,dy=by-p.y,l=Math.max(1,Math.hypot(dx,dy)),tip={x:p.x+dx/l*24,y:p.y+dy/l*24-8};if(aboard)tip.x+=dx<0?-11:11;
 line(aboard?p.x+(dx<0?-10:10):handX,aboard?p.y+5:handY,tip.x,tip.y,'#f8cb82',2.2);ctx.strokeStyle='#c7d7bb96';ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(tip.x,tip.y);ctx.quadraticCurveTo((tip.x+bx)/2,(tip.y+by)/2-12,bx,by);ctx.stroke();for(let i=0;i<3;i++){let f=(now*.0015+i*.33)%1,rad=(phase==='wait'?4:7)+f*(phase==='fight'?20:10);ctx.strokeStyle=`rgba(214,239,213,${(1-f)*.5})`;ctx.beginPath();ctx.ellipse(bx,by,rad,rad*.52,0,0,Math.PI*2);ctx.stroke()}if(lagoon)ctx.drawImage(lagoon,1280,0,128,256,bx-7,by-17,14,30);else{ellipse(bx,by+2,3.8,2.5,'#152f37');ellipse(bx,by-1,3.2,5.4,'#e5e9d4');ellipse(bx,by-3,3.1,2.5,'#cb6c54')}if(phase==='wait'&&fish.castAge>=5&&fish.castAge<10){
 const q=(fish.castAge-5+acc*10)/5;
 ctx.save();ctx.globalAlpha=Math.max(0,1-q);
 for(let i=0;i<8;i++)ellipse(bx+Math.cos(i*.785)*q*22,by+Math.sin(i*.785)*7*q-Math.sin(q*Math.PI)*12,1.8,2.4,'#e1fff5');
 ctx.restore()
}if(phase==='bite'){ctx.font='bold 17px system-ui';ctx.textAlign='center';ctx.fillStyle='#ffe18c';ctx.fillText('!',bx,by-20)}}
function tunaGuide(){
 let d=Infinity,a;
 for(let b of banks){let x=b.x-p.x,y=b.y-p.y,l=Math.hypot(x,y);if(l<d){d=l;a=Math.atan2(y,x)}}
 let x=W/2,y=H*.47-Math.min(95,H*.21);
 ctx.save();ctx.translate(x,y);ctx.fillStyle='#072337e6';ctx.beginPath();ctx.roundRect(-77,-14,154,28,14);ctx.fill();ctx.fillStyle='#acf4ff';ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText(d<205?'Тунец · Забрось удочку':'Тунец · '+Math.ceil(d/4)+' м',d<205?0:8,4);
 if(d>=205){ctx.translate(-55,0);ctx.rotate(a);polygon(ctx,[[8,0],[-6,6],[-3,0],[-6,-6]],'#ffda83')}ctx.restore()
}

function specimen(q,t){
 if(lagoon&&q.name in rowsFish)return seaFish(rowsFish[q.name],t*(q.burst?4:2.55),0,0,100);
 let g=ctx,h=q.h,c=q.fin,b=q.back;
 g.save();g.translate(78,0);g.rotate(Math.sin(t*20)*.33);
 polygon(g,[[0,-3],[22,-h*1.35],[13,0],[22,h*1.35],[0,3]],q.big?b:c,b);g.restore();
 polygon(g,[[25,-h*.7],[38,-h*1.55],[48,-h*.84]],b);
 polygon(g,[[49,h*.7],[66,h*1.35],[61,h*.4]],c);
 let grad=g.createLinearGradient(0,-h,0,h);
 for(let [n,color] of [[0,b],[.33,q.big?'#2466a1':'#799482'],[.61,'#bfdbd5'],[.89,'#fff6d8'],[1,'#84999b']])grad.addColorStop(n,color);
 g.beginPath();g.moveTo(0,0);g.bezierCurveTo(22,-h*1.6,42,-h,79,-3);g.lineTo(79,3);g.bezierCurveTo(48,h*.65,29,h*1.78,0,0);g.fillStyle=grad;g.fill();g.strokeStyle=b;g.lineWidth=.9;g.stroke();
 for(let i=0;i<6;i++){
 let x=25+i*7;
 if(q.name==='Окунь')polygon(g,[[x,-h*.73],[x+4,-h*.73],[x+3,4]],'#2038349c');
 if(q.big)for(let d of [-1,1])polygon(g,[[55+i*4,d*(9-i)],[60+i*4,d*(12-i)],[60+i*4,d*(7-i)]],c);
 else for(let j=0;j<3;j++)ellipse(x+j%2*3,j*3-3,1,.6,'#fff7cd99')
 }
 g.beginPath();g.arc(10,0,10,-.82,.85);g.stroke();polygon(g,[[21,1],[43,8],[30,1]],c,b);
 ellipse(11,-3,3.3,3.3,'#ffdb85');ellipse(11,-3,2.4,2.4,'#10252e');ellipse(10,-4,.8,.8,'white');line(0,0,8,2,b,1)
}
function landingArt(){
 let q=landing,t=q.age,g=ctx,X=W/2,Y=H*.47,u=Math.min(1,t/.85),v=Math.min(1,Math.max(0,(t-.85)/.64)),a=Math.min(1,Math.max(0,(t-1.6)/.45)),dx=q.bob.x-p.x,dy=q.bob.y-p.y,d=dx>0?1:-1;
 let x=X+dx*(1-u)+d*30*u+Math.sin(t*21)*5*(1-v),y=Y+dy*(1-u)-v*62-26*Math.sin(v*Math.PI);
 g.save();g.globalAlpha=1-a;
 g.beginPath();g.moveTo(X,Y-10);g.quadraticCurveTo(X+16*d,Y-104,X+44*d,Y-80+10*Math.sin(13*t));g.strokeStyle='#c89149';g.lineWidth=3;g.stroke();
 line(X+44*d,Y-80+10*Math.sin(13*t),x,y,'#ffffffca',1);
 for(let i=0;i<20;i++){let f=(i*.27+t*2)%1;ellipse(x+Math.sin(i*9)*f*27,(u<1?y:Y)-Math.sin(f*Math.PI)*(5+i)*(.5+v),2-f,1.3,'#cffcffaa')}
 g.save();g.translate(x,y);g.scale(d,1);g.rotate((d>0?Math.atan2(dy,dx):Math.atan2(dy,-dx))*(1-v)+v*(Math.PI/2+.24*Math.sin(t*10)));g.scale(q.big?.85:.42,q.big?.85:.42);g.globalAlpha=(.46+v*.54)*(1-a);specimen(q,t);g.restore();g.restore();
 if(!a)return;
 g.save();g.translate(X,Y);g.scale(Math.min(1,W/320,H/390),Math.min(1,W/320,H/390));g.globalAlpha=a;g.fillStyle='#082433f5';g.strokeStyle='#d5bc83';g.lineWidth=1.5;g.beginPath();g.roundRect(-143,-92,286,184,22);g.fill();g.stroke();
 g.textAlign='center';g.fillStyle='#ffe0a2';g.font='bold 19px system-ui';g.fillText((q.record?'★ ':'')+q.name,0,-59);g.save();let z=q.big?2.36:1.75;g.translate(-50*z,-6);g.scale(z,z);specimen(q,t*.42);g.restore();g.fillStyle='#d9f6ef';g.font='bold 16px system-ui';g.fillText(q.cm+' см   ·   '+q.kg.toFixed(q.big?1:2).replace('.',',')+' кг',0,69);g.restore()
}

function closeFloat(now){
 if(!fish)return;
 let f=fish,u=now/1000,bite=f.stage==='bite',fight=f.stage==='fight',nibble=f.stage==='wait'&&((f.timer>5&&f.timer<21)||f.timer===28);
 let top=H<500?H*.37:Math.max(164,H*.24),bottom=H<500?H*.70:H*.55;
 let x=H<500?W*.32:W*.5,y=H<500?H*.55:(top+bottom)/2;
 let radius=Math.min(116,W*.30,H*.145);
 ctx.save();ctx.translate(x,y);ctx.shadowBlur=0;
 ellipse(0,0,radius+4,radius+4,'#122c2a');ctx.shadowBlur=0;ellipse(0,0,radius+2,radius+2,'#d7c08b');ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.clip();ctx.scale(radius/100,radius/100);
 if(underGlass){
  ctx.drawImage(underGlass,-100,-100,200,200);
  ctx.globalAlpha=.42;ctx.drawImage(lagoon,512+41+Math.sin(u)*34,55+Math.sin(u*.73)*16,256,230,-100,-100,200,200);ctx.globalAlpha=1
 }else{
 let sea=ctx.createLinearGradient(-40,-99,35,100);sea.addColorStop(0,'#609d91');sea.addColorStop(.55,'#246577');sea.addColorStop(1,'#0c354b');ctx.fillStyle=sea;ctx.fillRect(-101,-101,202,202);
 for(let i=0;i<32;i++){let a=((i*41+u*7)%240)-120,b=i*6.7-100;line(a,b,a+14+8*Math.sin(i),b+Math.sin(u*2+i)*1.8,'#beebd52b',1.3)}
 }
 let swim=fight?Math.sin(u*4)*46:Math.sin(u*1.6)*35;
 ctx.save();ctx.translate(swim,40+Math.sin(u*2)*9);ctx.scale(Math.cos(u*(fight?4:1.6))<0?-1:1,1);if(lagoon){ctx.scale(-1,1);ctx.globalAlpha=.42;seaFish(rowsFish[f.name]??0,u*1.8,-36,0,72)}else{ellipse(0,0,23,7,'#092f4077');polygon(ctx,[[-19,0],[-32,-8],[-31,8]],'#092f4077');}ctx.restore();
 let tug=fight?core.fish_pull(f.phase,f.strength)===f.strength:false;
 let dx=fight?swim*.58:bite?Math.sin(u*15)*6:Math.sin(u*1.6)*3;
 let dip=bite?78+Math.sin(u*16)*3:nibble?Math.max(0,Math.sin(f.timer*.55))*26:fight?(tug?24:8):0;
 let yy=8+Math.sin(u*3)*2;
 for(let i=0;i<3;i++){let v=(u*(bite||tug?1.8:nibble?.95:.48)+i/3)%1;ctx.beginPath();ctx.ellipse(dx,yy,13+v*60,4+v*19,0,0,Math.PI*2);ctx.strokeStyle='rgba(219,248,225,'+((1-v)*.68)+')';ctx.lineWidth=1.6;ctx.stroke()}
 ctx.save();ctx.translate(dx,yy+dip);ctx.rotate(.09*Math.sin(u*2)+(tug?.42:0));ctx.globalAlpha=bite?.48:1;
 if(lagoon)ctx.drawImage(lagoon,1280,0,128,256,-27,-60,54,108);else{
 line(0,12,0,34,'#152c36',3);line(0,-17,0,-52,'#172c34',6);line(0,-17,0,-51,'#fff1c0',3);line(0,-41,0,-52,'#ff5533',5);line(0,-29,0,-34,'#e64226',4);
 ellipse(0,-4,10,20,'#142d37');ellipse(0,-4,8,18,'#fff4d2');ellipse(0,-11,8,12,'#fc512c');line(-4,-15,-4,-9,'#ffb378',2);line(-7,-3,7,-3,'#212f31',3);}
 ctx.restore();
 ctx.fillStyle='#13566d99';ctx.beginPath();ctx.ellipse(dx,yy+22,16,24,0,0,Math.PI*2);ctx.fill();line(dx-11,yy,dx+11,yy,'#e0f6da',1.7);
 if(bite){for(let i=0;i<9;i++){let v=(u*1.8+i*.23)%1;ellipse(dx+Math.sin(i*12)*v*31,yy-v*30,2,2,'#e0f6da99')}}
 ctx.restore()
}

function boatIndicator(){if(!active)return;let tx=aboard?850:boat.x,ty=aboard?655:boat.y;let x=tx-cam.x,y=ty-cam.y;if(x>20&&x<W-20&&y>65&&y<H-100)return;let dx=tx-p.x,dy=ty-p.y,l=Math.hypot(dx,dy);let rate=Math.max(0,Math.min((W*.5-46)/Math.max(1,Math.abs(dx)),(H*.5-100)/Math.max(1,Math.abs(dy))));let ax=W*.5+dx*rate,ay=H*.47+dy*rate;ctx.fillStyle='#16342deb';ctx.strokeStyle='#d5c18b';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(ax-35,ay-14,70,28,12);ctx.fill();ctx.stroke();ctx.fillStyle='#ffe3a2';ctx.textAlign='center';ctx.font='12px system-ui';ctx.fillText(aboard?'▸ Остров':'▸ Лодка',ax,ay+4)}

let landscape=null,landDirty=true,excluded=null;
function cachedLand(ex,ey){
 if(!landscape)landscape=surface(WORLD,HEIGHT);
 let focus=job?.r||null;
 if(landDirty||excluded!==focus){
 let front=ctx;ctx=landscape.getContext('2d');ctx.clearRect(0,0,WORLD,HEIGHT);ctx.drawImage(terrain,0,0);
 indexWorld();for(let r of depth)if(!r.used&&r!==focus)drawResource(r);
 ctx=front;landDirty=false;excluded=focus
 }
 let x=Math.max(0,Math.floor(cam.x-ex)),y=Math.max(0,Math.floor(cam.y-ey)),w=Math.min(WORLD-x,W+2*ex+2),h=Math.min(HEIGHT-y,H+2.2*ey+2);
 if(w>0&&h>0)ctx.drawImage(landscape,x,y,w,h,x,y,w,h)
}
function draw(now){let w=W,h=H;cam.x=p.x-w/2;cam.y=p.y-h*.47;let water=sky||(sky=ctx.createLinearGradient(0,0,w,h));if(!sky.ready){sky.ready=true;water.addColorStop(0,'#237e82');water.addColorStop(.5,'#155866');water.addColorStop(1,'#103949');}ctx.fillStyle=water;ctx.fillRect(0,0,w,h);ctx.save();
 zoom+=((fish?.burst&&fish?.big?.78:1)-zoom)*.075;
 let ex=w*(1/zoom-1)/2,ey=h*(1/zoom-1)/2;
 ctx.translate(w/2,h*.47);ctx.scale(zoom,zoom);ctx.translate(-p.x,-p.y);let low=mode===1||(!mode&&light),shift=Math.sin(now*.0008)*13;
if(lagoon)currents(now,cam.x-ex-1,cam.y-ey-1,w+2*ex+2,h+2.2*ey+2,low);else for(let y=Math.floor((cam.y-ey)/280)*280;y<cam.y+h+ey*1.2;y+=280)for(let x=Math.floor((cam.x-ex-shift)/360)*360+shift;x<cam.x+w+ex;x+=360)ctx.drawImage(waves,x,y);
 if(aboard){ctx.fillStyle='rgba(4,39,89,'+Math.max(0,Math.min(.39,(Math.hypot(p.x-850,p.y-655)-840)/1600))+')';ctx.fillRect(cam.x-ex,cam.y-ey,W+2*ex,H+2.2*ey)}
 drawShoals(now);
 if(low)cachedLand(ex,ey);
 else {
  const x=Math.max(0,Math.floor(cam.x-ex)),y=Math.max(0,Math.floor(cam.y-ey));
  const width=Math.min(WORLD-x,Math.ceil(w+2*ex+2)),height=Math.min(HEIGHT-y,Math.ceil(h+2.2*ey+2));
  if(width>0&&height>0)ctx.drawImage(terrain,x,y,width,height,x,y,width,height);
 }
 for(let h of kit?.holes||[]){ellipse(h.x+9,h.y+6,13,6,'#a88352');ellipse(h.x+9,h.y+5,10,5,'#493928')}let nearby=active?closest():null;if(low&&nearby){ctx.strokeStyle="#ffe19c";ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(nearby.x,nearby.y+4,21,9,0,0,6.283);ctx.stroke()}const scene=low?(job?.r?[job.r]:[]):inView(cam.x-ex,cam.y-ey,w+2*ex,h+2.2*ey);
let all=[];
if(drowned){
 if(fallen.length)drawFalls(now);
 if(kit?.wave)for(const z of kit.wave.foes)all.push({y:HEIGHT+300+z.y,draw:()=>drawFoe(z,now)})
}
if(kit?.hut)all.push({y:kit.hut.y,draw:()=>hutArt(kit.hut)});if(fire)all.push({y:fire.y,draw:()=>fireDraw(now)});all.push({y:boat.y,draw:()=>boatArt(now)});if(!aboard)all.push({y:p.y+(drowned&&kit?.wave?HEIGHT+300:0),draw:()=>player(now)});all.sort((a,b)=>a.y-b.y);
let cursor=0;
for(const r of scene){
 if(r.used)continue;
 while(cursor<all.length&&all[cursor].y<r.y)all[cursor++].draw();
 if(r===nearby){ellipse(r.x,r.y+4,24,10,'#f0df9e22');ctx.strokeStyle='#f8e1a3b8';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(r.x,r.y+4,24,10,0,0,Math.PI*2);ctx.stroke()}drawResource(r)
}
while(cursor<all.length)all[cursor++].draw();workArt();combatArt(now);if(drowned&&kit?.wave)foeBars();if(plan)hutArt(plan,true);fishingArt(now);for(let q of particles)if(q.chip)line(q.x,q.y,q.x+3,q.y-2,"#f4cb85",2);else ellipse(q.x,q.y,2,2,`rgba(248,225,164,${Math.max(0,q.life)})`);ctx.restore();
 let phase=t%DAY,dark=phase>=1500?.72:phase>1400?(phase-1400)/100*.72:phase<60?(60-phase)/60*.23:0;let sunset=phase>1350&&phase<1500?Math.sin((phase-1350)/150*Math.PI)*.19:0;if(sunset){ctx.fillStyle=`rgba(221,122,68,${sunset})`;ctx.fillRect(0,0,w,h)}if(kit?.wave)dark=Math.min(dark,.39);if(dark){ctx.fillStyle=`rgba(9,24,52,${dark})`;ctx.fillRect(0,0,w,h);if(fire&&fire.life>0){let fx=fire.x-cam.x,fy=fire.y-cam.y;let g=ctx.createRadialGradient(fx,fy,1,fx,fy,142+Math.sin(now*.008)*8);g.addColorStop(0,'#ffcf85b8');g.addColorStop(.24,'#f7a94b73');g.addColorStop(.55,'#c475343b');g.addColorStop(1,'#ffb35a00');ctx.globalCompositeOperation='screen';ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='source-over';ctx.save();ctx.translate(-cam.x,-cam.y);fireDraw(now);ctx.restore()}}
 // Drifting airborne motes by day and tiny fireflies after sunset.
 for(let i=0;i<(low?6:24);i++){let qx=((i*193.71+now*.009)% (w+40))-20,qy=((i*89.17+Math.sin(now*.001+i)*19)%(h+40))+8;let a=(Math.sin(now*.002+i*1.73)+1)/2;ellipse(qx,qy,dark?1.5:1,dark?1.5:1,dark?`rgba(236,211,119,${a*.75})`:`rgba(248,238,183,${a*.23})`)}
 // soft lens vignette and daylight polish, independent of resolution.
 if(!low){if(!lens||lens.dark!==!!dark){let vignette=ctx.createRadialGradient(w*.5,h*.47,Math.min(w,h)*.18,w*.5,h*.47,Math.max(w,h)*.72);vignette.addColorStop(0,'#14231c00');vignette.addColorStop(1,dark?'#020a1a91':'#182c2250');lens={dark:!!dark,vignette}}ctx.fillStyle=lens.vignette;ctx.fillRect(0,0,w,h);}
 combatGuide();if(kit?.wave)for(let z of kit.wave.foes)if(z.wind||z.rest>10){
 let x=z.tx-cam.x,y=z.ty-cam.y;
 ctx.save();ctx.translate(x,y);
 if(z.wind){ellipse(0,0,62,62,'#ff331e33');ctx.strokeStyle='#ff7961';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,62,0,Math.PI*2);ctx.stroke()}
 ctx.strokeStyle=z.wind?'#ffe9a8':'#ffb051';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,z.wind?62*Math.min(1,(11-z.wind+acc*10)/11):62+6*(14-z.rest+acc*10),0,Math.PI*2);ctx.stroke();ctx.restore()
}
if(fish){if(fish.castAge>=5&&(fish.stage==='wait'||fish.stage==='bite'))closeFloat(now);}else if(landing)landingArt();else{boatIndicator();if(aboard)tunaGuide()}
}
function writeLabel(id,v){let a=$(id);if(a.textContent!==String(v))a.textContent=v}
const actions={log:'Забрать',boulder:'Дробить',rubble:'Собрать',fallen:'Обрубить',bundle:'Ветки'};function updateHUD(){let d=Math.min(DAYS,Math.floor(t/DAY)+1),night=core.is_night(t);writeLabel('clock',`День ${d} · ${night?'ночь':t%DAY<100?'рассвет':t%DAY>=1400?'закат':'день'}`);writeLabel('days',`${night?'☾':'☀'} День ${d}/${DAYS}`);$('hp').style.width=hp/10+'%';writeLabel('hpv',Math.ceil(hp/10)+'%');$('food').style.width=hunger/10+'%';writeLabel('foodv',Math.ceil(hunger/10)+'%');writeLabel('wood',wood);writeLabel('berries',berries);writeLabel('rawFish',rawFish);writeLabel('cookedFish',cookedFish);writeLabel('fires',fire&&fire.life>0?Math.ceil(fire.life/10)+' сек.':'Нет костра');let n=closest(),kind=n?.type,bo=aboard||(nearBoat()&&(!n||Math.hypot(p.x-n.x,p.y-n.y)>31));$('dig').hidden=!kit.owned[2]||aboard||!!fish||!!job;$('workshop').hidden=!!fish||!!job;writeLabel('collectIcon',bo?'🚣':kind==='tree'?'🪓':kind==='fallen'?'🪓':kind==='boulder'?'⛏':'✋');writeLabel('collectLabel',aboard?'Сойти':bo?'Лодка':kind==='tree'?'Рубить':actions[kind]||'Собрать');let cooking=rawFish&&warmFire()&&!fish;writeLabel('fishIcon',cooking?'🍳':'🎣');writeLabel('fishLabel',cooking?'Готовить':fish?'Убрать':'Рыбалка');if(kit.wave){combatUI();return}if(layouts[layoutKey()]?.dig&&!$('dig').hidden&&!$('dig').style.translate)applyLayout();if(performance.now()>hintUntil){let n=closest();$('hint').textContent=fish?'Следи за поплавком':aboard?(fishSpot()?'Здесь есть рыба!':'Греби к кругам на воде'):bo?'Сядь в лодку':cooking?'Приготовь рыбу у костра':n?({rock:'Камень · собрать',tree:kit.owned[0]?'Срубить дерево':'Нужен топор · открой крафт',log:'Забрать ствол в рюкзак',fallen:'Обруби ветки топором',bundle:'Подбери 3 ветки и жердь',boulder:kit.owned[3]?'Дробить валун':'Нужна кирка · открой крафт',rubble:'Подобрать 5 камней',berry:'Ягоды · собрать',stick:'Ветка · собрать'})[n.type]:night?(safeHut()?'Под защитой шалаша':'Ночь — найди укрытие'):'Найди ветки и ягоды'}}
function frame(now){
 if(active && now+1<deadline){requestAnimationFrame(frame);return}
 const interval=1000/cap;
 deadline=deadline&&Math.abs(now-deadline)<interval?deadline+interval:now+interval;
 if(editing){last=now;requestAnimationFrame(frame);return}if(document.hidden||menu||(!active&&last&&now-last<250)){if(menu||document.hidden)last=now;lastSample=0;samples=0;requestAnimationFrame(frame);return}
 if(!lastSample)lastSample=now;
 if(active&&!plan){samples++;if(now-lastSample>=1100){fps=Math.round(samples*1000/(now-lastSample));samples=0;lastSample=now;perfLabel();if(!mode&&!light){slow=fps<cap*.67?slow+1:0;if(slow>=2){light=true;resize()}}}}
 let dt=Math.min(.35,(now-last)/1000||.016);last=now;if(active&&!menu&&!plan){if(landing){landing.age+=dt;if(landing.age>3.9)landing=null}else if(job)stepWork(dt);else{let steps=Math.ceil(dt/.035);for(let z=0;z<steps;z++)move(dt/steps)}acc+=dt;while(acc>=.1&&active){acc-=.1;tick()}for(let q of particles){q.x+=q.dx*dt;q.y+=q.dy*dt;if(q.chip)q.dy+=235*dt;q.life-=dt}particles=particles.filter(q=>q.life>0);if(rowing&&now>paddleAt){noiseFX('paddle');paddleAt=now+650}if(warmFire()&&now>crackleAt){noiseFX('crackle');crackleAt=now+180+Math.random()*490}if(now>=hudAt){hudAt=now+95;if(ambience)ambience.volume=aboard?.43:.24;updateHUD()}}draw(now);requestAnimationFrame(frame)}
let jid=null;function joyMove(e){let r=$('joy').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.hypot(x,y),m=r.width*.35;joy.x=x/Math.max(m,l);joy.y=y/Math.max(m,l);$('knob').style.transform=`translate(${joy.x*m}px,${joy.y*m}px)`}const j=$('joy');j.onpointerdown=e=>{audioStart();jid=e.pointerId;j.setPointerCapture(jid);joyMove(e)};j.onpointermove=e=>{if(jid===e.pointerId)joyMove(e)};j.onpointerup=j.onpointercancel=j.onlostpointercapture=()=>{jid=null;joy={x:0,y:0};$('knob').style.transform='none'};cv.onpointerdown=e=>{if(landing){landing=null;return}if(plan){plan={x:e.clientX+cam.x,y:e.clientY+cam.y};planUI();return}if(active&&!fish&&!job&&!menu){audioStart();target={x:e.clientX+cam.x,y:e.clientY+cam.y}}};addEventListener('keydown',e=>{if(editing){if(e.key==='Escape')closeLayout(false);return}if(e.key==='Escape'){if(fish)cancelFish('Удочка убрана');else shop(false)};if(plan||menu||job)return;keys[e.key]=true;if(e.repeat)return;if(kit.wave&&['Space','Digit1','Digit2','Digit3'].includes(e.code)){e.preventDefault();pressed=e.code==='Digit2'?6:e.code==='Digit3'?7:4;attack(pressed);return}if(e.key==='e')gather();if(e.key==='f')makeFire();if(e.key==='q')eat();if(e.key==='r')fishingAction();if(e.code==='Space'&&fish){e.preventDefault();onReelDown()}});addEventListener('keyup',e=>{keys[e.key]=false;pressed=0;if(e.code==='Space')onReelUp()});addEventListener('blur',()=>{keys={};joy={x:0,y:0};pressed=0;onReelUp();save()});document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden){save();ambience?.pause();onReelUp()}else if(active&&soundOn)audioStart()});$('collect').onclick=gather;$('eat').onclick=eat;$('fire').onclick=makeFire;$('fish').onclick=fishingAction;$('cancelFish').onclick=()=>cancelFish('Удочка убрана');$('reel').onpointerdown=onReelDown;$('reel').onpointerup=$('reel').onpointercancel=$('reel').onlostpointercapture=onReelUp;$('sound').onclick=toggleSound;$('start').onclick=()=>restart(false);$('resume').onclick=()=>restart(true);
let editing=false,page=0,layouts={},draft={};
const sets=[['joy','collect','eat','fire','fish','workshop','dig'],['joy','blade','bow','frost'],['joy','fishing']];
const labels={joy:'Стик',collect:'Сбор',eat:'Еда',fire:'Огонь',fish:'Удочка',workshop:'Крафт',dig:'Копать',blade:'Меч',bow:'Лук',frost:'Лёд',fishing:'Удочка и катушка'};
try{layouts=JSON.parse(localStorage.getItem('ember-layout7'))||{}}catch{}
function layoutKey(){return W>H?'wide':'tall'}
function applyLayout(){
 if(!document.body)return;
 let config=(editing?draft:layouts)[layoutKey()]||{};
 for(let id of new Set(sets.flat())){
  let el=$(id),pos=config[id];
  el.style.translate='';
  if(!pos)continue;
  let r=el.getBoundingClientRect();if(!r.width)continue;
  let x=Math.max(0,Math.min(W-r.width,pos[0]*W-r.width/2)),y=Math.max(0,Math.min(H-r.height,pos[1]*H-r.height/2));
  el.style.translate=(x-r.left)+'px '+(y-r.top)+'px'
 }
}
function layoutScreen(){
 let panel=$('layoutPanel');panel.replaceChildren();
 document.body.dataset.edit=String(page);
 for(let i=0;i<3;i++)$('tab'+i).style.background=i===page?'#b99051':'#315744';
 applyLayout();
 for(let id of sets[page]){
  let r=$(id).getBoundingClientRect(),b=document.createElement('button');
  b.textContent=labels[id];b.className='dragKey';b.style.cssText='width:'+r.width+'px;height:'+r.height+'px;left:'+r.left+'px;top:'+r.top+'px;border-radius:'+(['joy','blade','bow','frost'].includes(id)?'50%':'14px');panel.appendChild(b);
  b.onpointerdown=e=>{
   b.setPointerCapture(e.pointerId);let start=b.getBoundingClientRect(),ox=e.clientX-start.left,oy=e.clientY-start.top;
   b.onpointermove=v=>{
    let x=Math.max(0,Math.min(W-r.width,v.clientX-ox)),y=Math.max(89,Math.min(H-r.height,v.clientY-oy));
    b.style.left=x+'px';b.style.top=y+'px';
    (draft[layoutKey()]??={})[id]=[(x+r.width/2)/W,(y+r.height/2)/H]
   };
   b.onlostpointercapture=()=>b.onpointermove=null
  }
 }
}
$('settings').onclick=()=>{
 if(!active||menu||plan)return;
 resetAim();pressed=0;holding=false;target=null;joy={x:0,y:0};keys={};editing=true;page=fish?2:kit.wave?1:0;
 draft=JSON.parse(JSON.stringify(layouts));$('layout').hidden=false;layoutScreen()
};
for(let i=0;i<3;i++)$('tab'+i).onclick=()=>{page=i;layoutScreen()};
$('defaultKeys').onclick=()=>{draft[layoutKey()]={};layoutScreen()};
function closeLayout(ok){
 if(ok){layouts=draft;try{localStorage.setItem('ember-layout7',JSON.stringify(layouts))}catch{}}
 editing=false;delete document.body.dataset.edit;$('layout').hidden=true;applyLayout();last=performance.now()
}
$('saveKeys').onclick=()=>closeLayout(true);$('undoKeys').onclick=()=>closeLayout(false);
addEventListener('resize',()=>editing?layoutScreen():applyLayout());applyLayout();

Promise.all([artReady(),fetch('game.wasm').then(r=>{if(!r.ok)throw Error('load');return r.arrayBuffer()}).then(b=>WebAssembly.instantiate(b,{}))]).then(([,w])=>{core=w.instance.exports;core.__wasm_call_ctors?.();if(!core.strike_damage||!core.can_craft||core.eat(900)!==1000||core.fish_tension(950,1,100)!==1000)throw Error('core');$('start').disabled=false;$('start').textContent='Начать выживание';$('resume').hidden=!saved();requestAnimationFrame(frame)}).catch(e=>{$('start').textContent='Ошибка загрузки Blood';$('intro').textContent='Не удалось запустить игровой модуль WebAssembly. Попробуй обновить браузер.';console.error(e)});

navigator.serviceWorker?.addEventListener('controllerchange',()=>{
 if(!active&&!sessionStorage.getItem('cay-ready')){sessionStorage.setItem('cay-ready','1')}
});
document.addEventListener('visibilitychange',()=>{
 last=performance.now();deadline=0;
 if(document.hidden){save();keys={};joy={x:0,y:0};holding=false;resetAim();ambience?.pause()}
 else if(active&&soundOn)audioStart();
});
addEventListener('pagehide',()=>save());
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
 $('offline').textContent='Готово к игре без интернета';
 }).catch(()=>{$('offline').textContent='Для запуска нужен интернет'});
}
