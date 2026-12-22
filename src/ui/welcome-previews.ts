/**
 * Small pictures for the welcome tour, drawn with the app's own components (same classes, real sprites) so they
 * always look like the current UI, in light and dark mode. The content is a sample matchup: "Floette Balance"
 * against "Eric Rios". They are decorative: inert, hidden from screen readers (each step's text says the same).
 */
import { regulationOf } from '../domain/regulation.ts';
import { esc } from './dom.ts';
import { itemIcon, monIcon } from './icons.ts';
import { ICON_CHEVRON, ICON_COPY } from './views/result-card.ts';

const MY_TEAM = [
  ['Rillaboom', 'Miracle Seed'], ['Aerodactyl-Mega', 'Aerodactylite'], ['Sneasler', 'Grassy Seed'],
  ['Floette-Mega', 'Floettite'], ['Kingambit', 'Life Orb'], ['Kommo-o', 'Leftovers'],
] as const;
const OPP_TEAM = [
  ['Gholdengo', 'Life Orb'], ['Volcarona', 'Rocky Helmet'], ['Garchomp-Mega-Z', 'Garchompite Z'],
  ['Incineroar', 'Sitrus Berry'], ['Rillaboom', 'Miracle Seed'], ['Raichu-Mega-Y', 'Raichunite Y'],
] as const;

const strip = (team: readonly (readonly [string, string])[]): string =>
  `<div class="team-strip">${team.map(([mon, item]) => `<div class="cell">${monIcon(mon)}${itemIcon(item, 'xs')}</div>`).join('')}</div>`;

const teamBox = (side: 'me' | 'opp', title: string, team: readonly (readonly [string, string])[]): string =>
  `<div class="box ${side}"><div class="box-head"><span class="t">${esc(title)}</span></div>${strip(team)}</div>`;

/** Lead and back slots; a Mega in the paste starts the battle in base form, as on the real screen. */
const slots = (side: 'me' | 'opp', lead: [string, string], back: [string, string]): string => {
  const slot = (name: string): string => `<div class="slot filled">${monIcon(name, 'sm')}<span class="nm">${esc(name)}</span></div>`;
  return `<div class="box ${side}"><div class="box-head"><span class="t">${side === 'me' ? 'Your lead and back' : 'Opponent lead and back'}</span></div>
    <div class="slots-label">Lead</div><div class="slots">${slot(lead[0])}${slot(lead[1])}</div>
    <div class="slots-label">Back</div><div class="slots">${slot(back[0])}${slot(back[1])}</div></div>`;
};

const act = (side: 'me' | 'opp', mon: string, move: string, target = ''): string =>
  `<div class="act ${side}">${monIcon(mon, 'xs')}<div class="txt"><div class="mv">${esc(move)}</div>${target ? `<div class="tg">→ ${esc(target)}</div>` : ''}</div></div>`;

const turnCard = (title: string, mine: string[], theirs: string[], extra = '', cls = '', head = ''): string =>
  `<div class="turn ${cls}"><div class="turn-head"><span class="ttl">${esc(title)}</span><span class="spacer"></span>${head}</div>
    <div class="acts"><div class="col">${mine.join('')}</div><div class="col">${theirs.join('')}</div></div>${extra}</div>`;

const miniHp = (mon: string, pct: number): string =>
  `<span class="mini-hp ${pct ? '' : 'ko'}">${monIcon(mon, 'xs')}${pct ? `<span class="hp-bar"><i class="ok" data-w="${pct}"></i></span>` : '<span class="ko-tag">KO</span>'}</span>`;

const TURN_1_ME = [act('me', 'Rillaboom', 'Wood Hammer', 'Raichu'), act('me', 'Kommo-o', 'Flamethrower', 'Gholdengo')];
const TURN_1_OPP = [act('opp', 'Gholdengo', 'Nasty Plot'), act('opp', 'Raichu', 'Mega + Fake Out', 'Kommo-o')];
const TURN_1_SUMMARY = `<div class="sum-hp"><div class="me">${miniHp('Rillaboom', 100)}${miniHp('Kommo-o', 92)}</div><div class="opp">${miniHp('Gholdengo', 100)}${miniHp('Raichu-Mega-Y', 0)}</div></div>
  <div class="fx-strip"><span class="fx">Grassy Terrain<small>4 left</small></span></div>`;

export const PREVIEWS = {
  /** The matchup this tour uses as its example. */
  hello: `<div class="pv-row">${teamBox('me', 'Floette Balance', MY_TEAM)}<span class="pv-vs">vs</span>${teamBox('opp', 'Eric Rios', OPP_TEAM)}</div>`,

  /** The sidebar folder and the team it holds. */
  team: `<div class="pv-row">
    <div class="pv-side"><div class="folder open"><div class="folder-row"><span class="caret">▸</span><span class="name">Floette Balance</span><span class="count">1</span></div>
      <div class="plans"><div class="plan-row active"><span class="name">vs Eric Rios</span></div><div class="add-plan">+ New gameplan</div></div></div></div>
    ${teamBox('me', 'Floette Balance', MY_TEAM)}</div>`,

  /** The opponent's team and two tabs with different backs. */
  tabs: `<div class="pv-col">${teamBox('opp', 'Eric Rios', OPP_TEAM)}
    <div class="tabbar pv-tabs"><span class="tab-add">+</span><div class="sheet-tabs">
      <div class="sheet-tab on"><span class="nm">Plan 1</span><span class="tab-menu">▾</span></div><div class="sheet-tab"><span class="nm">Plan 2</span></div></div></div></div>`,

  /** Leads and backs, then two alternative first turns. */
  turns: `<div class="pv-row pv-top">${slots('me', ['Rillaboom', 'Kommo-o'], ['Aerodactyl', 'Sneasler'])}
    <div class="pv-col">${turnCard('Turn 1', TURN_1_ME, TURN_1_OPP)}
      ${turnCard('Turn 1', [act('me', 'Rillaboom', 'Fake Out', 'Gholdengo'), act('me', 'Kommo-o', 'Clangorous Soul')], [act('opp', 'Gholdengo', 'Nasty Plot'), act('opp', 'Raichu', 'Focus Blast', 'Rillaboom')], '', 'pv-alt')}</div></div>`,

  /** A turn card with who is left, and its open log. */
  results: turnCard('Turn 1', TURN_1_ME, TURN_1_OPP, `${TURN_1_SUMMARY}
    <div class="turn-result"><ol class="res-log">
      <li class="me">${monIcon('Rillaboom', 'xs')}<div class="txt"><b>Wood Hammer</b><div class="tgt">→ ${monIcon('Raichu-Mega-Y', 'xs')} Raichu-Mega-Y <span class="dmg">147.9–174.9%</span> <span class="ko-tag">KO</span></div></div></li>
    </ol></div>`, 'open', `<span class="card-btn expand open">${ICON_CHEVRON}</span>`),
} as const;

const ICON_CURSOR = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8-6 1.5L10 19Z" fill="#fff" stroke="#181b2b" stroke-width="1.6" stroke-linejoin="round"/></svg>';

/**
 * A number that counts up in four steps as the editor preview's slider moves (Kingambit's Attack at 20, 24, 28 and
 * 32 Stat Points); the steps are stacked and shown one at a time (`.pv-te-s0`…`s3`).
 */
const steps = (values: readonly [string, string, string, string]): string =>
  `<span class="pv-swap">${values.map((v, i) => `<span class="pv-te-s${i}">${esc(v)}</span>`).join('')}</span>`;

/** Some of the Pokémon Regulation M-D adds, with the name to show: the Megas first. */
const MD_MONS = [
  ['Heatran-Mega', 'Mega Heatran'], ['Tatsugiri-Curly-Mega', 'Mega Tatsugiri'], ['Latios-Mega', 'Mega Latios'], ['Latias-Mega', 'Mega Latias'],
  ['Flamigo', 'Flamigo'], ['Dondozo', 'Dondozo'], ['Regieleki', 'Regieleki'], ['Flygon', 'Flygon'],
] as const;

/** Pictures for the "What's new" box (news.ts); each one loops a short animation of the feature. */
export const NEWS_PREVIEWS = {
  /** The pointer presses a turn card's copy button and the copy slides in right beside it. */
  copyTurn: `<div class="pv-row pv-top pv-copy">
    ${turnCard('Turn 1', TURN_1_ME, TURN_1_OPP, '', '', `<span class="card-btn pv-copy-btn">${ICON_COPY}<span class="pv-cursor">${ICON_CURSOR}</span></span><span class="card-btn">${ICON_CHEVRON}</span>`)}
    ${turnCard('Turn 1', TURN_1_ME, TURN_1_OPP, '', 'selected pv-copy-new', `<span class="card-btn">${ICON_COPY}</span><span class="card-btn">${ICON_CHEVRON}</span>`)}
  </div>`,

  /**
   * The top of a phone showing the Path view: the pointer taps the fork's second alternative, which lights up, and
   * the turn below changes to that line.
   */
  mobile: `<div class="pv-phone">
    <div class="pv-ph-bar"><span class="pv-ph-menu" aria-hidden="true"></span><b>vs Golisopod Rain</b><span class="pv-ph-btn">Share</span></div>
    <div class="pv-ph-seg"><span class="on">Path</span><span>Overview</span></div>
    <div class="pv-ph-fork">Turn 2: 2 alternatives</div>
    <div class="pv-ph-chips"><span class="pv-chip pv-chip-a">If Drill Run</span><span class="pv-chip pv-chip-b">If Leech Life<span class="pv-cursor">${ICON_CURSOR}</span></span></div>
    <div class="pv-ph-cards">
      ${turnCard('Turn 2', [act('me', 'Kingambit', 'Kowtow Cleave', 'Golisopod'), act('me', 'Kommo-o', 'Flamethrower', 'Golisopod')], [act('opp', 'Golisopod-Mega', 'Drill Run', 'Kingambit'), act('opp', 'Politoed', 'Ice Beam', 'Kommo-o')], '', 'pv-card-a')}
      ${turnCard('Turn 2', [act('me', 'Kingambit', 'Kowtow Cleave', 'Golisopod'), act('me', 'Kommo-o', 'Flamethrower', 'Golisopod')], [act('opp', 'Golisopod-Mega', 'Leech Life', 'Kingambit'), act('opp', 'Politoed', 'Ice Beam', 'Kommo-o')], '', 'pv-card-b')}
    </div>
  </div>`,

  /**
   * The team screen's editor: the pointer opens a move field, types "kow" and picks Kowtow Cleave, and the card's
   * moves change with a "Saved" tick; then it drags the Atk slider from 20 to 32 points, and the total and the final
   * stat follow. Text that changes is stacked in `.pv-swap` and cross-faded.
   */
  teamEditor: `<div class="pv-row pv-top pv-te">
    <div class="mon-card editing">${monIcon('Kingambit')}<span class="meta">
      <span class="sp">Kingambit <span class="chip">Editing</span></span>
      <span class="sub">${itemIcon('Black Glasses', 'xs')}Black Glasses</span><span class="sub">Defiant</span>
      <span class="moves">Sucker Punch · Iron Head · Protect · <span class="pv-swap"><span class="pv-te-old">Low Kick</span><span class="pv-te-new">Kowtow Cleave</span></span></span>
      <span class="saved-note pv-te-new"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Saved</span></span></div>
    <div class="mon-editor pv-te-ed">
      <span class="me-label">Move 4</span>
      <div class="cb"><div class="cb-box pv-te-field">
        <span class="pv-swap"><span class="type-dot t-fighting pv-te-old"></span><span class="type-dot t-dark pv-te-done"></span></span>
        <span class="pv-swap pv-te-text"><span class="pv-te-first">Low Kick</span><span class="pv-te-typed">kow<i class="pv-caret"></i></span><span class="pv-te-done">Kowtow Cleave</span></span>
        <span class="pv-cursor pv-te-cur1">${ICON_CURSOR}</span></div>
        <div class="cb-list pv-te-list"><div class="cb-opt" aria-selected="true"><span class="type-dot t-dark"></span><span class="nm">Kowtow Cleave</span><span class="sub">Dark · Physical · 85</span></div></div></div>
      <div class="sp-head"><span class="me-label">Stat Points</span><span class="spacer"></span><strong class="sp-total">${steps(['54 / 66', '58 / 66', '62 / 66', '66 / 66'])}</strong></div>
      <div class="pv-te-sp"><span class="sp-stat up">Atk +</span>
        <span class="sp-num">${steps(['20', '24', '28', '32'])}</span>
        <span class="pv-track"><span class="pv-fill"></span><span class="pv-thumb"><span class="pv-cursor pv-te-cur2">${ICON_CURSOR}</span></span></span>
        <span class="sp-final">${steps(['192', '196', '201', '205'])}</span></div>
    </div>
  </div>`,

  /**
   * A team's regulation goes from M-C to M-D: the pointer presses the regulation list, its name changes, and some of
   * the Pokémon M-D adds pop in one after the other.
   */
  regulationMD: `<div class="pv-md">
    <div class="pv-md-pick"><span class="pv-swap"><span class="pv-md-old">${esc(regulationOf('MC').label)}</span><span class="pv-md-new">${esc(regulationOf('MD').label)}</span></span>${ICON_CHEVRON}<span class="pv-cursor">${ICON_CURSOR}</span></div>
    <div class="pv-md-grid">${MD_MONS.map(([mon, name], i) => `<div class="pv-md-mon pv-md-m${i}">${monIcon(mon)}<span>${esc(name)}</span></div>`).join('')}</div>
  </div>`,
} as const;
