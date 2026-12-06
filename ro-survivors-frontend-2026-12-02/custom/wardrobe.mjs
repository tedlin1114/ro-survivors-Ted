// Local visual trial. The selection is independent of character and cloud saves.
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
const allowed = () => isLocalDeveloper(location.hostname);

function choices(character, original) {
  const group = original.endsWith('_peco') ? mounted : groups.find(group => Object.hasOwn(group, character.job));
  const options = new Map([['original', '目前職業外觀']]);
  for (const [id, label] of Object.entries(group ?? {})) options.set(id, label);
  for (let dye = 0; dye < (original === 'high_priest' ? 1 : 4); dye++) options.set(`dye:${dye}`, `目前服裝・配色 ${dye + 1}`);
  return options;
}

function selected(character, options) {
  try {
    const value = localStorage.getItem(`${key}.${character.id}`);
    if (options.has(value)) return value;
  } catch {}
  return 'original';
}

export const Wardrobe = {
  visual(character, original) {
    if (!allowed()) return [original, character.look];
    const choice = selected(character, choices(character, original));
    if (choice.startsWith('dye:')) {
      return [original, { ...character.look, cloth: Number(choice.slice(4)) }];
    }
    return [choice === 'original' ? original : choice, character.look];
  },

  mount(character, original, { apply, previewPose }) {
    const slot = document.getElementById('cp-wardrobe');
    slot.replaceChildren();
    slot.hidden = !allowed();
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
        localStorage.setItem(`${key}.${character.id}`, outfit.value);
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
