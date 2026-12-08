// «Клумба к празднику» — игра из набора №8 (pipeline-game/sets.md): bloom-at-once (ядро), birthmark-vine
// (побеги), measured-thrill (осыпание). Договор модуля — pipeline-game/kit/rules.js. Общая величина — лепестки
// бутона: сколько их и какого цвета крайний.
// Уровень: map — клетки клумбы: . пусто, буква — бутон (её описание в buds). buds[буква] = { q: очередь цветов
// лепестков (буквы r y v w), n: сколько лепестков уже есть (не меньше 1), want: цвет ленточки, kid: буква
// бутона-ребёнка (необязательно) }. Ребёнок до рождения — пустое место с пунктиром; он появляется на ход позже
// того, как раскрыт родитель, с первым лепестком цвета края родителя, дальше — по своей очереди q.
(function (root) {
  const NODE = typeof module !== 'undefined' && module.exports;
  const LEVELS = NODE ? require('./levels.js') : root.LEVELS;

  const MECHANICS = [
    { id: 'bloom', name: 'Расцвет', role: 'ядро', name_en: 'Bloom',
      rule: 'Каждый ход все бутоны прибавляют по лепестку — следующему из своей очереди. Коснитесь бутона — он раскроется как есть и больше не растёт; пропустить ход нельзя. У каждого цветка крайний лепесток должен быть цвета его ленточки.',
      rule_en: 'Every move all buds grow one petal — the next in their queue. Tap a bud and it opens as it is and stops growing; you cannot skip a move. Each flower must end with its outer petal matching its ribbon.' },
    { id: 'kids', name: 'Побеги', role: 'необратимый ход', name_en: 'Shoots',
      rule: 'У раскрытого цветка на следующий ход появляется бутон-побег на отмеченном месте. Первый лепесток побега — цвета края родителя.',
      rule_en: 'On the move after a flower opens, a new bud sprouts at the marked spot. Its first petal has the colour of the parent\'s outer petal.' },
    { id: 'shed', name: 'Осыпание', role: 'закон мира', name_en: 'Shedding',
      rule: 'Бутон, у которого кончилась очередь, осыпается: по лепестку каждому соседнему бутону, а сам начинает с первого лепестка.',
      rule_en: 'A bud that runs out of queue sheds: one petal to each bud next to it, and it starts again from its first petal.' },
  ];
  const on = (S, m) => !S.off.includes(m);
  const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  // Бутон: id, клетка, q — очередь, n — лепестков сейчас, open, want, born (есть ли на поле), kid, head — унаследованный первый лепесток.
  function init(level, off = []) {
    const h = level.map.length, w = level.map[0].length, buds = [], kids = new Set(Object.values(level.buds).map(b => b.kid).filter(Boolean));
    level.map.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; const d = level.buds[ch];
      const child = kids.has(ch) && !off.includes('kids');
      if (kids.has(ch) && off.includes('kids')) return;                     // без побегов детей на клумбе нет
      buds.push({ id: ch, x, y, q: d.q, n: child ? 0 : d.n, open: false, want: d.want, born: !child, kid: off.includes('kids') ? null : d.kid || null, head: '', due: 0 }); }));
    return { level, off, w, h, buds, events: [] };
  }
  const seq = b => b.head + b.q;                                             // полная очередь лепестков бутона
  const edge = b => seq(b)[b.n - 1];
  const petals = b => [...seq(b).slice(0, b.n)];
  const won = S => S.buds.every(b => b.born && b.open && edge(b) === b.want);
  const allOpen = S => S.buds.every(b => b.born && b.open);
  function legal(S) { return allOpen(S) ? [] : S.buds.filter(b => b.born && !b.open).map(b => 'o' + b.id); }
  const near = (S, b) => S.buds.filter(o => o.born && !o.open && o !== b && NB.some(([dx, dy]) => o.x === b.x + dx && o.y === b.y + dy));
  // Ход и шаг мира: 1) бутон раскрывается; 2) рождаются побеги цветов, раскрытых прошлым ходом; 3) остальные
  // бутоны прибавляют по лепестку; 4) бутон, которому не хватило очереди, осыпается на соседей и начинает сначала.
  function apply(S, move) {
    const N = { ...S, buds: S.buds.map(b => ({ ...b })), events: [] }, id = move.slice(1), me = N.buds.find(b => b.id === id);
    me.open = true; if (me.kid) { const k = N.buds.find(b => b.id === me.kid); k.due = 2; k.head = edge(me); }
    const fresh = [];
    for (const b of N.buds) if (!b.born && b.due > 0 && --b.due === 0) { b.born = true; b.n = 1; fresh.push(b); N.events.push('Появился побег.'); }
    const grow = b => { if (b.n < seq(b).length) { b.n++; return; }
      if (on(N, 'shed')) { b.n = 1; N.events.push('Бутон осыпался на соседей.'); for (const o of near(N, b)) if (!fresh.includes(o)) grow(o); } };
    for (const b of N.buds.filter(x => x.born && !x.open && !fresh.includes(x))) grow(b);
    return N;
  }
  const over = S => allOpen(S);
  const key = S => S.buds.map(b => b.id + (b.born ? (b.open ? 'O' : 'b') + b.n : '-' + b.due) + b.head).join('|');
  const why = () => 'Все цветы раскрыты, но у кого-то край не того цвета, что ленточка.';
  const why_en = () => 'All flowers are open, but some outer petal does not match its ribbon.';
  const score = S => S.buds.filter(b => b.born && b.open && edge(b) === b.want).length;
  function render(S) {
    const rows = S.level.map.map(r => [...r]);
    const lines = S.buds.map(b => `${b.id}: ${!b.born ? 'ещё не родился' : (b.open ? 'раскрыт ' : 'бутон ') + petals(b).join('') + (b.open ? '' : ' дальше ' + seq(b).slice(b.n))}, ленточка ${b.want}${b.kid ? ', побег ' + b.kid : ''}`);
    return rows.map(r => r.join('')).join('\n') + '\n' + lines.join('\n') + '\nr красный · y жёлтый · v фиолетовый · w белый; последний из лепестков — крайний';
  }
  const HEX = { r: '#e4577a', y: '#f2c938', v: '#8f6fd6', w: '#ffffff' }, EMO = { r: '🔴', y: '🟡', v: '🟣', w: '⚪' };
  function view(S) {
    const items = [], go = legal(S);
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) { const b = S.buds.find(o => o.x === x && o.y === y);
      if (!b) { items.push({ x, y, glyph: '', tone: 'wall' }); continue; }
      if (!b.born) { const p = S.buds.find(o => o.kid === b.id); items.push({ x, y, glyph: '·', label: p ? 'побег ' + p.id : '', fill: '#eef3e6', ring: '#9bbf86', flower: { petals: [], unborn: true, next: [b.head ? HEX[b.head] : '#c9c9c9'].concat([...b.q].map(c => HEX[c])), ribbon: HEX[b.want] } }); continue; }
      const ok = edge(b) === b.want, mv = go.includes('o' + b.id) ? 'o' + b.id : undefined;
      items.push({ x, y, glyph: (b.open ? '🌸' : '🌱') + petals(b).map(c => EMO[c]).join(''), label: 'лента ' + EMO[b.want], move: mv, tone: b.open ? (ok ? 'good' : 'warn') : 'go', fill: b.open ? (ok ? '#e4f1dc' : '#f6dedb') : '#f3f7ec',
        flower: { petals: petals(b).map(c => HEX[c]), open: b.open, next: b.open ? [] : [...seq(b).slice(b.n)].map(c => HEX[c]), ribbon: HEX[b.want], match: b.open && ok, bad: b.open && !ok, size: Math.max(5, seq(b).length) } }); }
    const links = S.buds.filter(b => b.kid).map(b => { const k = S.buds.find(o => o.id === b.kid); return { x1: b.x, y1: b.y, x2: k.x, y2: k.y, done: k.born }; });
    return { w: S.w, h: S.h, items, links, hud: [{ label: 'Цветов с верным краем', label_en: 'Flowers with the right edge', value: `${score(S)} из ${S.buds.length}`, value_en: `${score(S)} of ${S.buds.length}` }] };
  }
  const moveName = m => 'раскрыть ' + m.slice(1);
  const LEGEND = { ru: 'Обведённый лепесток — крайний. Кружки в углу клетки — какие лепестки придут дальше, первый слева — следующим ходом. Полоска под цветком — ленточка: такого цвета должен быть край. Пунктирная клетка — место будущего побега, зелёный пунктир ведёт к ней от родителя; серый кружок — лепесток, цвет которого решит родитель.',
    en: 'The outlined petal is the outer one. The circles in the corner show the petals to come, leftmost first. The strip under a flower is its ribbon: the outer petal must match it. A dashed cell is where a shoot will sprout, a dashed green line leads to it from its parent; a grey circle is the petal whose colour the parent will decide.' };
  const RULES = { NAME: 'Клумба к празднику', NAME_EN: 'Festive Flowerbed', QUESTION: 'Удерживает ли игрок очереди лепестков нескольких бутонов и меняют ли побеги и осыпание порядок раскрытия?',
    MECHANICS, levels: LEVELS, init, legal, apply, won, over, key, render, view, why, why_en, LEGEND, score, moveName };
  if (NODE) module.exports = RULES; else root.RULES = RULES;
})(typeof self !== 'undefined' ? self : this);
