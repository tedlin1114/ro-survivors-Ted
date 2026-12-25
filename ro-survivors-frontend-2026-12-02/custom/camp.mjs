import {columns,lanes,roster,createCamp,step,deploy,promote,retreat,volley} from './camp-core.mjs';

const sprite=name=>new URL('../assets/camp/'+name+'.png',import.meta.url).href;
const foes=['goblin','goblin_2','steam_goblin','goblin_leader','goblin_king'];
const node=(tag,text,cls='')=>{const e=document.createElement(tag);e.className=cls;if(text!=null)e.textContent=text;return e};
function btn(label,fn){const b=node('button',label);b.type='button';b.onclick=fn;return b}
function portrait(c){
 const pic=node('img');pic.src=sprite(c.job);pic.alt='';
 const b=btn('',null);b.append(pic,node('b',c.name),node('small',c.role+' · '+c.cost+' 點'));
 b.title=c.name+'・'+c.title+'　生命 '+c.hp+'　威力 '+c.power+'　阻擋 '+c.block+'　範圍 '+c.range;
 return b;
}
export function openCamp({heroes,active,awardWin,claimed}){
 if(document.getElementById('camp'))return;
 const root=node('dialog');root.id='camp';root.setAttribute('aria-label','哥布靈營地防衛戰');
 document.body.append(root);root.showModal();
 const pool=roster(heroes),key='ted.camp.v1.'+active;
 let record={};
 try{record=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(record))}catch{}};
 let team=Array.isArray(record.team)?pool.filter(c=>record.team.includes(c.id)).slice(0,8):[];
 if(!team.length)team=[...pool].sort((a,b)=>Number(b.id===active)-Number(a.id===active)).slice(0,8);
 let frame,game,paused=false,ask=false;
 const images={};
 for(const id of new Set([...foes,...pool.map(c=>c.job)])){const img=new Image();img.src=sprite(id);images[id]=img}
 const pause=()=>{if(game&&!game.ended){paused=true;ask=false;showPause()}};
 const background=()=>{if(document.hidden)pause()};
 document.addEventListener('visibilitychange',background);
 root.onclose=()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',background);root.remove()};
 root.oncancel=e=>{if(game&&!game.ended){e.preventDefault();pause()}};
 root.onkeydown=e=>e.stopPropagation();
 const heading=(text,back)=>{const h=node('header');h.append(node('strong',text),back);return h};
 function setup(){
   game=null;root.className='camp-setup';
   const top=heading('哥布靈營地防衛戰',btn('返回廣場',()=>root.close()));
   const stats=node('div',null,'camp-strip');
   stats.append(node('b','最佳 '+('★'.repeat(record.best||0)||'尚無紀錄')),node('span',claimed()?'今日首通已領取':'每日首通　節慶扭蛋 ×1'));
   const info=node('p','選 1–8 人。開戰後先選隊員，再點上路或下路的圓圈。盾衛可擋敵，服事會補血，商人加快補給。守住 5 分鐘並清除殘敵。');
   const list=node('div',null,'camp-roster'),footer=node('footer'),hint=node('span');
   const start=btn('開始防守',fight);start.className='camp-gold';
   const update=()=>{
     for(const [i,b] of [...list.children].entries())b.setAttribute('aria-pressed',String(team.includes(pool[i])));
     start.disabled=!team.length;start.textContent='開始防守  '+team.length+'/8';
   };
   for(const c of pool){
     const b=portrait(c);
     b.onclick=()=>{
       if(team.includes(c))team=team.filter(t=>t!==c);
       else if(team.length<8)team.push(c);
       else{hint.textContent='已滿 8 人，請先取消一名隊員。';return}
       hint.textContent=b.title;update();
     };
     list.append(b);
   }
   hint.textContent='擋住全部敵人可得三星，營地剩 10 點以上可得兩星。';
   footer.append(hint,start);root.replaceChildren(top,stats,info,list,footer);update();
 }
 let showPause;
 function fight(){
   record.team=team.map(c=>c.id);save();
   game=createCamp(team);const g=game;
   paused=false;ask=false;let speed=1,selected=team[0],focus=null,last=performance.now();
   root.className='camp-match';
   const stats=node('strong'),top=heading('',btn('暫停',pause));top.firstChild.replaceWith(stats);
   const fast=btn('1×',()=>{speed=speed===5?1:speed+1;fast.textContent=speed+'×'});
   const skill=btn('箭雨',()=>volley(g));top.insertBefore(fast,top.lastChild);top.insertBefore(skill,fast);
   const field=node('canvas');field.width=900;field.height=360;
   field.setAttribute('aria-label','營地防線，選擇隊員後點擊部署位置');
   const ctx=field.getContext('2d'),tools=node('footer'),hint=node('span'),bar=node('div',null,'camp-units');
   const upgrade=btn('升級',()=>{if(focus)promote(g,focus);describe()});
   const recall=btn('撤回',()=>{if(focus)retreat(g,focus);focus=null;describe()});
   tools.append(hint,upgrade,recall);
   function describe(){
     const c=focus||selected;
     hint.textContent=focus?c.name+' Lv.'+c.level+' · HP '+Math.ceil(c.hp)+'/'+c.max: c?c.name+' · '+c.role+'　阻擋 '+c.block+'　點圓圈部署':'點選隊員部署，或點場上單位升級。';
     upgrade.hidden=recall.hidden=!focus;
     if(focus){upgrade.textContent=focus.level===3?'滿級':'升級 '+focus.level*10+' 點';upgrade.disabled=focus.level===3||g.energy<focus.level*10}
     for(const [i,b] of [...bar.children].entries())b.setAttribute('aria-pressed',String(c?.id===team[i].id));
   }
   team.forEach(c=>{const b=portrait(c);if(c.hire)b.querySelector('b').textContent=c.title;b.onclick=()=>{focus=g.units.find(u=>u.id===c.id);selected=focus?null:c;describe()};bar.append(b)});
   root.replaceChildren(top,field,tools,bar);describe();
   field.onclick=e=>{
     const rect=field.getBoundingClientRect(),x=(e.clientX-rect.left)*900/rect.width,y=(e.clientY-rect.top)*360/rect.height;
     const lane=y<172?0:1,col=columns.findIndex(cx=>Math.abs(cx-x)<60);
     if(col<0)return;
     focus=g.units.find(u=>u.lane===lane&&u.col===col);
     if(focus)selected=null;
     else if(selected){
       if(!deploy(g,selected.id,lane,col)){hint.textContent='補給點不足或隊員仍在休整';return}
       selected=null;
     }
     describe();
   };
   const box=node('section',null,'camp-cover');
   showPause=()=>{
     const resume=btn('繼續防守',()=>{paused=false;ask=false;last=performance.now();box.remove()});
     const exit=btn(ask?'確認退出':'離開戰鬥',()=>{if(!ask){ask=true;showPause()}else{cancelAnimationFrame(frame);setup()}});
     box.replaceChildren(node('h2',ask?'退出將失去本局進度':'防守暫停'),resume,exit);root.append(box);
   };
   function drawMob(m,enemy){
     const img=images[enemy?foes[m.kind]:m.job],size=enemy?(m.kind>=3?108:73):83;
     const aspect=fieldAspect;
     const w=size/Math.sqrt(aspect),h=size*Math.sqrt(aspect);
     const x=m.x,y=m.y+(enemy?Math.sin(m.x*.09)*3:0);
     ctx.fillStyle='#15233c55';ctx.beginPath();ctx.ellipse(x,y,20,7,0,0,7);ctx.fill();
     if(img?.naturalWidth){
       if(enemy)ctx.drawImage(img,120*(Math.floor(g.time*7)%4),0,120,120,x-w/2,y-h*.91,w,h);
       else ctx.drawImage(img,x-w/2,y-h,w,h*1.1);
     }
     ctx.fillStyle='#1a2631';ctx.fillRect(x-21,y+6,42,7);ctx.fillStyle=enemy?'#ff7762':'#69eac8';ctx.fillRect(x-20,y+7,40*m.hp/m.max,5);
     if(!enemy){ctx.fillStyle='#ffe187';ctx.font='bold 17px sans-serif';ctx.fillText('★'.repeat(m.level),x,y+30)}
   }
   let fieldAspect=1;
   function draw(){
     fieldAspect=field.clientWidth*.4/Math.max(1,field.clientHeight);
     ctx.clearRect(0,0,900,360);ctx.textAlign='center';
     for(const y of lanes)for(const x of columns){
       ctx.beginPath();ctx.ellipse(x,y,39,25,0,0,7);ctx.fillStyle=selected?'#f7e6b896':'#57391140';ctx.fill();
       ctx.lineWidth=3;ctx.strokeStyle=selected?'#fff6bf':'#fff9';ctx.stroke();
       ctx.fillStyle='#71451d';ctx.font='bold 28px sans-serif';ctx.fillText('+',x,y+9);
     }
     if(focus){
       if(!g.units.includes(focus)){focus=null;describe()}
       else{ctx.beginPath();ctx.arc(focus.x,focus.y,focus.range,0,7);ctx.fillStyle='#76daff40';ctx.fill();ctx.strokeStyle='#92faff';ctx.stroke();describe()}
     }
     for(const u of g.units)drawMob(u,false);
     for(const e of g.enemies)drawMob(e,true);
     for(const a of g.shots){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x2,a.y2);ctx.strokeStyle=a.color;ctx.lineWidth=4;ctx.stroke()}
     const t=Math.max(0,300-Math.floor(g.time));
     const clock=t?Math.floor(t/60)+':'+String(t%60).padStart(2,'0'):'掃蕩';
     stats.textContent='♥ '+g.hp+'/15　◆ '+Math.floor(g.energy)+'　'+clock+'　擊殺 '+g.kills;
     skill.disabled=g.skill>g.time||!g.enemies.length;skill.textContent=g.skill>g.time?'箭雨 '+Math.ceil(g.skill-g.time):'箭雨';
     team.forEach((c,i)=>{
       const b=bar.children[i],rest=Math.ceil((g.cooldown[c.id]||0)-g.time),deployed=g.units.some(u=>u.id===c.id);
       b.disabled=!deployed&&(rest>0||g.energy<c.cost);
       const label=rest>0?'休整 '+rest+'s':deployed?'已部署':c.role+' '+c.cost;
       if(b.lastChild.textContent!==label)b.lastChild.textContent=label;
     });
   }
   function loop(now){
     if(game!==g||!root.open)return;
     if(!paused){
       let delta=Math.min(.15,(now-last)/1000)*speed;
       while(delta>0){const dt=Math.min(.05,delta);step(g,dt);delta-=dt}
       draw();
     }
     last=now;
     if(!g.ended){frame=requestAnimationFrame(loop);return}
     record.best=Math.max(record.best||0,g.stars);save();
     let message='調整隊伍後再挑戰';
     if(g.stars){
       try{message=awardWin()?'首通獎勵 · 節慶扭蛋 ×1 已入帳':'今日首通獎勵已領取'}
       catch{message='存檔已變更或無法寫入，未發放獎勵'}
     }
     box.replaceChildren(node('h2',g.stars?'守住營地！ '+ '★'.repeat(g.stars):'營地失守'),node('p','擊殺 '+g.kills+' · 剩餘耐久 '+g.hp+' · '+message),btn('重新編隊',setup),btn('返回廣場',()=>root.close()));root.append(box);
   }
   draw();frame=requestAnimationFrame(loop);
 }
 setup();
}
