/* The petal library: B's threads (also shown on petals.html).
   A family is a public rule: a petal shape + a colour + a word list in English and Chinese.
   Words are matched as written; nothing is inferred. A word with no family gets a plain oval whose
   colour comes from the word itself, so it stays the same everywhere and claims no meaning. */
(() => {
  /* id is the stored enum and never changes with language; the 8 existing ones keep their shape and colour. */
  const FAMILIES = [
    { id: 'Water', zh: '水', en: 'Water', shape: 'drop', c: '#4c8fe0', is: 'now',
      words: ['water', 'sea', 'ocean', 'tide', 'pool', 'rain', 'wet', 'boat', 'beach', 'underwater', 'swim', 'river', 'lake', 'wave', 'flood'],
      zhw: ['海水', '大海', '海边', '海浪', '潮水', '下雨', '雨水', '游泳', '河', '湖', '洪水', '船', '沙滩', '泳池', '水里', '水中', '积水'] },
    { id: 'Rooms', zh: '房间与地点', en: 'Rooms & places', shape: 'square', c: '#8f6cf0', is: 'now',
      words: ['house', 'room', 'apartment', 'home', 'hotel', 'lobby', 'library', 'lighthouse', 'hallway', 'basement', 'attic', 'kitchen'],
      zhw: ['房子', '房间', '家里', '公寓', '酒店', '旅馆', '大厅', '图书馆', '走廊', '地下室', '阁楼', '厨房', '灯塔'] },
    { id: 'Doors', zh: '门与通道', en: 'Doors & passages', shape: 'arch', c: '#e7a23b', is: 'now',
      words: ['door', 'elevator', 'window', 'gate', 'stairs', 'staircase', 'corridor'],
      zhw: ['门口', '大门', '房门', '一扇门', '开门', '关门', '电梯', '窗户', '窗外', '楼梯'] },
    { id: 'School', zh: '学校', en: 'School', shape: 'leaf', c: '#2fa585', is: 'now',
      words: ['school', 'exam', 'teacher', 'class', 'homework', 'test', 'classroom'],
      zhw: ['学校', '考试', '老师', '上课', '教室', '作业', '同学'] },
    { id: 'Travel', zh: '出行', en: 'Travel', shape: 'fan', c: '#ff7f66', is: 'now',
      words: ['train', 'bus', 'boat', 'station', 'carriage', 'road', 'car', 'plane', 'airport', 'ticket'],
      zhw: ['火车', '公交', '地铁', '车站', '车厢', '马路', '开车', '汽车', '飞机', '机场', '车票'] },
    { id: 'Family', zh: '家人与熟人', en: 'Family & people', shape: 'heart', c: '#f08bb8', is: 'now',
      words: ['mom', 'mother', 'dad', 'father', 'brother', 'sister', 'grandmother', 'grandfather', 'grandma', 'grandpa', 'friend'],
      zhw: ['妈妈', '母亲', '爸爸', '父亲', '哥哥', '弟弟', '姐姐', '妹妹', '奶奶', '外婆', '爷爷', '外公', '家人', '朋友'] },
    { id: 'Flight', zh: '飞', en: 'Flight', shape: 'blade', c: '#5cbde6', is: 'now',
      words: ['flying', 'fly', 'flew', 'float', 'floating'],
      zhw: ['飞起来', '在飞', '飞翔', '飘起来', '漂浮', '浮在空中'] },
    { id: 'Animals', zh: '动物', en: 'Animals', shape: 'dot', c: '#b9825a', is: 'now',
      words: ['cat', 'dog', 'bird', 'fish', 'horse', 'snake', 'animal'],
      zhw: ['猫', '狗', '鸟', '鱼', '一匹马', '马儿', '蛇', '动物'] },

    { id: 'Falling', zh: '坠落', en: 'Falling', shape: 'hook', c: '#6f7fc0', is: 'new',
      words: ['fall', 'falling', 'fell', 'cliff', 'drop', 'dropped'],
      zhw: ['掉下', '往下掉', '坠落', '摔', '跌', '悬崖', '失重'] },
    { id: 'Chase', zh: '追赶', en: 'Chase', shape: 'chevron', c: '#d4543f', is: 'new',
      words: ['chase', 'chased', 'chasing', 'run', 'running', 'escape', 'hide', 'hiding'],
      zhw: ['追赶', '被追', '追我', '逃跑', '逃走', '躲起来', '躲'] },
    { id: 'Body', zh: '身体', en: 'Body', shape: 'tooth', c: '#e3a27c', is: 'new',
      words: ['teeth', 'tooth', 'hair', 'hands', 'body', 'blood', 'naked'],
      zhw: ['牙齿', '掉牙', '头发', '双手', '身体', '流血', '光着身子'] },
    { id: 'Nature', zh: '自然', en: 'Nature', shape: 'sprig', c: '#6f9a3a', is: 'new',
      words: ['tree', 'forest', 'flower', 'garden', 'mountain', 'grass', 'field'],
      zhw: ['树', '森林', '花朵', '开花', '花园', '山上', '大山', '草地', '田野'] },
    { id: 'Light', zh: '光与火', en: 'Light & fire', shape: 'ray', c: '#f5b82e', is: 'new',
      words: ['fire', 'light', 'sun', 'sunlight', 'burning', 'candle', 'lamp', 'bright'],
      zhw: ['着火', '火焰', '大火', '阳光', '太阳', '蜡烛', '灯光', '亮光', '发光'] },
    { id: 'Night', zh: '夜', en: 'Night', shape: 'crescent', c: '#3f3b8c', is: 'new',
      words: ['night', 'dark', 'darkness', 'moon', 'star', 'midnight'],
      zhw: ['夜里', '晚上', '黑暗', '漆黑', '月亮', '星星', '半夜'] },
    { id: 'Objects', zh: '物品', en: 'Objects', shape: 'diamond', c: '#5f8190', is: 'new',
      words: ['phone', 'key', 'keys', 'bag', 'wallet', 'money', 'ring', 'letter'],
      zhw: ['手机', '钥匙', '背包', '书包', '钱包', '戒指', '一封信'] },
    { id: 'Goodbyes', zh: '告别', en: 'Goodbyes', shape: 'hollow', c: '#8a7f99', is: 'new',
      words: ['death', 'died', 'dead', 'funeral', 'goodbye', 'grave'],
      zhw: ['去世', '死了', '葬礼', '告别', '墓地', '坟'] }
  ];
  const BY = Object.fromEntries(FAMILIES.map(x => [x.id, x]));

  /* Words with no family: a plain oval, coloured from the word, from a quiet palette. */
  const OTHER_COLOURS = ['#a99ab8', '#9fb0a4', '#c4a89a', '#9aa9c2', '#b9a77f', '#b493a8'];
  const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const other = word => ({ id: 'Other', zh: '其他', en: 'Other', shape: 'oval', c: OTHER_COLOURS[hash(word.trim().toLowerCase()) % OTHER_COLOURS.length], is: 'other' });

  /* A tag's type (11.14: person / place) is the next rule after the word lists. */
  const BY_TYPE = { person: 'Family', place: 'Rooms' };

  const isZh = s => /[㐀-鿿]/.test(s);
  /* English forms: as written, then without a plural or verb ending. */
  const forms = w => [w, w.replace(/'s$/, ''), w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ed$/, ''), w.replace(/ing$/, '')];

  /* One word: which rule decides its petal. user = { word: familyId } kept by the person. */
  function resolve(raw, { type = '', user = {} } = {}) {
    const word = raw.trim(), key = word.toLowerCase();
    if (!word) return null;
    if (user[key] && BY[user[key]]) return { fam: BY[user[key]], step: 1 };
    const hit = FAMILIES.find(x => isZh(word) ? x.zhw.includes(word) : forms(key).some(v => x.words.includes(v)));
    if (hit) return { fam: hit, step: 2 };
    if (BY_TYPE[type]) return { fam: BY[BY_TYPE[type]], step: 3 };
    return { fam: other(word), step: 5 };
  }

  /* A whole dream: English by whole words, Chinese by the listed phrases. Returns { id: [words] },
     families in the order they first appear in the text (so ties go to what came first). */
  function hitsOf(text) {
    text = text || ''; const lower = text.toLowerCase(), found = [];
    const tokens = [...new Set(lower.match(/[a-z']+/g) || [])];
    for (const x of FAMILIES) {
      /* Each word of the dream counts once, shown as written ("falling", not also "fall"). */
      const en = tokens.filter(t => forms(t).some(v => x.words.includes(v))), zh = x.zhw.filter(w => text.includes(w));
      if (!en.length && !zh.length) continue;
      const at = Math.min(...en.map(t => lower.search(new RegExp(`(^|[^a-z'])${t}($|[^a-z'])`))).filter(i => i >= 0), ...zh.map(w => text.indexOf(w)));
      found.push([x.id, [...en, ...zh], at]);
    }
    return Object.fromEntries(found.sort((a, b) => a[2] - b[2]).map(([id, h]) => [id, h]));
  }

  /* One shared key per meaning, so a Chinese dream and an English dream about the same thing can be compared.
     Each Chinese library word maps to an English key; English variants (mother, fell) map to one form too.
     A word with no entry here is its own key. */
  const SAME = {
    '海水': 'water', '水里': 'water', '水中': 'water', '积水': 'water', '大海': 'sea', 'ocean': 'sea', '海边': 'beach', '沙滩': 'beach',
    '海浪': 'wave', '潮水': 'tide', '下雨': 'rain', '雨水': 'rain', '游泳': 'swim', '河': 'river', '湖': 'lake', '洪水': 'flood', '船': 'boat', '泳池': 'pool',
    '房子': 'house', '房间': 'room', '家里': 'home', '公寓': 'apartment', '酒店': 'hotel', '旅馆': 'hotel', '大厅': 'lobby', '图书馆': 'library',
    '走廊': 'hallway', 'corridor': 'hallway', '地下室': 'basement', '阁楼': 'attic', '厨房': 'kitchen', '灯塔': 'lighthouse',
    '门口': 'door', '大门': 'door', '房门': 'door', '一扇门': 'door', '开门': 'door', '关门': 'door', '电梯': 'elevator', '窗户': 'window', '窗外': 'window',
    '楼梯': 'stairs', 'staircase': 'stairs',
    '学校': 'school', '考试': 'exam', '老师': 'teacher', '上课': 'class', '教室': 'classroom', '作业': 'homework',
    '火车': 'train', '公交': 'bus', '车站': 'station', '车厢': 'carriage', '马路': 'road', '开车': 'car', '汽车': 'car', '飞机': 'plane', '机场': 'airport', '车票': 'ticket',
    '妈妈': 'mom', '母亲': 'mom', 'mother': 'mom', '爸爸': 'dad', '父亲': 'dad', 'father': 'dad', '哥哥': 'brother', '弟弟': 'brother', '姐姐': 'sister', '妹妹': 'sister',
    '奶奶': 'grandma', '外婆': 'grandma', 'grandmother': 'grandma', '爷爷': 'grandpa', '外公': 'grandpa', 'grandfather': 'grandpa', '朋友': 'friend',
    '飞起来': 'fly', '在飞': 'fly', '飞翔': 'fly', 'flying': 'fly', 'flew': 'fly', '飘起来': 'float', '漂浮': 'float', '浮在空中': 'float', 'floating': 'float',
    '猫': 'cat', '狗': 'dog', '鸟': 'bird', '鱼': 'fish', '一匹马': 'horse', '马儿': 'horse', '蛇': 'snake', '动物': 'animal',
    '掉下': 'fall', '往下掉': 'fall', '坠落': 'fall', '摔': 'fall', '跌': 'fall', '失重': 'fall', 'falling': 'fall', 'fell': 'fall', 'drop': 'fall', 'dropped': 'fall', '悬崖': 'cliff',
    '追赶': 'chase', '被追': 'chase', '追我': 'chase', 'chased': 'chase', 'chasing': 'chase', '逃跑': 'escape', '逃走': 'escape', 'running': 'run',
    '躲起来': 'hide', '躲': 'hide', 'hiding': 'hide',
    '牙齿': 'teeth', '掉牙': 'teeth', 'tooth': 'teeth', '头发': 'hair', '双手': 'hands', '身体': 'body', '流血': 'blood', '光着身子': 'naked',
    '树': 'tree', '森林': 'forest', '花朵': 'flower', '开花': 'flower', '花园': 'garden', '山上': 'mountain', '大山': 'mountain', '草地': 'grass', '田野': 'field',
    '着火': 'fire', '火焰': 'fire', '大火': 'fire', 'burning': 'fire', '阳光': 'sun', '太阳': 'sun', 'sunlight': 'sun', '蜡烛': 'candle', '灯光': 'lamp',
    '亮光': 'light', '发光': 'light', 'bright': 'light',
    '夜里': 'night', '晚上': 'night', '黑暗': 'dark', '漆黑': 'dark', 'darkness': 'dark', '月亮': 'moon', '星星': 'star', '半夜': 'midnight',
    '手机': 'phone', '钥匙': 'key', 'keys': 'key', '背包': 'bag', '书包': 'bag', '钱包': 'wallet', '戒指': 'ring', '一封信': 'letter',
    '去世': 'death', '死了': 'death', 'died': 'death', 'dead': 'death', '葬礼': 'funeral', '告别': 'goodbye', '墓地': 'grave', '坟': 'grave'
  };
  const sameKey = w => SAME[w] || w;
  /* How a key is shown: in Chinese, the first Chinese word with that meaning; otherwise the key itself. */
  const ZH_OF = {}; for (const [w, k] of Object.entries(SAME)) if (/[\u3400-\u9fff]/.test(w) && !ZH_OF[k]) ZH_OF[k] = w;
  Object.assign(ZH_OF, { water: '水', door: '门', fly: '飞', float: '漂浮', fall: '坠落', horse: '马', mountain: '山', fire: '火', light: '光',
    sun: '太阳', lamp: '灯', night: '夜晚', death: '死亡', letter: '信', car: '汽车' });
  const showKey = (k, zh) => zh && ZH_OF[k] || k;

  /* The library meanings a dream mentions, as shared keys ("hotels", "旅馆" → "hotel"), for comparing dreams. */
  function baseWords(text) {
    text = text || ''; const tokens = [...new Set(text.toLowerCase().match(/[a-z']+/g) || [])].map(forms), out = new Set();
    for (const x of FAMILIES) {
      for (const w of x.words) if (tokens.some(f => f.includes(w))) out.add(sameKey(w));
      for (const w of x.zhw) if (text.includes(w)) out.add(sameKey(w));
    }
    return out;
  }

  /* Step 1: your own choices ("piano → Objects"), kept in this browser only, under B's own key. */
  const KEY = 'dreamstragm-b.petals.v1';
  let mine = {};
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); if (v && typeof v === 'object') mine = Object.fromEntries(Object.entries(v).filter(([, id]) => BY[id])); } catch {}
  const yours = () => ({ ...mine });
  function fileUnder(word, id) {
    const k = word.trim().toLowerCase(); if (!k) return;
    if (BY[id]) mine[k] = id; else delete mine[k];
    try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {}
  }
  function forget() { mine = {}; try { localStorage.removeItem(KEY); } catch {} }
  /* A tag you added: its family id, or the word itself when it falls through to Other. */
  const keyFor = (name, type) => { const r = resolve(name, { type, user: mine }); return r ? (r.fam.is === 'other' ? name : r.fam.id) : ''; };

  window.PetalLibrary = { FAMILIES, BY, BY_TYPE, other, resolve, hitsOf, baseWords, showKey, yours, fileUnder, forget, keyFor };

  /* In B the library replaces demo.js's 8 keyword themes (demo.js itself is shared with A and C and stays as it is). */
  if (window.DS) {
    DS.THEMES = Object.fromEntries(FAMILIES.map(x => [x.id, [...x.words, ...x.zhw]]));
    DS.themeHits = hitsOf;
    DS.themes = text => Object.keys(hitsOf(text));
    /* Word count that also works for Chinese (no spaces): about 2 characters make 1 word. */
    DS.words = t => { const s = String(t || ''), cjk = (s.match(/[\u3400-\u9fff]/g) || []).length;
      /* Text without Chinese counts exactly as before (runs of non-spaces), so English imprints do not change. */
      return (s.replace(/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/g, ' ').match(/\S+/g) || []).length + Math.round(cjk / 2); };
  }
})();
