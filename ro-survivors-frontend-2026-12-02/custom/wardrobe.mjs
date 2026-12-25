// Legacy local choices are used until a character saves an account style.
import { isLocalDeveloper } from './quality-of-life-core.mjs';

const key = 'ro-survivors-ted.mage-wardrobe';
const groups = [
  { swordsman: '劍士裝', knight: '騎士甲', crusader: '十字軍甲', paladin: '聖殿十字軍甲' },
  { mage: '原版法師袍', wizard: '巫師袍', sage: '賢者袍', professor: '智者袍' },
  { archer: '弓箭手裝', hunter: '獵人裝', bard: '詩人／舞孃裝', sniper: '神射手裝' },
  { acolyte: '服事袍', priest: '祭司袍', monk: '武僧裝', high_priest: '神官袍' },
  { thief: '盜賊裝', assassin: '刺客裝', rogue: '流氓裝' },
  { merchant: '商人裝', blacksmith: '鐵匠裝', alchemist: '鍊金術師裝' },
  { taekwon: '跆拳裝', star_gladiator: '拳聖裝', soul_linker: '悟靈士裝' },
  { ninja: '忍者裝' },
  { gunslinger: '神槍手裝' },
];
const mounted = { knight_peco: '騎士騎乘裝', crusader_peco: '十字軍騎乘裝' };
const poses = new Map([['idle', '待機'], ['walk', '移動'], ['cast', '施法'], ['attack', '攻擊'], ['hurt', '受擊']]);


function choices(character, original) {
  const group = original.endsWith('_peco') ? mounted : groups.find(group => Object.hasOwn(group, character.job));
  const options = new Map([['original', '目前職業外觀']]);
  for (const [id, label] of Object.entries(group ?? {})) options.set(id, label);
  for (let dye = 0; dye < (original === 'high_priest' ? 1 : 4); dye++) options.set(`dye:${dye}`, `目前服裝・配色 ${dye + 1}`);
  return options;
}

function selected(character, options) {
  try {
    const value = Wardrobe.readStyle?.(character.id) ?? (isLocalDeveloper(location.hostname) ? localStorage.getItem(`${key}.${character.id}`) : null);
    if (options.has(value)) return value;
  } catch {}
  return 'original';
}

export const Wardrobe = {
  visual(character, original) {

    const choice = selected(character, choices(character, original));
    if (choice.startsWith('dye:')) {
      return [original, { ...character.look, cloth: Number(choice.slice(4)) }];
    }
    return [choice === 'original' ? original : choice, character.look];
  },

  mount(character, original, { apply, previewPose, saveStyle, collection }) {
    const slot = document.getElementById('cp-wardrobe');
    slot.replaceChildren();
    slot.hidden = false;
    if (slot.hidden) return;

    function picker(label, choices, value) {
      const wrapper = document.createElement('label');
      const select = document.createElement('select');
      select.className = 'ro-btn small';
      for (const [id, name] of choices) select.add(new Option(name, id));
      select.value = value;
      wrapper.append(label, ' ', select);
      slot.append(wrapper, ' ');
      return select;
    }

    const outfits = choices(character, original);
    const album = document.createElement('button');
    album.textContent = '時裝設計師 ・ 收藏';
    album.onclick = () => openAlbum(collection);
    slot.append(album);
    const outfit = picker('角色服裝', outfits, selected(character, outfits));
    const pose = picker('預覽動作', poses, 'idle');
    const note = document.createElement('small');
    note.setAttribute('role', 'status');
    note.textContent = '只變更外觀。點擊角色可旋轉。';
    slot.append(note);
    pose.onchange = () => previewPose(pose.value);
    outfit.onchange = async () => {
      outfit.disabled = true;
      try {
        saveStyle(outfit.value);
        await apply();
        note.textContent = `已套用：${outfits.get(outfit.value)}。`;
      } catch {
        note.textContent = '換裝失敗，請重新選擇。';
      } finally {
        outfit.disabled = false;
      }
    };
  },
};

function openAlbum(collection) {
  const dialog = document.createElement('dialog');
  dialog.id = 'album';
  dialog.onclose = () => dialog.remove();
  dialog.onkeydown = event => event.stopPropagation();
  function render() {
    const data = collection();
    dialog.innerHTML = '<header>收藏圖鑑<button>返回試衣間</button></header><section></section>';
    dialog.querySelector('button').onclick = () => dialog.close();
    const content = dialog.querySelector('section');
    const evolve = document.createElement('button');
    evolve.textContent = data.evolved ? '已獲得愛麗莎' : '進化愛麗莎 ・ 愛麗絲親密度 ' + (data.intimacy ?? 0) + ' / 910';
    evolve.disabled = data.evolved || !(data.intimacy >= 910);
    evolve.onclick = () => {
      if (data.evolve() && collection().evolved) render();
      else evolve.textContent = '進化失敗，請檢查親密度或存檔';
    };
    content.append(evolve, document.createElement('p'));
    content.lastChild.textContent = '保留愛麗絲，愛麗莎初始親密度 250。忠誠時護甲 +2、減傷 2%、技能與肉類治療 +6%。';
    for (const [title, list] of [['寵物', data.pets], ['節慶頭飾', data.hats]]) {
      const owned = x => x.owned ?? (x.value != null);
      const heading = document.createElement('h3');
      heading.textContent = title + '　' + list.filter(owned).length + ' / ' + list.length;
      const grid = document.createElement('div');
      for (const item of list) {
        const tile = document.createElement('span');
        if (!owned(item)) tile.className = 'locked';
        tile.textContent = (owned(item) ? '✓ ' : '◇ ') + item.name + (item.value == null ? '' : ' ' + item.value);
        if (item.image) {
          const image = new Image();
          image.src = item.image;
          tile.prepend(image);
        }
        grid.append(tile);
      }
      content.append(heading, grid);
    }
  }
  render();
  document.body.append(dialog);
  dialog.showModal();
}
