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

  /* The library words a dream mentions, in their listed form ("hotels" → "hotel"), for comparing dreams. */
  function baseWords(text) {
    text = text || ''; const tokens = [...new Set(text.toLowerCase().match(/[a-z']+/g) || [])].map(forms), out = new Set();
    for (const x of FAMILIES) {
      for (const w of x.words) if (tokens.some(f => f.includes(w))) out.add(w);
      for (const w of x.zhw) if (text.includes(w)) out.add(w);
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

  window.PetalLibrary = { FAMILIES, BY, BY_TYPE, other, resolve, hitsOf, baseWords, yours, fileUnder, forget, keyFor };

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
