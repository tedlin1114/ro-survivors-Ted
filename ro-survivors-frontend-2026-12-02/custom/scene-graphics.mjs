// Rendering preferences live on the device, outside character saves.
export const presets = {
  eco: {label:'省電', mode:'off', maps:false, quality:'low', note:'原始像素與地圖，預設關閉天候並限制 30 FPS。'},
  standard: {label:'標準', mode:'hd2', maps:false, quality:'mid', note:'人物最高 2×，使用原始地圖，適合手機。'},
  high: {label:'高清', mode:'hd2', maps:true, quality:'high', note:'人物最高 2×，按地圖下載高清貼圖。'},
  ultra: {label:'極致', mode:'hd3', maps:true, quality:'high', note:'人物最高 3×。普隆德拉、古城與深淵湖等地形最高 4096 像素，地形貼圖約 0.5–5 MB／區。'}
};
const choices = {
  weather: {auto:'自動',clear:'晴天',rain:'下雨',snow:'飄雪',fog:'起霧'},
  phase: {auto:'循環',day:'白天',dusk:'黃昏',night:'夜晚'}
};
const key='ro-survivors-ted.scenery.v1';
export const scenery={weather:'auto',phase:'auto'};
export function setScenery(field,value,save=true){
  if(!Object.hasOwn(choices,field)||!Object.hasOwn(choices[field],value))return;
  scenery[field]=value;
  if(save)try{globalThis.localStorage?.setItem(key,JSON.stringify(scenery))}catch{}
}
try{
  const saved=JSON.parse(globalThis.localStorage?.getItem(key));
  for(const field of Object.keys(choices))setScenery(field,saved?.[field],false);
}catch{}

export function presetOptions(id){
  const eco=id==='eco', quality=presets[id].quality;
  return {fxQuality:quality,resolution:quality,weatherFx:!eco,fpsCap:eco,fpsLimit:eco?30:60};
}

export function graphicsPanel(mode,maps,options){
  const current=Object.entries(presets).find(([,p])=>p.mode===mode&&p.maps===maps);
  function row(field,label){
    const disabled=field==='weather'&&(!options.weatherFx||reduced?.matches);
    return `<div class="scene-line"><b>${label}</b><div class="scene-choices">${Object.entries(choices[field]).map(([id,text])=>
      `<button class="ro-btn small" data-scene="${field}" data-value="${id}" aria-pressed="${!disabled&&scenery[field]===id}" ${disabled?'disabled':''}>${text}</button>`).join('')}</div></div>`;
  }
  return `<section class="opt-row scene-panel"><div class="scene-line"><b>畫質</b><div class="scene-choices">${Object.entries(presets).map(([id,p])=>
    `<button class="ro-btn small" data-preset="${id}" aria-pressed="${id===current?.[0]}">${p.label}</button>`).join('')}</div></div>
    <small>${current?.[1].note??'沿用先前自訂的畫質設定。'} 地圖與人物於下次進入場景時完整套用。</small>
    ${row('phase','光線')}${row('weather','天候')}
    <small>適用於廣場及戶外原野。洞穴與室內保留原有光源。${reduced?.matches?'裝置已開啟減少動態效果。':options.weatherFx?'':'請先開啟下方的天候特效。'}</small>
    <div class="scene-line"><b>高清貼圖快取</b><button type="button" class="ro-btn small" data-terrain-cache>管理</button></div>
    <small role="status" id="terrain-status">可清除已下載的高清貼圖，保留角色與存檔。</small></section>`;
}

const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export function motionAllowed(options,eco){
  return !eco && options.weatherFx && !reduced?.matches;
}
export function scenePhase(natural){
  return ({day:.5,dusk:.78,night:.95})[scenery.phase]??natural;
}
export function drawSnow(g,time,width,height,quality){
  g.clear();
  const count=Math.min(quality==='high'?150:quality==='low'?32:70, Math.ceil(width*height/6500));
  for(let i=0;i<count;i++){
    const drift=Math.sin(time*.9+i)*14;
    const x=((i*.618034%1)*width+time*8+drift+width)%width;
    const y=((i*.419%1)*height+time*(23+i%7*4))%height;
    g.circle(x,y,.75+(i%3)*.48);
  }
  g.fill({color:0xf1faff,alpha:.8});
}

// The engine projects the anchor and scales ground effects for the current camera.
// Use game time and deterministic geometry. No timers or combat RNG.
export function addSigil(game,actor,kind,Graphics,options){
  if(!actor||reduced?.matches||game.liteFx||options.fxQuality==='low'||!options.fxOpacity||!game.fxRoom(true))return;
  const boss=kind==='boss', spell=kind==='spell';
  if(spell && game.time<(game.nextSigil??0))return;
  if(spell)game.nextSigil=game.time+1.25;
  const view=new Graphics(),duration=boss?1550:spell?560:980;
  const radius=boss?108:spell?42:68, count=options.fxQuality==='high'?12:6;
  const color=({boss:0xffc66e,ward:0x72ffbe,strike:0xe2a5ff,spell:0x73e6ff})[kind];
  let elapsed=0;
  const fx={view,anchor:{x:actor.x,y:actor.y},update(ms){
    elapsed+=ms;
    if(elapsed>=duration||actor.removed||actor.dead||game.liteFx||options.fxQuality==='low'||reduced?.matches)return true;
    const t=elapsed/duration, a=Math.sin(Math.PI*Math.pow(t,.76));
    const r=radius*(.64+.36*Math.min(1,t*4));
    view.clear();
    view.alpha=a;
    view.circle(0,0,r).stroke({color,width:6,alpha:.16});
    view.circle(0,0,r).circle(0,0,r*.78).stroke({color,width:1.7,alpha:.85});
    for(let i=0;i<count;i++){
      const angle=i*Math.PI*2/count+t*(boss?-1:1),x=Math.cos(angle)*r,y=Math.sin(angle)*r;
      view.moveTo(x*.78,y*.78).lineTo(x*.89-y*.042,y*.89+x*.042).lineTo(x,y)
        .lineTo(x*.89+y*.042,y*.89-x*.042).closePath();
    }
    view.fill({color,alpha:.86});
    for(let i=0;i<count;i++){
      const angle=i*2.4-t, lift=(t+i*.29)%1;
      const x=Math.cos(angle)*r*.76,y=Math.sin(angle)*r*.76-r*lift*(boss?2.4:1.25);
      view.circle(x,y,(boss?3.4:2)*(1-lift)+.6);
    }
    view.fill({color:0xfff9de,alpha:.88});
    if(boss){
      for(let i=-2;i<=2;i++){
        const x=i*r*.28;
        view.moveTo(x-6,0).lineTo(x-15,-r*2.35).lineTo(x+15,-r*2.35).lineTo(x+6,0).closePath();
      }
      view.fill({color,alpha:.15});
    }
    return false;
  }};
  game.addFx(fx);
  return fx;
}
