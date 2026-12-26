export const dungeons=['黑暗之王','深淵湖・簡單','深淵湖・標準','深淵湖・困難','深淵湖・噩夢'];
export const readyToStart=(team,captain=team[0]?.id)=>team.some(p=>p.id===captain)&&team.every(p=>p.id===captain||p.ready===true);
export function nextCaptain(team,old,online){
 return team.find(p=>p.id!==old&&!p.left&&online(p.id))?.id;
}
export function outranks(term,id,current,leader){
 return Number.isSafeInteger(term)&&term>=0&&(!leader||term>current||term===current&&id<=leader);
}
export function sortRooms(entries){
 return entries.filter(r=>r.seats>=1&&r.seats<5&&dungeons[r.difficulty+1]&&/^[a-f0-9]{12}$/.test(r.code))
  .sort((a,b)=>b.seats-a.seats);
}
export function partyBrowser(stage,client,launch){
 const bar=document.createElement('div'),list=document.createElement('div');
 bar.className='ted-prog-tabs';
 const filter=document.createElement('select');
 filter.setAttribute('aria-label','選擇副本');
 filter.add(new Option('全部副本','all'));
 dungeons.forEach((name,i)=>filter.add(new Option(name,i-1)));
 function button(text,click){
  const b=document.createElement('button');
  b.className='ro-btn small';b.textContent=text;b.onclick=click;return b;
 }
 const quick=button('快速加入',()=>search(true));
 const refresh=button('重新整理',()=>search(false));
 const create=button('前往編隊',()=>launch(Number(filter.value),'',false));
 bar.append(filter,quick,refresh,create);
 const title=document.createElement('b'),hint=document.createElement('p');
 title.textContent='組隊大廳 ・ 公開招募';
 hint.textContent='快速加入優先選人數較多的隊伍。指定副本後可前往編隊、開房或輸入私人房號。';
 stage.replaceChildren(title,hint,bar,list);
 filter.onchange=()=>search(false);
 async function search(auto){
  const modes=filter.value==='all'?[-1,0,1,2,3]:[Number(filter.value)];
  filter.disabled=quick.disabled=refresh.disabled=true;
  create.disabled=modes.length>1;
  list.textContent='正在尋找隊伍…';
  try{
   const data=await Promise.allSettled(modes.map(p_mode=>client.rpc('expedition_room',{p_action:'list',p_code:'',p_mode,p_size:1})));
   if(!list.isConnected)return;
   const entries=sortRooms(data.flatMap(r=>r.value||[]));
   const join=r=>launch(r.difficulty,r.code,true);
   if(auto&&entries.length)return join(entries[0]);
   const failed=data.filter(r=>r.status==='rejected').length;
   list.textContent=failed===modes.length?'無法讀取公開隊伍。仍可指定副本，使用私人房號組隊。':
    failed?'部分副本無法查詢，請稍後重試。':entries.length?'':'目前沒有公開隊伍。';
   for(const r of entries){
    const row=document.createElement('div'),name=document.createElement('span');
    row.className='ted-social-row';name.className='ted-social-main';
    name.textContent=dungeons[r.difficulty+1]+' · '+r.captain+' · '+r.seats+'/5';
    row.append(name,button('加入',()=>join(r)));list.append(row);
   }
  }finally{filter.disabled=quick.disabled=refresh.disabled=false}
 }
 void search(false);
}
