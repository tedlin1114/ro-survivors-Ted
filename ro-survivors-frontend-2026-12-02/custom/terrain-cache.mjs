// Keep service worker shell files, ordinary maps and saves untouched.
export async function terrainEntries(storage, base) {
  const root=new URL('assets/maps_hd/',base).href;
  const entries=[];
  for(const name of await storage.keys()){
    if(!name.startsWith('ro-assets-'))continue;
    const cache=await storage.open(name);
    for(const req of await cache.keys()){
      if(req.url.startsWith(root)&&new URL(req.url).pathname.endsWith('.webp'))
        entries.push({cache,req});
    }
  }
  return entries;
}

export async function manageTerrainCache(button) {
  const status=document.getElementById('terrain-status');
  if(!globalThis.caches||!navigator.serviceWorker?.controller){
    status.textContent='此連線尚未啟用離線快取。正式版請以 HTTPS 開啟。';
    return;
  }
  button.disabled=true;
  status.textContent='正在檢查已下載貼圖…';
  try{
    const entries=await terrainEntries(caches,document.baseURI);
    if(!entries.length){status.textContent='目前沒有已快取的高清貼圖。';return}
    const atlases=entries.filter(({req})=>req.url.includes('/atlas-4k.webp')).length;
    status.textContent='已快取 '+entries.length+' 張貼圖，含 '+atlases+' 張極致專用地形。';
    if(!button.isConnected||!confirm(status.textContent+'\n清除後，進入對應地圖會重新下載。確定清除？'))return;
    let removed=0;
    for(const {cache,req} of entries)if(await cache.delete(req))removed++;
    status.textContent='已清除 '+removed+' 張高清貼圖，使用中的場景不受影響。';
  }catch{status.textContent='無法管理快取，請確認瀏覽器儲存權限。'}
  finally{button.disabled=false}
}
