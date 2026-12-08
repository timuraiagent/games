// «Батик» — игра из набора №6 (pipeline-game/sets.md): fashion-next-door (ядро), cellar-hoops (узелок),
// unmuffled-tape (соль). Договор модуля — pipeline-game/kit/rules.js. Общая величина — цвет клетки.
// Знаки карты уровня: a b c — клетка, которой по узору положен этот цвет; . — клетка, которая должна
// остаться белой; # — ткани нет; A B C — то же, что a b c, но на клетке лежит крупинка соли;
// 1 2 3 — клетка цвета a b c, окрашенная с самого начала: краска с неё пойдёт с первого хода.
(function (root) {
  const NODE = typeof module !== 'undefined' && module.exports;
  const LEVELS = NODE ? require('./levels.js') : root.LEVELS;

  const MECHANICS = [
    { id: 'dye', name: 'Краска', role: 'ядро', name_en: 'Dye',
      rule_en: 'Tap a clean cell — it takes the colour the pattern gives it. Every move the dye spreads to the clean cells next to it: a cell keeps the colour that reaches it first, and if two colours arrive together it stays clean. Finish the pattern and let no cell take the wrong colour.',
      rule: 'Коснитесь чистой клетки — она возьмёт цвет, положенный ей по узору. Каждый ход краска переходит на соседние чистые клетки: клетку получает цвет, который дошёл первым, а если два цвета дошли разом, она остаётся чистой. Соберите узор и не дайте ни одной клетке взять чужой цвет.' },
    { id: 'knot', name: 'Узелок', role: 'обязательство', name_en: 'Knot',
      rule_en: 'Tap a dyed cell that has a clean neighbour — a knot is tied on it. For two moves no dye leaves it, then it comes out in all directions.',
      rule: 'Коснитесь окрашенной клетки у чистого края — на ней затянется узелок. Два хода краска с неё не идёт, потом выходит во все стороны.' },
    { id: 'salt', name: 'Соль', role: 'элемент', name_en: 'Salt',
      rule_en: 'When dye reaches a cell with a grain of salt, the salt closes the four cells around it for good: dye comes off them and never settles there again.',
      rule: 'Когда краска попадает на клетку с крупинкой соли, соль навсегда закрывает четыре клетки вокруг: краска с них сходит и больше на них не ложится.' },
  ];
  const COLORS = 'abc', NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const on = (S, m) => !S.off.includes(m);

  function init(level, off = []) {
    const h = level.map.length, w = level.map[0].length, n = w * h;
    const tgt = [], hole = [], salt = [], col = [];
    level.map.forEach(row => [...row].forEach(ch => {
      const low = ch.toLowerCase();
      const pre = '123'.indexOf(ch) + 1;                                   // 1 2 3 — клетка уже окрашена в свой цвет
      hole.push(ch === '#'); tgt.push(pre || (COLORS.includes(low) ? COLORS.indexOf(low) + 1 : 0)); col.push(pre);
      salt.push(!off.includes('salt') && ch !== low && COLORS.includes(low));
    }));
    return { level, off, w, h, tgt, hole, salt, col, knot: Array(n).fill(0), resist: Array(n).fill(false), active: Array(n).fill(false), events: [] };
  }
  const nbrs = (S, i) => { const x = i % S.w, y = (i - x) / S.w, out = [];
    for (const [dx, dy] of NB) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < S.w && Y < S.h && !S.hole[Y * S.w + X]) out.push(Y * S.w + X); }
    return out; };
  const open = (S, j) => !S.hole[j] && S.col[j] === 0 && !S.resist[j];      // чистая клетка, на которую краска может лечь
  const wrong = S => S.col.some((c, i) => c > 0 && c !== S.tgt[i]);
  const dead = S => S.resist.some((r, i) => r && S.tgt[i] > 0);              // соль закрыла клетку, которой нужен цвет
  const won = S => !wrong(S) && S.tgt.every((t, i) => S.hole[i] || t === 0 || S.col[i] === t);

  // Куда и какой цвет придёт следующим ходом от уже окрашенных клеток (это видно игроку до хода).
  function arrivals(S) {
    const A = new Map();
    S.col.forEach((c, i) => { if (c > 0 && S.knot[i] === 0) for (const j of nbrs(S, i)) if (open(S, j)) { if (!A.has(j)) A.set(j, new Set()); A.get(j).add(c); } });
    return A;
  }
  function legal(S) {
    if (won(S) || wrong(S) || dead(S)) return [];
    const out = [];
    S.col.forEach((c, i) => { if (open(S, i) && S.tgt[i] > 0) out.push('d' + i); });
    if (on(S, 'knot')) S.col.forEach((c, i) => { if (c > 0 && S.knot[i] === 0 && nbrs(S, i).some(j => open(S, j))) out.push('k' + i); });
    return out;
  }
  // Ход и шаг мира: 1) ход игрока; 2) краска переходит на соседние чистые клетки; 3) соль под краской
  // закрывает четыре клетки вокруг; 4) узелки стареют на ход.
  function apply(S, move) {
    const i = +move.slice(1), N = { ...S, col: [...S.col], knot: [...S.knot], resist: [...S.resist], active: [...S.active], events: [] };
    if (move[0] === 'd') N.col[i] = N.tgt[i]; else { N.knot[i] = 3; N.events.push('Узелок затянут: два хода краска с этой клетки не идёт.'); }
    const A = arrivals(N); let mixed = 0;
    A.forEach((set, j) => { if (set.size === 1) N.col[j] = [...set][0]; else mixed++; });
    if (mixed) N.events.push('Два цвета дошли до клетки разом — она осталась чистой.');
    N.col.forEach((c, k) => { if (c > 0 && N.salt[k] && !N.active[k]) { N.active[k] = true;
      for (const j of nbrs(N, k)) { N.resist[j] = true; N.col[j] = 0; N.knot[j] = 0; }
      N.events.push('Соль: четыре клетки вокруг закрыты для краски.'); } });
    N.knot = N.knot.map(k => (k > 0 ? k - 1 : 0));
    return N;
  }
  const over = S => won(S) || legal(S).length === 0;
  const key = S => S.col.join('') + '|' + S.knot.join('') + '|' + S.resist.map(r => (r ? 1 : 0)).join('');
  const why = S => (wrong(S) ? 'Клетка взяла чужой цвет.' : dead(S) ? 'Соль закрыла клетку, которой по узору нужен цвет.' : 'Ходов больше нет, а узор не собран.');
  const why_en = S => (wrong(S) ? 'A cell took the wrong colour.' : dead(S) ? 'Salt closed a cell that needs a colour.' : 'No moves left and the pattern is not finished.');
  const LEGEND = { ru: 'Пунктирная рамка — какой цвет положен клетке. Точки — куда краска ляжет следующим ходом; две разные точки — клетка останется чистой. ◇ — соль. Белая клетка без рамки должна остаться белой.',
    en: 'The dashed frame shows the colour a cell must get. Dots show where dye lands next move; two different dots mean the cell stays clean. ◇ is salt. A white cell with no frame must stay white.' };
  const score = S => S.col.filter((c, i) => c > 0 && c === S.tgt[i]).length;

  function render(S) {
    const rows = [];
    for (let y = 0; y < S.h; y++) { let r = '';
      for (let x = 0; x < S.w; x++) { const i = y * S.w + x;
        r += S.hole[i] ? '#' : S.resist[i] ? 'x' : S.col[i] ? COLORS[S.col[i] - 1].toUpperCase() : S.tgt[i] ? COLORS[S.tgt[i] - 1] : '.'; }
      rows.push(r); }
    return rows.join('\n') + '\nA B C окрашено · a b c чистая клетка, ей положен этот цвет · . должна остаться белой · x закрыта солью · # ткани нет';
  }
  const HEX = ['#f6efdf', '#3f7fd6', '#dd5b45', '#e9b730'], PALE = ['#ffffff', '#cfe0f6', '#f8d6cf', '#f8ebc4'];
  function view(S) {
    const items = [], go = legal(S), A = arrivals(S);
    for (let i = 0; i < S.w * S.h; i++) { const x = i % S.w, y = (i - x) / S.w;
      if (S.hole[i]) { items.push({ x, y, glyph: '', tone: 'wall' }); continue; }
      const c = S.col[i], t = S.tgt[i], mv = go.includes('d' + i) ? 'd' + i : go.includes('k' + i) ? 'k' + i : undefined;
      const it = { x, y, glyph: '', move: mv, fill: c ? HEX[c] : S.resist[i] ? '#ffffff' : PALE[t], ring: !c && t ? HEX[t] : undefined };
      if (S.knot[i] > 0) { it.glyph = '➰'; it.label = String(S.knot[i]); it.mark = '➰'; it.pips = S.knot[i]; }
      else if (S.salt[i]) { it.glyph = S.active[i] ? '❄' : '◇'; it.mark = S.active[i] ? '◆' : '◇'; }
      else if (S.resist[i]) { it.glyph = '·'; it.mark = '·'; }
      else if (!c) it.glyph = ['', 'а', 'б', 'в'][t] || '';
      if (A.has(i)) it.dots = [...A.get(i)].map(k => HEX[k]);
      if (c) it.tone = 'good';
      items.push(it); }
    const left = S.tgt.filter((t, i) => !S.hole[i] && t > 0 && S.col[i] !== t).length;
    return { w: S.w, h: S.h, items, hud: [{ label: 'Осталось окрасить', label_en: 'Cells left to dye', value: String(left) }] };
  }
  const moveName = m => { const i = +m.slice(1); return (m[0] === 'd' ? 'краска ' : 'узелок ') + (i % 100); };

  const RULES = { NAME: 'Батик', QUESTION: 'Думает ли игрок о том, какая волна краски дойдёт первой, и помогают ли узелок и соль этим управлять?',
    NAME_EN: 'Batik', MECHANICS, levels: LEVELS, init, legal, apply, won, over, key, render, view, why, why_en, LEGEND, score, moveName, arrivals, HEX, PALE };
  if (NODE) module.exports = RULES; else root.RULES = RULES;
})(typeof self !== 'undefined' ? self : this);
