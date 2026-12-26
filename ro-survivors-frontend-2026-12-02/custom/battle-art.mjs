// Decorative effects use the existing overlay, game clock and particle budget.
// They never add a strike, modify sprites, or enter the warning layer.
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const tau=2*Math.PI;
const hues={fire:0xff8643,water:0x70ddff,wind:0x94fff2,earth:0xd3ec76,holy:0xffe790,
  poison:0xadf45e,shadow:0xd68aff,dark:0xcd95ff,ghost:0xbfb1ff,undead:0xf397ba};
export const paths={
  swordsman:['slash',0xffb56e],mage:['star',0x82dbff],archer:['arrow',0xbdff94],
  acolyte:['cross',0xffec9d],thief:['claw',0xe4adff],merchant:['coin',0xffcd5a],
  taekwon:['kick',0x6cf2cb],ninja:['shuriken',0x9bbdff],gunslinger:['sight',0xffbe67],
  knight:['lance',0xffaa5b],crusader:['shield',0xffe6a0],wizard:['prism',0x83deff],
  sage:['rune',0xb895ff],hunter:['feather',0x80ffbf],bard:['lyre',0xff9bdc],
  priest:['halo',0xffefb8],monk:['beads',0xffba69],assassin:['fang',0xdda4ff],
  rogue:['dagger',0xff87a6],blacksmith:['gear',0xff904b],alchemist:['bloom',0xb2ee5d],
  star_gladiator:['sun',0xffcf6c],soul_linker:['spirit',0x75eaff]
};
const upgrades={lord_knight:'knight',paladin:'crusader',high_wizard:'wizard',professor:'sage',
  sniper:'hunter',clown:'bard',gypsy:'bard',high_priest:'priest',champion:'monk',assassin_cross:'assassin',
  stalker:'rogue',whitesmith:'blacksmith',creator:'alchemist'};
export function castStyle(job,element,advanced){
  const promoted=Object.hasOwn(upgrades,advanced);
  const [shape,base]=paths[promoted?upgrades[advanced]:job]||paths.swordsman;
  return {shape,base,color:hues[element]??base,promoted,element};
}
function enabled(game,opts){
  return !game.liteFx&&opts.fxQuality!=='low'&&opts.fxOpacity>0&&!reduced?.matches;
}
function stroke(g,color,width=1.7,alpha=.92){g.stroke({color,width,alpha})}
function fill(g,color,alpha=.9){g.fill({color,alpha})}
function diamond(g,x,y,r,angle=0,wide=.34){
  const u=Math.cos(angle)*r,v=Math.sin(angle)*r;
  g.moveTo(x-u,y-v).lineTo(x-v*wide,y+u*wide).lineTo(x+u,y+v).lineTo(x+v*wide,y-u*wide).closePath();
}
function star(g,x,y,r,n,spin,ratio=.5){
  for(let i=0;i<n*2;i++){
    const a=spin+Math.PI*i/n,s=i%2?ratio*r:r;
    g[i?'lineTo':'moveTo'](x+s*Math.cos(a),y+s*Math.sin(a));
  }
  g.closePath();
}
function flare(g,x,y,r,c){
  diamond(g,x,y,r,Math.PI/2,.2);diamond(g,x,y,r*.75,0,.18);fill(g,c);
}
function glyph(g,shape,x,y,r,t,c){
  const arc=(radius,start,end)=>g.moveTo(x+radius*Math.cos(start),y+radius*Math.sin(start)).arc(x,y,radius,start,end);
  const spin=t*1.8;
  switch(shape){
    case 'kick':case 'slash':case 'claw':case 'fang':case 'dagger':{
      const n={kick:2,slash:1,claw:3,fang:2,dagger:1}[shape];
      for(let i=0;i<n;i++){
        const a=(shape==='fang'&&i?1:-1)*.87;
        diamond(g,x+(i-(n-1)/2)*r*.62,y,r*(shape==='dagger'?1.4:1),a,.14);
      }
      fill(g,c);
      if(shape==='kick'||shape==='slash'){arc(r*1.12,spin-2.6,spin+.65);stroke(g,0xfff4d4,2)}
      if(shape==='dagger'){diamond(g,x-r*.53,y+r*.62,r*.48,.72,.18);fill(g,0xffffff)}
      break;
    }
    case 'arrow':case 'lance':case 'feather':
      g.moveTo(x-r*.88,y+r*.88).lineTo(x+r*.9,y-r*.9);
      for(let i=0;i<(shape==='feather'?5:1);i++){
        const a=r*(.9-i*.35);
        g.moveTo(x+a-r*.72,y-a).lineTo(x+a,y-a).lineTo(x+a,y-a+r*.72);
      }
      stroke(g,c,2.4);
      if(shape==='lance'){diamond(g,x+r*.4,y-r*.4,r,-.785,.22);fill(g,c)}
      break;
    case 'shield':
      g.moveTo(x-r,y-r*.6).lineTo(x,y-r).lineTo(x+r,y-r*.6).lineTo(x+r*.75,y+r*.36)
        .lineTo(x,y+r*1.13).lineTo(x-r*.75,y+r*.36).closePath();stroke(g,c,2.7);
      flare(g,x,y,r*.73,0xfffbd2);break;
    case 'cross':case 'halo':
      if(shape==='halo'){g.ellipse(x,y-r*.66,r,.36*r);stroke(g,c,2)}
      g.moveTo(x,y-r).lineTo(x,y+r).moveTo(x-r*.65,y-r*.2).lineTo(x+r*.65,y-r*.2);stroke(g,c,4);
      break;
    case 'sight':case 'coin':case 'gear':
      if(shape==='gear'){star(g,x,y,r*1.16,10,spin,.74);stroke(g,c,2)}
      g.circle(x,y,r*.77);stroke(g,c,2);
      if(shape==='sight'){
        for(let i=0;i<4;i++)diamond(g,x+r*.86*Math.cos(i*tau/4),y+r*.86*Math.sin(i*tau/4),r*.38,i*tau/4);
        fill(g,c);
      }else if(shape==='coin'){
        g.moveTo(x-r*.36,y-r*.34).lineTo(x+r*.36,y-r*.34).lineTo(x-r*.36,y+r*.34).lineTo(x+r*.36,y+r*.34);stroke(g,c);
      }else{g.circle(x,y,.24*r);fill(g,c)}
      break;
    case 'lyre':
      arc(r,0,Math.PI);stroke(g,c,2);
      for(let i=-1;i<=1;i++)g.moveTo(x+i*r*.42,y-r*.7).lineTo(x+i*r*.42,y+r*.85);
      stroke(g,c);break;
    case 'prism':case 'rune':
      if(shape==='prism'){diamond(g,x,y,r*1.25,Math.PI/2,.52);stroke(g,c,2.4);diamond(g,x,y,r*.72,Math.PI/2);fill(g,c)}
      else{star(g,x,y,r,3,spin,.5);star(g,x,y,r,3,spin+Math.PI,.5);stroke(g,c)}
      break;
    case 'spirit':case 'beads':case 'bloom':{
      const n={beads:6,spirit:3,bloom:5}[shape];
      for(let i=0;i<n;i++){
        const a=spin+i*tau/n,b=x+.74*r*Math.cos(a),d=y+.74*r*Math.sin(a);
        if(shape==='bloom')diamond(g,b,d,r*.65,a,.5);
        else g.circle(b,d,r*(shape==='spirit'?.34:.21));
      }
      fill(g,c);break;
    }
    default:star(g,x,y,r,shape==='sun'?9:shape==='star'?5:4,spin,shape==='shuriken'?.24:.47);stroke(g,c,2.5);
  }
}
function spark(g,el,x,y,r,c,i){
  if(el==='wind'){g.moveTo(x-r,y-r*2).lineTo(x+r,y).lineTo(x-r,y).lineTo(x+r,y+r*2);stroke(g,c,1.4)}
  else if(el==='holy')flare(g,x,y,r*2,c);
  else if(el==='fire'||el==='water'||el==='earth'){diamond(g,x,y,r*1.8,1.57+Math.sin(i)*.35,el==='water'?.55:.36);fill(g,c)}
  else{g.circle(x,y,r);fill(g,c)}
}
export function castArt(game,skill,Graphics,opts,ascension=false){
  if(!enabled(game,opts)||!game.fxRoom(true)||!ascension&&game.time<(game.nextCastArt??0))return;
  const actor=game.player;
  if(!actor||actor.dead)return;
  const element=ascension?(skill.legendElement??(skill.id==='ward'?'holy':'fire')):game.elementFor(skill.id,skill);
  const style=castStyle(game.classDef.id,element,game.growth?.job);
  const {shape,base,color,promoted}=style;
  game.nextCastArt=game.time+(opts.fxQuality==='high'?.32:.55);
  const view=new Graphics(),anchor={x:actor.x,y:actor.y};
  let age=0;
  const fx={view,anchor,upright:true,art:shape,update(ms){
    age+=ms;
    const t=age/(ascension?850:520);
    if(t>=1||actor.dead||!enabled(game,opts))return true;
    anchor.x=actor.x;anchor.y=actor.y;
    const ease=1-(1-t)**3, r=26+ease*14,y=-76-ease*15;
    view.clear();view.alpha=Math.min(1,t*6,(1-t)*3);
    view.ellipse(0,-2,r,r*.38);stroke(view,base,4,.26);view.ellipse(0,-2,r,r*.38);stroke(view,color,1.5);
    if(promoted||ascension){view.ellipse(0,-2,r+6,r*.38+3);stroke(view,0xffe8ae,1,.7)}
    glyph(view,shape,0,y,10+ease*(ascension?12:6),t,color);
    const n=opts.fxQuality==='high'?9:4;
    for(let i=0;i<n;i++){
      const a=i*tau/n+t*1.6,h=(t+i*.39)%1;
      spark(view,element,Math.cos(a)*r*(1-h*.43),Math.sin(a)*12-61*h,1.2+1.4*(1-h),i%3?color:0xfffbe5,i);
    }
    return false;
  }};
  game.addFx(fx);
  return fx;
}

// Each boss carries its own crest and palette through arrival, awakening and defeat.
export const crests={
  doppelganger:['slash',0xb8aaff],timeholder:['gear',0xf9cc6d],dark_illusion:['spirit',0x9e80ff],
  zealotus:['fang',0xff789b],snow_9:['prism',0x92ddff],snow_10:['star',0xc8faff],
  detardeurus:['claw',0xea95ff],pharaoh:['sun',0xffd271],turtle_general:['shield',0x79dfba],
  mastering:['bloom',0xff96c6],golden_thief_bug:['beads',0xffd036],orc_hero:['lance',0xffa258],
  osiris:['rune',0xb4f963],baphomet:['fang',0xf08aff],dark_lord:['rune',0xce84ff],
  drake:['dagger',0xa3deff],kraken:['spirit',0x61e1ec],eddga:['claw',0xff9e46],
  moonlight:['halo',0xffedba],bacsojin:['bloom',0x86f8ff],dark_snake_lord:['fang',0xbcff74],
  kobold_leader:['kick',0xa7c5ff],goblin_king:['coin',0xffcb76],goblin_king_t:['gear',0xff9854],
  lab_assassin:['fang',0xabffa9],lab_wizard:['prism',0xcca4ff],lab_knight:['lance',0xff8562],
  lab_priest:['cross',0xffef9f],lab_blacksmith:['gear',0xffce91],lab_hunter:['feather',0x80ffdb]
};
const phases=new WeakMap();
export function mvpArt(game,boss,stage,Graphics,opts){
  if(boss.def?.boss!=='mvp'||boss.removed)return;
  const phase=phases.get(boss)??0;
  const next={arrival:1,awaken:2,defeat:3}[stage];
  if(!next||phase>=next)return;
  phases.set(boss,next);
  if(!enabled(game,opts)||!game.fxRoom(true))return;
  const [shape,base]=crests[boss.def.id]||['star',0xffcf6c];
  const death=stage==='defeat',awaken=stage==='awaken';
  const view=new Graphics(),anchor={x:boss.x,y:boss.y};
  const height=Math.min(138,Math.max(76,52*(boss.def.scale||1)));
  const radius=Math.min(106,Math.max(60,1.9*(boss.def.radius||36)));
  const count=opts.fxQuality==='high'?16:8;
  const color=awaken?0xffb750:base;
  let age=0;
  const retreat=death&&!!boss.def.flee;
  const fx={view,anchor,upright:true,art:retreat?'retreat':stage,update(ms){
    age+=ms;
    if(!enabled(game,opts)||phases.get(boss)!==next||!death&&(boss.dead||boss.removed))return true;
    if(!death){
      anchor.x=boss.x;anchor.y=boss.y;
      if(boss.hiddenUntil>game.time){view.clear();return false}
    }
    const t=age/(death?1050:awaken?780:1320);
    if(t>=1&&!awaken)return true;
    view.clear();
    if(retreat){
      view.alpha=1-t*t;
      for(let i=0;i<7;i++){
        const drift=t*radius*(.9+i*.14);
        view.circle(-drift+i*5,-8-i*4-t*24,5+t*11);fill(view,0xeee2ca,.5);
      }
      glyph(view,'coin',-t*radius,-height*.65-116*t*(1-t),13,t,base);
      return false;
    }
    if(death){
      // Shards are anchored to the last position and continue after entity removal.
      const spread=1-(1-t)**3;
      view.alpha=1-t*t;
      view.ellipse(0,-4,radius*spread*1.32,radius*spread*.48);stroke(view,base,3*(1-t),.8);
      for(let i=0;i<count;i++){
        const a=tau*i/count,r=radius*spread*(.56+(i%4)*.23);
        const x=Math.cos(a)*r,y=Math.sin(a)*r*.59-height*.46-137*t+142*t*t;
        diamond(view,x,y,(1-t)*(5+i%6),a+t*3);fill(view,i%2?base:0xfff9cf);
      }
      flare(view,0,-height*.45,53*(1-t)**3,0xfff9df);
      return false;
    }
    const pulse=Math.sin(Math.min(1,t)*Math.PI);
    const spread=Math.min(1,t*2);
    const y=-height-28-(1-spread)*38;
    view.alpha=awaken?Math.min(1,t*6):Math.min(1,t*5,(1-t)*3);
    if(t<1){
      const r=radius*(awaken?.5+t*.95:1.22-t*.52);
      for(let i=0;i<count;i++){
        const a=i*tau/count+t*(awaken?1.6:-.67);
        const x=r*Math.cos(a),h=r*.39*Math.sin(a);
        diamond(view,x,h-4,4+5*pulse,a);fill(view,i%2?base:0xfff1bb,.88*pulse);
        if(i%2===0){view.moveTo(x,h).lineTo(x+5,h-height*pulse*.9);stroke(view,base,3,.24*pulse)}
      }
      glyph(view,shape,0,y,14+9*pulse,t,base);
    }
    // Retain two small swept wings at the shoulders during phase two.
    if(awaken){
      const wave=Math.sin(age*.004),size=spread*(1+.22*pulse+.05*wave);
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=side*(radius*.35+3*i),y=-height*(.68-.09*i);
        const tip=x+side*size*(41-i*8),up=y-size*(34-i*9+wave*4);
        view.moveTo(x,y).lineTo(tip,up).lineTo(tip-side*10,up+18).lineTo(x,y+6).closePath();
        fill(view,i===1?base:color,.68);
        view.moveTo(x,y).lineTo(tip,up);stroke(view,0xfff2b8,1.4,.92);
      }
    }
    return false;
  }};
  game.addFx(fx);return fx;
}
export function watchMvp(game,Graphics,opts){
  for(const boss of game.bosses){
    if(boss.def.boss!=='mvp'||boss.dead||boss.removed||boss.hp<=0||boss.hiddenUntil>game.time)continue;
    if(boss.tierFury||boss.hp<=boss.maxHp/2)mvpArt(game,boss,'awaken',Graphics,opts);
  }
}
