// «Заготовки» — игра из набора №7 (pipeline-game/sets.md): bricked-jubilee (ядро), charm-rations (лёд),
// measured-thrill (брожение). Договор модуля — pipeline-game/kit/rules.js. Общая величина — спелость банки.
// Уровень: jars — полки сверху вниз, строка на полку, знак на банку: 0 зелёная, 1 желтеет, 2 почти спелая,
// 3 спелая, . — пустое место; need — сколько спелых банок надо закатать. Крышка берёт соседок по полке,
// лёд и брожение действуют на соседок по полке и на банки прямо над и под.
(function (root) {
  const NODE = typeof module !== 'undefined' && module.exports;
  const LEVELS = NODE ? require('./levels.js') : root.LEVELS;
  const RIPE = 3, DEAD = 4;

  const MECHANICS = [
    { id: 'lid', name: 'Крышка', role: 'ядро', name_en: 'Lid',
      rule: 'Каждый ход все банки дозревают на ступень, а спелая без крышки перестаивает. Коснитесь спелой банки — крышка навсегда закроет её и двух соседних по полке такими, какие они есть. Закатайте столько спелых банок, сколько просит уровень.',
      rule_en: 'Every move all jars ripen by one step, and a ripe jar left without a lid goes off. Tap a ripe jar — the lid seals it and its two shelf neighbours for good, just as they are. Seal as many ripe jars as the level asks for.' },
    { id: 'ice', name: 'Лёд', role: 'необратимый ход', name_en: 'Ice',
      rule: 'Коснитесь неспелой банки — она встанет на лёд: в счёт она уже не пойдёт. Зато соседки — по полке, сверху и снизу — не перестаивают: дозрев, ждут крышку.',
      rule_en: 'Tap an unripe jar to put it on ice: it will no longer count. But its neighbours — on the shelf, above and below — do not go off: once ripe, they wait for the lid.' },
    { id: 'ferment', name: 'Брожение', role: 'закон мира', name_en: 'Ferment',
      rule: 'Банка, которая перестояла, забродила: в тот же ход соседние банки — по полке, сверху и снизу — дозревают на лишнюю ступень.',
      rule_en: 'A jar that goes off starts to ferment: on that same move the jars next to it — on the shelf, above and below — ripen one extra step.' },
  ];
  const on = (S, m) => !S.off.includes(m);
  function init(level, off = []) {
    const rows = Array.isArray(level.jars) ? level.jars : [level.jars], w = rows[0].length, h = rows.length;
    const st = [...rows.join('')].map(ch => (ch === '.' ? -1 : +ch)), n = st.length;
    return { level, off, w, h, st, sealed: Array(n).fill(false), iced: Array(n).fill(false), ok: 0, events: [] };
  }
  const jar = (S, i) => i >= 0 && i < S.st.length && S.st[i] >= 0;
  const side = (S, i) => [i - 1, i + 1].filter(j => jar(S, j) && Math.floor(j / S.w) === Math.floor(i / S.w));   // соседки по полке
  const near = (S, i) => side(S, i).concat([i - S.w, i + S.w].filter(j => jar(S, j)));                          // и над, и под
  const live = (S, i) => jar(S, i) && !S.sealed[i] && !S.iced[i] && S.st[i] <= RIPE;      // ещё может попасть под крышку спелой
  const shield = (S, i) => near(S, i).some(j => S.iced[j]);             // рядом лёд: не перестаивает
  const hope = S => S.ok + S.st.filter((s, i) => live(S, i)).length;
  const won = S => S.ok >= S.level.need;
  function legal(S) {
    if (won(S)) return [];                       // партия идёт, пока есть что закатать или поставить на лёд
    const out = [];
    S.st.forEach((s, i) => { if (live(S, i) && s === RIPE) out.push('s' + i); });
    if (on(S, 'ice')) S.st.forEach((s, i) => { if (live(S, i) && s < RIPE) out.push('i' + i); });
    return out;
  }
  // Ход и шаг мира: 1) крышка или лёд; 2) все банки без крышки и не на льду дозревают на ступень, спелая без
  // защиты льда перестаивает; 3) каждая перестоявшая в этот ход банка толкает соседних на ступень (по цепочке).
  function apply(S, move) {
    const i = +move.slice(1), N = { ...S, st: [...S.st], sealed: [...S.sealed], iced: [...S.iced], events: [] };
    if (move[0] === 's') { for (const j of [i].concat(side(N, i))) if (!N.sealed[j]) { N.sealed[j] = true; if (N.st[j] === RIPE && !N.iced[j]) N.ok++; }
      N.events.push('Крышка закрыла три банки.'); }
    else { N.iced[i] = true; N.events.push('Банка на льду: в счёт она уже не идёт.'); }
    const gone = [], step = j => { if (N.st[j] < RIPE) N.st[j]++; else if (!shield(N, j)) { N.st[j] = DEAD; gone.push(j); } };
    N.st.forEach((s, j) => { if (live(N, j)) step(j); });
    if (on(N, 'ferment')) for (let k = 0; k < gone.length; k++) for (const j of near(N, gone[k])) if (live(N, j)) step(j);
    if (gone.length) N.events.push(gone.length === 1 ? 'Одна банка перестояла.' : 'Перестояло банок: ' + gone.length + '.');
    return N;
  }
  const over = S => won(S) || legal(S).length === 0;
  const key = S => S.st.map((s, i) => (s < 0 ? '.' : s + (S.sealed[i] ? 's' : '') + (S.iced[i] ? 'i' : ''))).join(',') + '|' + S.ok;
  const why = S => (hope(S) < S.level.need ? 'Оставшихся банок не хватит до нужного числа.' : 'Спелых банок нет, и на лёд ставить нечего — ход сделать нечем.');
  const why_en = S => (hope(S) < S.level.need ? 'The jars that are left are not enough.' : 'No ripe jar to seal and nothing to put on ice — no move left.');
  const score = S => S.ok;
  const SIGN = ['з', 'ж', 'о', 'С', 'x'];
  function render(S) {
    const cell = (s, i) => (s < 0 ? ' . ' : (S.sealed[i] ? '[' : ' ') + SIGN[s] + (S.iced[i] ? '*' : S.sealed[i] ? ']' : ' '));
    const rows = []; for (let y = 0; y < S.h; y++) rows.push(S.st.slice(y * S.w, y * S.w + S.w).map((s, x) => cell(s, y * S.w + x)).join(''));
    return rows.join('\n') +
      `\nзакатано спелых: ${S.ok} из ${S.level.need}\nз зелёная · ж желтеет · о почти спелая · С спелая · x перестояла · [ ] под крышкой · * на льду`;
  }
  const COLOR = ['#7fb069', '#d9c83a', '#ef9a3c', '#d9483b', '#7a5a45'], EMOJI = ['🟢', '🟡', '🟠', '🔴', '🟤'];
  function view(S) {
    const go = legal(S), items = [];
    S.st.forEach((s, i) => { const X = i % S.w, Y = (i - X) / S.w; if (s < 0) { items.push({ x: X, y: Y, glyph: '', tone: 'wall' }); return; }
      const mv = go.includes('s' + i) ? 's' + i : go.includes('i' + i) ? 'i' + i : undefined, good = S.sealed[i] && s === RIPE && !S.iced[i];
      items.push({ x: X, y: Y, glyph: (S.sealed[i] ? '🔒' : '') + EMOJI[s] + (S.iced[i] ? '🧊' : ''), move: mv, tone: good ? 'good' : S.sealed[i] || s === DEAD ? 'dim' : mv ? 'go' : undefined,
        fill: S.sealed[i] ? '#efe6d4' : '#fbf7ee',
        jar: { color: COLOR[s], fill: s === DEAD ? 1 : (s + 1) / (RIPE + 1), sealed: S.sealed[i], dead: s === DEAD, ok: good, iced: S.iced[i], shield: !S.sealed[i] && !S.iced[i] && s <= RIPE && shield(S, i) } }); });
    return { w: S.w, h: S.h, items, hud: [{ label: 'Закатано спелых', label_en: 'Ripe jars sealed', value: `${S.ok} из ${S.level.need}`, value_en: `${S.ok} of ${S.level.need}` }] };
  }
  const moveName = m => (m[0] === 's' ? 'крышка ' : 'лёд ') + (+m.slice(1) + 1);   // номер банки: слева направо, сверху вниз
  const LEGEND = { ru: 'Цвет и уровень в банке — спелость: зелёная, желтеет, почти спелая, спелая (красная, полная), перестояла (бурая, с крестом). Коричневая крышка — банка закатана; галочка — закатана спелой. Голубая подставка — лёд, голубой кружок — банка под защитой льда.',
    en: 'Colour and fill show ripeness: green, turning, almost ripe, ripe (red, full), gone off (brown, crossed). A brown lid means sealed; a tick means sealed ripe. A blue tray is ice, a blue dot is a jar protected by ice.' };
  const RULES = { NAME: 'Заготовки', NAME_EN: 'Preserves', QUESTION: 'Становится ли «свести три банки к одному ходу» задачей, когда есть лёд и брожение?',
    MECHANICS, levels: LEVELS, init, legal, apply, won, over, key, render, view, why, why_en, LEGEND, score, moveName, RIPE };
  if (NODE) module.exports = RULES; else root.RULES = RULES;
})(typeof self !== 'undefined' ? self : this);
