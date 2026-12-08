// «Мята» — игра из набора №9 (pipeline-game/sets.md): voice-per-plot (ядро), pond-ledger (заказы),
// wreath-after-wreath (рывок). Договор модуля — pipeline-game/kit/rules.js. Общая величина — размер участка.
// Уровень: map — . земля, m дикая мята, s клубника, p дорожка; min — грядка меньше стольких клеток не держится;
// orders — размеры грядок по порядку (сколько клеток мяты должно быть в закрытой грядке).
// fences — плетни, которые стоят с начала: r<i> — справа от клетки i, b<i> — под клеткой i (клетки считаются с нуля, слева направо, сверху вниз).
(function (root) {
  const NODE = typeof module !== 'undefined' && module.exports;
  const LEVELS = NODE ? require('./levels.js') : root.LEVELS;

  const MECHANICS = [
    { id: 'fence', name: 'Плетень', role: 'ядро', name_en: 'Fence',
      rule: 'Мята каждый ход прирастает на клетку и тянется к клубнике. Коснитесь кружка на границе клеток — там встанет плетень; участок, отгороженный и от дорожки, и от остальной земли, закрывается, и мята в нём больше не растёт. Закройте всю мяту и не отгораживайте клубнику от дорожки.',
      rule_en: 'Each move the mint grows by one cell and creeps towards the strawberries. Tap a circle on a border between cells to put a fence there; a plot fenced off from both the path and the rest of the soil closes, and its mint stops growing. Close in all the mint, and never cut the strawberries off from the path.' },
    { id: 'order', name: 'Заказы', role: 'необратимый ход', name_en: 'Orders',
      rule: 'Закрытая грядка уходит в очередной заказ. Клеток мяты в ней должно быть ровно столько, сколько квадратиков в заказе.',
      rule_en: 'A closed bed goes to the next order. It must hold exactly as many mint cells as the order has squares.' },
    { id: 'surge', name: 'Рывок', role: 'закон мира', name_en: 'Surge',
      rule: 'Когда грядка закрылась, вся остальная мята в этот ход прирастает сильнее: на клетку больше за каждую уже закрытую грядку.',
      rule_en: 'When a bed closes, all the other mint grows more on that move: one extra cell for every bed closed so far.' },
  ];
  const on = (S, m) => !S.off.includes(m);
  function init(level, off = []) {
    const h = level.map.length, w = level.map[0].length, cells = [...level.map.join('')];
    return { level, off, w, h, path: cells.map(c => c === 'p'), berry: cells.map(c => c === 's'), mint: cells.map(c => (c === 'm' ? 1 : 0)),
      fence: [...(level.fences || [])].sort(), oi: 0, beds: 0, lost: '', events: [] };
  }
  // Соседи клетки и имя границы между ними: r<i> — правая граница клетки i, b<i> — нижняя.
  const around = (S, i) => { const x = i % S.w, out = [];
    if (x + 1 < S.w) out.push([i + 1, 'r' + i]); if (x > 0) out.push([i - 1, 'r' + (i - 1)]);
    if (i + S.w < S.w * S.h) out.push([i + S.w, 'b' + i]); if (i - S.w >= 0) out.push([i - S.w, 'b' + (i - S.w)]);
    return out; };
  // Участки земли: клетки, между которыми нет плетня. Участок открыт, если хоть одна его клетка выходит на дорожку.
  function regions(S) {
    const id = Array(S.w * S.h).fill(-1), regs = [];
    for (let s = 0; s < id.length; s++) { if (S.path[s] || id[s] >= 0) continue;
      const reg = { cells: [s], open: false }; id[s] = regs.length;
      for (let k = 0; k < reg.cells.length; k++) for (const [j, e] of around(S, reg.cells[k])) { if (S.fence.includes(e)) continue;
        if (S.path[j]) reg.open = true; else if (id[j] < 0) { id[j] = regs.length; reg.cells.push(j); } }
      regs.push(reg); }
    return { id, regs };
  }
  const wild = S => S.mint.some(m => m === 1);
  const won = S => !S.lost && !wild(S) && (!on(S, 'order') || S.oi === S.level.orders.length);
  function legal(S) {
    if (S.lost || won(S) || !wild(S)) return [];
    const { id, regs } = regions(S), hot = regs.map(r => r.cells.some(c => S.mint[c] === 1)), out = [];
    for (let i = 0; i < S.w * S.h; i++) for (const [j, e] of around(S, i)) { if (j < i || S.fence.includes(e) || (S.path[i] && S.path[j])) continue;
      if ((!S.path[i] && hot[id[i]]) || (!S.path[j] && hot[id[j]])) out.push(e); }
    return out;
  }
  // Куда прирастёт каждый куст дикой мяты за один шаг роста: свободная соседняя клетка, ближайшая к клубнике.
  function sprouts(S) {
    const n = S.w * S.h, dist = Array(n).fill(Infinity), queue = [];
    S.berry.forEach((b, i) => { if (b) { dist[i] = 0; queue.push(i); } });
    for (let k = 0; k < queue.length; k++) for (const [j, e] of around(S, queue[k])) if (!S.path[j] && !S.fence.includes(e) && S.mint[j] !== 2 && dist[j] === Infinity) { dist[j] = dist[queue[k]] + 1; queue.push(j); }
    const seen = Array(n).fill(false), out = [];
    for (let s = 0; s < n; s++) { if (S.mint[s] !== 1 || seen[s]) continue; const blob = [s]; seen[s] = true; let best = -1;
      for (let k = 0; k < blob.length; k++) for (const [j, e] of around(S, blob[k])) { if (S.path[j] || S.fence.includes(e)) continue;
        if (S.mint[j] === 1) { if (!seen[j]) { seen[j] = true; blob.push(j); } }
        else if (S.mint[j] === 0 && (best < 0 || dist[j] < dist[best] || (dist[j] === dist[best] && j < best))) best = j; }
      if (best >= 0) out.push(best); }
    return out;
  }
  // Ход и шаг мира: 1) плетень; 2) закрытые участки: слишком маленький не держится — новый плетень лопается;
  // иначе мята в участке становится грядкой и уходит в заказ; 3) дикая мята прирастает (после закрытия — сильнее).
  function apply(S, move) {
    const N = { ...S, mint: [...S.mint], fence: [...S.fence, move].sort(), events: [] };
    let closed = 0; const { regs } = regions(N);
    const shut = regs.filter(r => !r.open && r.cells.some(c => N.mint[c] === 1));
    if (shut.some(r => r.cells.length < N.level.min)) { N.fence = S.fence; N.events.push('Участок слишком мал — плетень не удержался.'); }
    else for (const r of shut) { const size = r.cells.filter(c => N.mint[c] === 1).length;
      if (on(N, 'order')) { if (size !== N.level.orders[N.oi]) N.lost = N.lost || 'size'; N.oi++; }
      for (const c of r.cells) if (N.mint[c] === 1) N.mint[c] = 2;
      N.beds++; closed++; N.events.push('Грядка закрыта: мяты в ней ' + size + '.'); }
    if (regions(N).regs.some(r => !r.open && r.cells.some(c => N.berry[c]))) N.lost = N.lost || 'locked';
    const steps = 1 + (closed && on(N, 'surge') ? N.beds : 0);
    for (let k = 0; k < steps && !N.lost; k++) for (const c of sprouts(N)) { N.mint[c] = 1; if (N.berry[c]) N.lost = 'eaten'; }
    if (!N.lost && !wild(N) && on(N, 'order') && N.oi < N.level.orders.length) N.lost = 'short';
    return N;
  }
  const over = S => won(S) || legal(S).length === 0;
  const key = S => S.mint.join('') + '|' + S.fence.join(',') + '|' + S.oi + '|' + S.beds + '|' + S.lost;
  const WHY = { size: ['В грядке не столько мяты, сколько просил заказ.', 'The bed does not hold as much mint as the order asked for.'],
    locked: ['Клубника отгорожена от дорожки.', 'The strawberries are cut off from the path.'], eaten: ['Мята добралась до клубники.', 'The mint has reached the strawberries.'],
    short: ['Мята кончилась, а заказы остались.', 'The mint is gone but orders remain.'], '': ['Ставить плетень больше некуда.', 'There is nowhere left to put a fence.'] };
  const why = S => WHY[S.lost][0], why_en = S => WHY[S.lost][1];
  const score = S => S.beds;
  function render(S) {
    const rows = [];
    for (let y = 0; y < S.h; y++) { let top = '', bot = '';
      for (let x = 0; x < S.w; x++) { const i = y * S.w + x;
        top += (S.path[i] ? '=' : S.mint[i] === 1 ? 'm' : S.mint[i] === 2 ? 'M' : S.berry[i] ? 's' : '.') + (S.fence.includes('r' + i) ? '|' : ' ');
        bot += (S.fence.includes('b' + i) ? '-' : ' ') + ' '; }
      rows.push(top, bot); }
    return rows.join('\n') + '\nm дикая мята · M мята в закрытой грядке · s клубника · = дорожка · | и - плетни' + (on(S, 'order') ? `\nзаказы: ${S.level.orders.join(', ')}; выполнено ${S.oi}` : '') + `\nгрядка не меньше ${S.level.min} клеток`;
  }
  function view(S) {
    const items = [], edges = [], go = legal(S), next = S.lost || !wild(S) ? [] : sprouts(S);
    for (let i = 0; i < S.w * S.h; i++) { const x = i % S.w, y = (i - x) / S.w;
      const it = { x, y, glyph: S.path[i] ? '▫' : S.mint[i] === 1 ? '🌿' : S.mint[i] === 2 ? '🪴' : S.berry[i] ? '🍓' : '',
        fill: S.path[i] ? '#d8d2c6' : S.mint[i] === 1 ? '#74c383' : S.mint[i] === 2 ? '#b9dcc0' : '#efe4cf' };
      it.mark = S.path[i] ? '' : S.mint[i] === 1 ? '🌿' : S.mint[i] === 2 ? '🪴' : S.berry[i] ? '🍓' : '';
      if (next.includes(i)) it.dots = ['#3f9a52'];
      if (S.path[i]) it.tone = 'dim';
      items.push(it); }
    for (const e of S.fence) { const i = +e.slice(1); edges.push({ x: i % S.w, y: Math.floor(i / S.w), side: e[0], state: 'fence' }); }
    for (const e of go) { const i = +e.slice(1); edges.push({ x: i % S.w, y: Math.floor(i / S.w), side: e[0], state: 'gap', move: e }); }
    const hud = [{ label: 'Грядка не меньше', label_en: 'A bed needs at least', value: S.level.min + ' кл.', value_en: S.level.min + ' cells' }];
    const V = { w: S.w, h: S.h, items, edges, hud };
    if (on(S, 'order')) V.orders = S.level.orders.map((size, k) => ({ size, done: k < S.oi, now: k === S.oi }));
    // для оболочки index.html: ходы — предметы на клетке слева или сверху от границы
    for (const e of go) { const i = +e.slice(1); items.push({ x: i % S.w, y: Math.floor(i / S.w), glyph: e[0] === 'r' ? '▕' : '▁', corner: true, move: e, shellOnly: true }); }
    return V;
  }
  const moveName = m => (m[0] === 'r' ? 'плетень справа от клетки ' : 'плетень под клеткой ') + (+m.slice(1) + 1);
  const LEGEND = { ru: 'Зелёная клетка с веточкой — дикая мята; зелёная точка — куда она прирастёт следующим ходом. Серые клетки — дорожка. Кружки на границах — места для плетня. Квадратики под полем — заказы: сколько клеток мяты должно быть в очередной грядке. Участок меньше указанного над полем не держится: плетень, который его закрыл бы, лопается. Мята не должна дойти до клубники.',
    en: 'A green cell with a sprig is wild mint; a green dot shows where it grows next move. Grey cells are the path. Circles on borders are places for a fence. The squares under the field are orders: how many mint cells the next bed must hold. A plot smaller than the size shown above the field does not hold: the fence that would close it snaps. The mint must not reach the strawberries.' };
  const RULES = { NAME: 'Мята', NAME_EN: 'Mint', QUESTION: 'Интересно ли ловить расползающуюся мяту плетнями, когда грядка нужна точного размера, а каждая закрытая подгоняет остальную?',
    MECHANICS, levels: LEVELS, init, legal, apply, won, over, key, render, view, why, why_en, LEGEND, score, moveName, sprouts };
  if (NODE) module.exports = RULES; else root.RULES = RULES;
})(typeof self !== 'undefined' ? self : this);
