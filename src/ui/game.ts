// The game: the boards, the keyboard, the status line, and the dialogs (choosing the game, how to play, statistics,
// options). The rules are in shared/game.ts; the progress (games, statistics, preferences) in store.ts.
// The top bar stays small, whatever the screen: one button says what is being played (« Quartet · 5 ») and opens the
// choice of formation, length, mode, variant and language of the words.
import {
  activeBoard,
  dailyAnswers,
  dayNum,
  draw,
  emptyStats,
  feedback,
  gameKey,
  hardOk,
  isOver,
  isWon,
  keyStates,
  LENS,
  maxRows,
  record,
  remaining,
  SIZES,
  solvedAt,
  variantOf,
  type Game,
  type Len,
  type Mode,
  type Setup,
  type Size,
  type Variant,
  type WordLang,
} from '../../shared/game.ts';
import { emptyEntry, erase, firstGap, moveTo, typeLetter, type Entry } from '../../shared/entry.ts';
import { defaultOptions, type Prefs } from '../../shared/progress.ts';
import { $, esc, hideToast, toast } from './dom.ts';
import { h, tx, lang } from './lang.ts';
import { progress, save } from './store.ts';
import { answerList, guessList, loadSpellings, solutionSpellings, spelled, whyNot } from './words.ts';
import { langMenu, renderFooter } from './layout.ts';
import { shareText } from '../../shared/share.ts';

/** The words' languages, each named in itself. */
const WORD_LANG_NAMES: Record<WordLang, string> = { fr: 'Français', en: 'English' };
/** The language of the words for a new player: French if the page is in French, else English. */
const defaultWordLang = (): WordLang => (lang().startsWith('fr') ? 'fr' : 'en');

/** The preferences, made the first time. */
function prefs(): Prefs {
  const p = progress();
  p.prefs ??= { lang: defaultWordLang(), size: 4, len: 5, mode: 'daily', variant: 'classic', opts: defaultOptions(), seen: false, t: 0 };
  return p.prefs;
}
const setup = (): Setup => {
  const p = prefs();
  return { lang: p.lang, size: p.size, len: p.len, mode: p.mode, variant: variantOf(p.size, p.variant) };
};
const touch = (x: { t?: number }): void => {
  x.t = Date.now();
};

/** The game of the current setup: today's challenge, or the practice game in progress (a new one if none). */
function currentGame(): Game {
  const s = setup(),
    k = gameKey(s),
    games = progress().games,
    d = dayNum();
  let g = games[k];
  if (s.mode === 'daily') {
    if (!g || g.day !== d) {
      g = { day: d, answers: dailyAnswers(answerList(s.lang, s.len), s, d), guesses: [], done: false };
      touch(g);
    }
  } else if (!g) {
    g = { answers: draw(answerList(s.lang, s.len), s.size, Math.random), guesses: [], done: false };
    touch(g);
  }
  games[k] = g;
  return g;
}

let G: Game;
/** Keeps the game in the progress, then saves. A sync replaces the progress with the merge of both copies (new
 *  objects): without this, the game played here would no longer be the one saved, and its guesses would be lost. */
function keep(): void {
  progress().games[gameKey(setup())] = G;
  save();
}
/** The word being typed; `clear` starts it again, at the length being played. */
let cur: Entry = emptyEntry(5),
  reveal = -1,
  busy = false;
const clear = (): void => {
  cur = emptyEntry(setup().len);
};
/** A tile of the word being typed: its letter, and the cursor. */
const curTile = (i: number): { cls: string; c: string } => {
  const c = cur.letters[i]!.trim();
  return { c, cls: `tile${c ? ' f' : ''}${i === cur.at ? ' at' : ''}` };
};
const curTiles = (): string =>
  [...cur.letters]
    .map((_, i) => {
      const t = curTile(i);
      return `<div class="${t.cls}">${t.c}</div>`;
    })
    .join('');
const rows = (): number => {
  const s = setup();
  return maxRows(s.size, s.len, s.variant);
};
const over = (): boolean => isOver(G, rows());
const big = (): boolean => setup().size >= 8;
/** A narrow screen with long words: the boards go on fewer columns. */
const tight = (): boolean => innerWidth < 600 && setup().len >= 7;
/** The boards' columns: 8 and 16 boards in 4 columns, 2 when it is tight; a duo's one above the other then. */
const cols = (): number => {
  const { size, len } = setup();
  if (size <= 2) return size === 1 || tight() ? 1 : 2;
  return size === 4 || tight() || (innerWidth < 360 && len >= 6) ? 2 : 4;
};
/** Tiles too small to tap: the word being typed is also shown large, above the keys. */
const showWord = (): boolean => !over() && (big() || (setup().size === 4 && tight()));
const sizeName = (z: Size): string => tx(`size.${z}`);

/* ---------- Drawing ---------- */
/** A played word, with its accents when it has only one spelling. */
const written = (w: string): string => spelled(setup().lang, setup().len, w);
/** A solution, with its accents when it has only one spelling: only shown once found, or when the game is over. */
const solved = (w: string): string => {
  const all = solutionSpellings(setup().lang, setup().len, w);
  return all.length === 1 ? all[0]! : w;
};
function renderBoards(): void {
  const { size, len, variant } = setup(),
    R = rows(),
    s = solvedAt(G),
    act = activeBoard(G),
    done = over(),
    el = $('#boards'),
    B = big();
  el.style.setProperty('--rows', String(R));
  el.style.setProperty('--L', String(len));
  el.style.setProperty('--cols', String(cols()));
  el.style.setProperty('--brows', String(Math.ceil(size / cols())));
  el.className = 'boards' + (B ? ' big' : '') + (size === 2 ? ' duo' + (cols() === 1 ? ' stack' : '') : '') + (size === 1 ? ' solo' : '');
  document.body.classList.toggle('big', B);
  // The words still possible: those that can be drawn (and this game's own, begun before the list last changed). An
  // accepted word that cannot is said so when it is typed (hint).
  const left =
    prefs().opts.count && G.guesses.length && !done ? remaining(G, new Set([...answerList(setup().lang, len), ...G.answers])) : null;
  el.innerHTML = G.answers
    .map((a, b) => {
      const found = s[b]! >= 0,
        hidden = variant === 'seq' && !done && act >= 0 && b > act;
      const shown = found ? G.guesses.slice(0, s[b]! + 1) : G.guesses;
      let lines = '';
      for (let r = 0; r < R; r++) {
        if (r < shown.length) {
          const g = shown[r]!,
            p = feedback(g, a);
          lines += `<div class="row">${[...(g === a ? solved(a) : written(g))].map((c, i) => `<div class="tile s${p[i]}${r === reveal ? ' flip' : ''}"${r === reveal ? ` style="animation-delay:${i * 90}ms"` : ''}>${c}</div>`).join('')}</div>`;
        } else if (r === shown.length && !found && !done) {
          lines += `<div class="row cur">${curTiles()}</div>`;
        } else if (size === 1) lines += `<div class="row blank">${'<div class="tile"></div>'.repeat(len)}</div>`;
        // Several boards: no empty rows (the guesses left are in the status line), so the boards stay small.
      }
      let right = '';
      if (found) right = `<span class="badge">${B ? '✓ ' + (s[b]! + 1) : h('board.found', { n: s[b]! + 1 })}</span>`;
      else if (done) right = `<span class="badge lost">${solved(a)}</span>`;
      else if (left && !hidden) {
        const text = h('board.possible', { n: left[b]! });
        right = B ? `<span title="${text}">${left[b]}</span>` : text;
      }
      const cover = hidden ? `<div class="cover"><div><b>${b + 1}</b>${B ? '' : h('board.cover', { n: b })}</div></div>` : '';
      const head =
        size === 1
          ? right
            ? `<div class="bh"><span></span><span>${right}</span></div>`
            : ''
          : `<div class="bh">${variant === 'seq' ? `<b>${b + 1}</b>` : '<span></span>'}<span>${right}</span></div>`;
      return `<section class="board${found ? ' solved done' : ''}${done && !found ? ' done' : ''}" aria-label="${h('board.label', { n: b + 1 })}">${head}<div class="grid">${lines}</div>${cover}</section>`;
    })
    .join('');
  reveal = -1;
}

const LAYOUTS = {
  qwerty: [[...'QWERTYUIOP'], [...'ASDFGHJKL'], ['BACK', ...'ZXCVBNM', 'ENTER']],
  azerty: [[...'AZERTYUIOP'], [...'QSDFGHJKLM'], ['BACK', ...'WXCVBN', 'ENTER']],
};
const BACK_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>';
function renderKb(): void {
  const st = keyStates(G),
    s = solvedAt(G),
    act = activeBoard(G),
    seq = setup().variant === 'seq',
    n = G.answers.length;
  // Each key is cut in small squares, one per board.
  const qc = n === 1 ? 1 : n <= 4 ? 2 : 4,
    qr = Math.max(1, n / qc),
    idx = G.answers.map((_, b) => b);
  const kb = $('#kb');
  kb.style.setProperty('--qc', String(qc));
  kb.style.setProperty('--qr', String(qr));
  const word = showWord()
    ? `<div class="word" style="--L:${cur.letters.length}" aria-hidden="true"><div class="row cur">${curTiles()}</div></div>`
    : '';
  kb.innerHTML =
    word +
    LAYOUTS[prefs().opts.layout]
      .map(
        r =>
          `<div class="kr">${r
            .map(k => {
              if (k === 'ENTER') return `<button class="key wide" data-k="ENTER">${h('kb.enter')}</button>`;
              if (k === 'BACK') return `<button class="key wide" data-k="BACK" aria-label="${h('kb.back')}">${BACK_SVG}</button>`;
              const v = st[k]!;
              const open = idx.filter(b => s[b]! < 0 && (!seq || b === act || act < 0));
              const dead = open.length > 0 && open.every(b => v[b] === 0);
              const q =
                seq && act >= 0
                  ? idx.map(() => (v[act] === null ? '' : `k${v[act]}`))
                  : idx.map(b => (s[b]! >= 0 || v[b] === null ? '' : `k${v[b]}`));
              return `<button class="key${dead ? ' dead' : ''}" data-k="${k}"><span class="q">${q.map(c => `<i class="${c}"></i>`).join('')}</span><span>${k}</span></button>`;
            })
            .join('')}</div>`,
      )
      .join('');
}

/** The top bar's button: what is being played. */
function renderChip(): void {
  const s = setup();
  $('#bSetup').innerHTML =
    `<b>${esc(sizeName(s.size))}</b><span class="dot">·</span><span class="n">${s.len}</span><span class="w">${h('chip.letters', { n: s.len })}</span>` +
    `<span class="dot d2">·</span><span class="wl">${s.lang.toUpperCase()}</span><svg class="caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  $('#bSetup').setAttribute(
    'aria-label',
    tx('setup.open', { what: `${sizeName(s.size)}, ${tx('chip.letters', { n: s.len })}, ${WORD_LANG_NAMES[s.lang]}` }),
  );
}
function renderStatus(): void {
  const s = setup(),
    left = rows() - G.guesses.length;
  const tag = s.mode === 'daily' ? tx('game.no', { day: G.day! }) : tx('mode.practice');
  const extra = s.variant === 'seq' ? ` · ${tx('variant.seq')}` : '';
  $('#info').textContent = `${tag}${extra} · ${over() ? tx('game.over') : tx('game.left', { n: left })}`;
  const b = $<HTMLButtonElement>('#bNew');
  b.hidden = s.mode !== 'practice';
  if (!b.dataset.sure) b.textContent = tx('game.newGame');
}
export function render(): void {
  renderChip();
  renderStatus();
  renderBoards();
  renderKb();
}

/* ---------- Playing ---------- */
function shake(): void {
  document.querySelectorAll('.row.cur').forEach(r => {
    r.classList.remove('bad');
    void (r as HTMLElement).offsetWidth;
    r.classList.add('bad');
  });
}
const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A light update: only the rows being typed. */
function renderWord(): void {
  document.querySelectorAll('.row.cur').forEach(r =>
    [...r.children].forEach((e, i) => {
      const t = curTile(i);
      e.textContent = t.c;
      e.className = t.cls;
    }),
  );
}

async function submit(): Promise<void> {
  const s = setup();
  if (busy || over()) return;
  const gap = firstGap(cur),
    word = cur.letters;
  if (gap >= 0) {
    cur = moveTo(cur, gap);
    renderWord();
    toast(tx('msg.missing'), 1600);
    shake();
    return;
  }
  const W = await guessList(s.lang, s.len);
  if (!W && !answerList(s.lang, s.len).includes(word)) {
    toast(tx('msg.dictErr'), 2600);
    shake();
    return;
  }
  if (W && !W.has(word)) {
    toast(tx('msg.unknown'), 1600);
    shake();
    return;
  }
  if (G.guesses.includes(word)) {
    toast(tx('msg.already'), 1600);
    shake();
    return;
  }
  if (prefs().opts.hard && !hardOk(G, word)) {
    toast(tx('msg.hard'), 2400);
    shake();
    return;
  }
  if (hinted) hideToast();
  hinted = false;
  const before = solvedAt(G);
  G.guesses.push(word);
  touch(G);
  reveal = G.guesses.length - 1;
  clear();
  const after = solvedAt(G);
  render();
  keep();
  busy = true;
  setTimeout(
    () => {
      busy = false;
      const newly = after.filter((x, b) => x >= 0 && before[b]! < 0).length;
      if (over()) end();
      else if (newly) {
        const n = after.filter(x => x >= 0).length,
          M = G.answers.length;
        toast(n === 1 ? tx('msg.one') : M - n === 1 ? tx('msg.last') : tx('msg.some', { n, total: M }), 1600);
        if (s.variant === 'seq') render();
      }
    },
    reduced() ? 50 : 650,
  );
}

function key(k: string): void {
  if (document.querySelector('.ov.on') || $('#game').hidden) return;
  if (k === 'ENTER') {
    void submit();
    return;
  }
  if (over() || busy) return;
  if (k === 'BACK') cur = erase(cur);
  else if (k === 'LEFT') cur = moveTo(cur, cur.at - 1);
  else if (k === 'RIGHT') cur = moveTo(cur, cur.at + 1);
  else if (/^[A-Z]$/.test(k)) cur = typeLetter(cur, k);
  else return;
  renderWord();
  hint();
}

/** A complete word that the game accepts but never draws (a plural, a rare word…): says which rule excludes it, before it
 *  is played. It can still be played, to try its letters. */
let hinted = false;
function hint(): void {
  const { lang: wl, len } = setup(),
    why = firstGap(cur) < 0 && !G.answers.includes(cur.letters) ? whyNot(wl, len, cur.letters) : undefined;
  if (why) toast(tx(`why.${why}`, { word: written(cur.letters) }), 4000);
  else if (hinted) hideToast();
  hinted = !!why;
}

/** Counts the game in its statistics (once). */
function count(): void {
  const s = setup(),
    k = gameKey(s),
    stats = progress().stats;
  const st = stats[k] ?? emptyStats();
  if (record(G, st, s.mode)) {
    touch(st);
    touch(G);
    stats[k] = st;
    keep();
  }
}
function end(): void {
  count();
  setTimeout(() => openStats(), reduced() ? 0 : 300);
}

/* ---------- Dialogs ---------- */
let lastFocus: Element | null = null,
  tick: ReturnType<typeof setInterval> | undefined;
function open(html: string, cls = ''): void {
  if (!$('#ov').classList.contains('on')) lastFocus = document.activeElement;
  clearInterval(tick);
  $('#dlg').className = 'dlg' + (cls ? ' dlg-' + cls : '');
  $('#dlgBody').innerHTML = html;
  $('#ov').classList.add('on');
  $<HTMLButtonElement>('#ov .x').setAttribute('aria-label', tx('common.close'));
  $<HTMLButtonElement>('#ov .x').focus();
}
export function close(): void {
  $('#ov').classList.remove('on');
  clearInterval(tick);
  (lastFocus as HTMLElement | null)?.focus?.();
}
const seg = (name: string, items: [string, string][], on: string, extra = ''): string =>
  `<div class="seg ${extra}" data-set="${name}" role="group">${items.map(([v, label]) => `<button type="button" data-v="${v}" aria-pressed="${v === on}">${label}</button>`).join('')}</div>`;

/** Choosing the game: formation, length, mode, variant, language of the words. Each choice applies at once. */
function setupHtml(): string {
  const s = setup(),
    p = prefs();
  return `<h2 id="dlgH">${h('setup.title')}</h2>
    <h3>${h('setup.size')}</h3>${seg(
      'size',
      SIZES.map(z => [String(z), `${esc(sizeName(z))}<small>${z}</small>`]),
      String(s.size),
      'wide sizes',
    )}
    <h3>${h('setup.len')}</h3>${seg(
      'len',
      LENS.map(n => [String(n), String(n)]),
      String(s.len),
      'wide',
    )}
    <h3>${h('setup.mode')}</h3>${seg(
      'mode',
      [
        ['daily', h('mode.daily')],
        ['practice', h('mode.practice')],
      ],
      s.mode,
      'wide',
    )}
    ${
      s.size === 1
        ? ''
        : `<h3>${h('setup.variant')}</h3>${seg(
            'variant',
            [
              ['classic', h('variant.classic')],
              ['seq', h('variant.seq')],
            ],
            p.variant,
            'wide',
          )}`
    }
    <h3>${h('setup.words')}</h3>${seg(
      'lang',
      (Object.keys(WORD_LANG_NAMES) as WordLang[]).map(l => [l, WORD_LANG_NAMES[l]]),
      s.lang,
      'wide',
    )}
    <p class="hint">${h('setup.wordsHint')}</p>
    <div class="acts"><button class="btn" type="button" data-close>${h('setup.play')}</button></div>`;
}
function openSetup(): void {
  open(setupHtml(), 'setup');
}

function helpHtml(): string {
  const s = setup(),
    wl = s.lang;
  const ex = wl === 'fr' ? 'SORTE' : 'STORE',
    pat = [2, 0, 1, 0, 0];
  const formations = SIZES.map(
    z => `<li>${h('help.formation', { name: sizeName(z), count: z, rows: maxRows(z, s.len, 'classic') })}</li>`,
  ).join('');
  return `<h2 id="dlgH">${h('tool.help')}</h2>
    <p>${h('help.intro', { count: s.size, len: s.len, rows: rows() })}</p>
    ${s.size > 1 ? `<p>${h('help.each')}</p>` : ''}
    <div class="ex">${[...ex].map((c, i) => `<div class="tile s${pat[i]}">${c}</div>`).join('')}</div>
    <ul class="legend"><li>${h('help.green')}</li><li>${h('help.yellow')}</li><li>${h('help.grey')}</li></ul>
    <p>${h('help.words')}</p>
    <p>${h('help.edit')}</p>
    ${s.size > 1 ? `<p>${h('help.boards')}</p>` : ''}
    <p>${h('help.setup')}</p>
    <h3>${h('help.formations')}</h3><ul>${formations}</ul>
    <p>${h('help.short')}</p>
    <h3>${h('help.variants')}</h3><ul><li>${h('help.classic')}</li><li>${h('help.seq', { rows: maxRows(s.size === 1 ? 2 : s.size, s.len, 'seq') })}</li></ul>
    <p>${h('help.daily')}</p>`;
}
export function openHelp(): void {
  open(helpHtml(), 'help');
}

/** The address to play, in the shared text (the same wherever the page runs: a test server, pages.dev). */
const SITE = 'pluriel.descaps.ca';
/** The result to share: the formation and the challenge, each board's guess count, then the boards in colour. */
function resultText(): string {
  const s = setup();
  const title =
    `Pluriel ${sizeName(s.size)} ${s.lang.toUpperCase()}${s.len !== 5 ? ' · ' + tx('chip.letters', { n: s.len }) : ''}` +
    (s.mode === 'daily' ? ` · ${tx('game.no', { day: G.day! })}` : ` · ${tx('mode.practice').toLowerCase()}`) +
    (s.variant === 'seq' ? ` · ${tx('variant.seq')}` : '');
  return shareText(G, { title, score: `${isWon(G) ? G.guesses.length : 'X'}/${rows()}`, cols: cols(), site: SITE });
}
/** The system's share sheet (iPhone, iPad, Android, Safari on a Mac, Chrome and Edge on Windows): Messages,
 *  Messenger, Mail… Elsewhere, the result is copied. */
const canShare = (): boolean => typeof navigator.share === 'function';
async function shareResult(): Promise<void> {
  const text = resultText();
  if (canShare()) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast(tx('end.copied'), 1600);
  } catch {
    $('#resBox').insertAdjacentHTML('beforeend', `<textarea readonly class="share">${esc(text)}</textarea>`);
  }
}
const wiki = (w: string): string => `https://${setup().lang}.wiktionary.org/w/index.php?search=${encodeURIComponent(w.toLowerCase())}`;

export function openStats(): void {
  const s = setup(),
    done = over(),
    sa = solvedAt(G),
    won = isWon(G),
    M = G.answers.length,
    R = rows();
  let top = '';
  if (done) {
    const k = sa.filter(x => x >= 0).length;
    top += `<p>${won ? h('end.won', { total: M, n: G.guesses.length }) : h('end.lost', { total: M, k })}</p>`;
    top += `<div class="res${M > 4 ? ' big' : ''}${M === 1 ? ' one' : ''}">${G.answers.map((a, b) => `<a class="${sa[b]! < 0 ? 'lost' : ''}" href="${esc(wiki(solved(a)))}" target="_blank" rel="noopener"><span>${solutionSpellings(s.lang, s.len, a).join(' /<wbr> ')}</span><small>${sa[b]! >= 0 ? h('end.inN', { n: sa[b]! + 1 }) : h('end.missed')}</small></a>`).join('')}</div>`;
    top += `<div class="acts"><button class="btn" type="button" data-share>${h(canShare() ? 'end.share' : 'end.copy')}</button>${s.mode === 'practice' ? `<button class="btn alt" type="button" data-again>${h('end.again')}</button>` : `<button class="btn alt" type="button" data-train>${h('end.train')}</button>`}</div>`;
    if (s.mode === 'daily') top += '<div class="next" id="next"></div>';
    top += `<p class="hint">${h('end.wikiNote')}</p>`;
  }
  const st = progress().stats[gameKey(s)] ?? emptyStats();
  const title = done
    ? won
      ? h(`end.win${Math.max(0, Math.min(4, R - G.guesses.length))}` as 'end.win0')
      : h('end.almost')
    : h('tool.stats');
  const of = h('stats.of', {
    setup: `${sizeName(s.size)} · ${tx('chip.letters', { n: s.len })}`,
    mode: tx(`mode.${s.mode}`).toLowerCase(),
    variant: tx(`variant.${s.variant}`).toLowerCase(),
  });
  const nums = (
    [
      [st.played, 'stats.played'],
      [st.played ? Math.round((100 * st.won) / st.played) : 0, 'stats.won'],
      [st.streak, 'stats.streak'],
      [st.best, 'stats.best'],
    ] as const
  )
    .map(([v, l]) => `<div><b>${v}</b><span>${h(l)}</span></div>`)
    .join('');
  const mx = Math.max(1, ...Object.values(st.dist));
  let dist = '';
  for (let n = M; n <= R; n++) {
    const v = st.dist[n] || 0;
    dist += `<div class="${done && won && G.guesses.length === n ? 'me' : ''}"><span>${n}</span><i style="width:${Math.max(8, (100 * v) / mx)}%">${v}</i></div>`;
  }
  open(
    `<h2 id="dlgH">${title}</h2><div id="resBox">${top}</div><h3>${of}</h3><div class="stats">${nums}</div><h3>${h('stats.dist')}</h3><div class="dist">${dist}</div>`,
    'stats',
  );
  const next = document.getElementById('next');
  if (next) {
    const show = (): void => {
      const n = new Date(),
        m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1),
        x = Math.max(0, m.getTime() - n.getTime()) / 1000;
      const p = (v: number) => String(Math.floor(v)).padStart(2, '0');
      next.textContent = tx('end.next', { h: p(x / 3600), m: p((x % 3600) / 60), s: p(x % 60) });
    };
    show();
    tick = setInterval(show, 1000);
  }
}

function optsHtml(): string {
  const o = prefs().opts;
  const check = (id: string, on: boolean, label: string, hint: string) =>
    `<div class="opt"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><label for="${id}">${label}<small>${hint}</small></label></div>`;
  return `<h2 id="dlgH">${h('tool.opts')}</h2>
    <div class="opt"><span class="grow">${h('opts.language')}</span>${langMenu('dlg')}</div>
    ${check('oCount', o.count, h('opts.count'), h('opts.countHint'))}
    <div class="opt"><span class="grow">${h('opts.layout')}<small>${h('opts.layoutHint')}</small></span>${seg(
      'layout',
      [
        ['qwerty', 'QWERTY'],
        ['azerty', 'AZERTY'],
      ],
      o.layout,
      'lay',
    )}</div>
    ${check('oHard', o.hard, h('opts.hard'), h('opts.hardHint'))}`;
}
export function openOpts(): void {
  open(optsHtml(), 'opts');
}

/* ---------- Changes ---------- */
function newGame(): void {
  const s = setup();
  const g: Game = { answers: draw(answerList(s.lang, s.len), s.size, Math.random), guesses: [], done: false };
  touch(g);
  progress().games[gameKey(s)] = g;
  G = g;
  clear();
  keep();
  render();
}
function change(ch: Partial<{ lang: WordLang; size: Size; len: Len; mode: Mode; variant: Variant }>): void {
  const p = prefs();
  Object.assign(p, ch);
  touch(p);
  G = currentGame();
  clear();
  keep();
  render();
  if (ch.lang) renderFooter(ch.lang);
}
/** The progress changed (another device, signing in or out): the game is drawn again. */
export function reload(): void {
  G = currentGame();
  clear();
  render();
  loadWords();
}
/** Loads, ahead of the first guess, the words accepted (with why some are never drawn) and the French accents. */
function loadWords(): void {
  const { lang: wl, len } = setup();
  void guessList(wl, len);
  void loadSpellings(wl, len).then(arrived => {
    if (arrived && G.guesses.length) render();
  });
}

/** Sets the game's handlers, once. */
export function startGame(): void {
  G = currentGame();
  clear();
  keep();
  $('#bSetup').addEventListener('click', openSetup);
  $('#bHelp').addEventListener('click', openHelp);
  $('#bStats').addEventListener('click', () => openStats());
  $('#bOpts').addEventListener('click', openOpts);
  $('#ov').addEventListener('click', e => {
    const t = e.target as Element;
    if (t === $('#ov') || t.closest('[data-close]')) {
      close();
      return;
    }
    const b = t.closest<HTMLButtonElement>('[data-set] button');
    if (b) {
      const name = b.closest<HTMLElement>('[data-set]')!.dataset.set!,
        v = b.dataset.v!;
      if (name === 'layout') {
        prefs().opts.layout = v === 'azerty' ? 'azerty' : 'qwerty';
        touch(prefs());
        save();
        renderKb();
      } else change({ [name]: name === 'size' || name === 'len' ? +v : v });
      for (const x of b.parentElement!.children) x.setAttribute('aria-pressed', String(x === b));
      // Solo has no variant: the choice comes and goes with the formation.
      if (name === 'size') {
        $('#dlgBody').innerHTML = setupHtml();
        document.querySelector<HTMLElement>(`[data-set=size] [data-v="${v}"]`)?.focus();
      }
      return;
    }
    if (t.closest('[data-share]')) void shareResult();
    if (t.closest('[data-again]')) {
      close();
      newGame();
    }
    if (t.closest('[data-train]')) {
      close();
      change({ mode: 'practice' });
    }
  });
  $('#ov').addEventListener('change', e => {
    const t = e.target as HTMLInputElement,
      o = prefs().opts;
    if (t.id === 'oCount') {
      o.count = t.checked;
      touch(prefs());
      save();
      renderBoards();
    }
    if (t.id === 'oHard') {
      o.hard = t.checked;
      touch(prefs());
      save();
    }
  });
  $('#bNew').addEventListener('click', () => {
    const b = $<HTMLButtonElement>('#bNew');
    if (G.guesses.length && !over()) {
      if (!b.dataset.sure) {
        b.dataset.sure = '1';
        b.textContent = tx('game.giveUp');
        setTimeout(() => {
          delete b.dataset.sure;
          b.textContent = tx('game.newGame');
        }, 2500);
        return;
      }
      delete b.dataset.sure;
      count();
    }
    newGame();
  });
  // A tap on a tile of the word being typed puts the cursor there.
  const place = (e: Event): boolean => {
    const t = (e.target as Element).closest('.row.cur .tile');
    if (!t || over() || busy) return false;
    cur = moveTo(cur, [...t.parentElement!.children].indexOf(t));
    renderWord();
    return true;
  };
  $('#boards').addEventListener('click', place);
  $('#kb').addEventListener('click', e => {
    if (place(e)) return;
    const b = (e.target as Element).closest<HTMLElement>('[data-k]');
    if (b) {
      key(b.dataset.k!);
      b.blur();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && $('#ov').classList.contains('on')) {
      close();
      return;
    }
    if ($('#ov').classList.contains('on') || $('#game').hidden) return;
    const t = e.target as Element;
    if (t.closest?.('input,textarea,select,details')) return;
    // Typing leaves the button that has the focus (closing a dialog gives it back to the one that opened it): Enter
    // then plays the word instead of pressing that button again.
    const type = (c: string): void => {
      t.closest?.<HTMLElement>('button')?.blur();
      key(c);
    };
    if (e.key === 'Enter') {
      if (t.closest?.('button') && !t.closest('[data-k]')) return;
      e.preventDefault();
      key('ENTER');
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      type('BACK');
      return;
    }
    if (
      (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
      !e.defaultPrevented &&
      !t.closest?.('[data-app-switcher],[data-lang-picker],[role=menu]')
    ) {
      e.preventDefault();
      type(e.key === 'ArrowLeft' ? 'LEFT' : 'RIGHT');
      return;
    }
    if (e.key === ' ' && !t.closest?.('button,a,[role=menu]')) {
      e.preventDefault();
      key('RIGHT');
      return;
    }
    const c = e.key.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    if (/^[A-Z]$/.test(c)) type(c);
  });
  addEventListener('resize', () => {
    if (String(cols()) !== $('#boards').style.getPropertyValue('--cols') || showWord() !== !!document.querySelector('.word')) render();
  });
  // A new day while the page stays open: today's challenge.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && setup().mode === 'daily' && G.day !== dayNum()) reload();
  });
  render();
  loadWords();
  if (!prefs().seen) {
    // Not dated: the rules shown on a new device are not a choice, and never replace the options kept on the account.
    prefs().seen = true;
    save();
    openHelp();
  }
}
