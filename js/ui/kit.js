// The component kit: small functions that return markup. Every screen is built
// from these, so a control looks and behaves the same everywhere.
import { ITEM, RARITY } from '../data/items.js';
import { EVENTS } from '../data/events.js';
import { BOSSES } from '../game/boss.js';
import { universeOf } from '../data/universes.js';
import { levelOf } from '../meta/level.js';

export const fmt = n => Math.round(n).toLocaleString('en');
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
export const clockTime = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

// Line icons on a 24 grid, one weight, square joints like the bricks.
const PATHS = {
  lock: 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 14.5v2', tick: 'M5 12.5l4.5 4.5L19 7.5', back: 'M14.5 5l-7 7 7 7', next: 'M9.5 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18',
  home: 'M12 2.5l1.8 1.8L12 6.1l-1.8-1.8zM8.5 8.5h7v4h-7zM7 12.5h10v4H7zM5 16.5h14v4H5zM12 12.5v4', play: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  events: 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z', ranks: 'M9 20.5v-15h6v15M3 20.5v-9h6M15 9h6v11.5M2 20.5h20', profile: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5v-1.5a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4v1.5',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10 21h4', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', share: 'M12 15V4M8 7.5L12 3.5l4 4M6 12H5v8h14v-8h-1', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2', book: 'M4 5c4-1.5 6-.5 8 1 2-1.5 4-2.5 8-1v14c-4-1.5-6-.5-8 1-2-1.5-4-2.5-8-1zM12 6v14',
};
export const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
export const star = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>`;
export const stars = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => star(n >= i)).join('')}</span>`;
export const gems = n => `<span class="purse"><i class="gem"></i>${fmt(n)}<span class="sr"> shards</span></span>`;
export const xpTag = n => `<span class="xp">${fmt(n)} XP</span>`;
export const pay = ({ shards, xp, item }) => `<span class="pay">${shards ? gems(shards) : ''}${xp ? xpTag(xp) : ''}${item ? `<span class="piece">${ITEM[item].name}</span>` : ''}</span>`;

export const art = (kind, id, w, h) => `<canvas data-art="${kind}" data-id="${id}" width="${w}" height="${h}" style="width:${w}px;height:${h}px" aria-hidden="true"></canvas>`;
export const artFill = (kind, id, cls = '') => `<canvas data-art="${kind}" data-id="${id}" data-fit class="${cls}" aria-hidden="true"></canvas>`;
// A window onto a mode's place: its living backdrop fills the whole control.
export const portal = (id, attr, inner, { cls = '', k = 0 } = {}) => `<button class="portal m-${id} ${cls}" style="--k:${k}" ${attr}><canvas data-live="${universeOf(id)}" aria-hidden="true"></canvas><span class="in">${inner}</span></button>`;
export const portrait = (look, size) => art('portrait', `${look.avatar}/${look.frame}`, size, size);

export const spec = s => `data-play='${esc(JSON.stringify(s))}'`;
export const claim = (what, label) => `<button class="btn gold small" data-claim="${what}" aria-label="Claim: ${esc(label)}">Claim</button>`;
export const meter = (v, n, label, cls = '') => `<div class="bar ${cls}" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${Math.floor(v)}" aria-valuemin="0" aria-valuemax="${n}"><i style="width:${Math.min(100, (v / n) * 100)}%"></i></div>`;
export const tag = (text, cls = '') => `<span class="tag ${cls}">${text}</span>`;
export const empty = (title, text, action = '') => `<div class="empty"><b>${title}</b><p>${text}</p>${action}</div>`;

// Page heading. `back` is the screen the arrow returns to; hub pages have none.
export const top = (title, back, side = '') => `<div class="top">${back ? `<button class="icon" data-go="${back}" data-back aria-label="Back">${icon('back')}</button>` : ''}<h2>${title}</h2>${side}</div>`;
export const tabs = (now, list) => `<div class="tabs" role="tablist">${list.map(([id, name, dot]) => `<button role="tab" data-go="${id}" aria-selected="${id === now}">${name}${dot ? '<i class="dot"></i>' : ''}</button>`).join('')}</div>`;

// One daily task or event mission.
export const task = (q, what, reward, kind = '') => `<li class="task ${q.claimed ? 'claimed' : q.done ? 'ready' : ''}">
  <div class="task-text"><b>${q.name}</b><p>${q.about}</p></div>
  <div class="task-side">${q.claimed ? `<span class="done">${icon('tick')}Claimed</span>` : q.done ? claim(what, q.name) : reward}</div>
  ${q.claimed ? '' : `<div class="task-bar">${meter(q.v, q.n, `${q.name}: ${fmt(Math.floor(q.v))} of ${fmt(q.n)}`)}<span>${fmt(Math.floor(q.v))} / ${fmt(q.n)}</span></div>`}${kind}</li>`;

export const rarity = r => `<span class="rarity ${r}"><i></i>${RARITY[r]}</span>`;
export function sourceOf(item) {
  const f = item.from;
  if (!f) return `${fmt(item.cost)} shards`;
  if (f.level) return `Reach level ${f.level}`;
  if (f.event) return `${EVENTS.find(e => e.id === f.event).name} reward track`;
  if (f.calendar) return 'Day 7 of the reward shelf';
  if (['fortress', 'core', 'fracture', 'overlord'].includes(f.boss)) return `Defeat ${BOSSES[f.boss].name.replace(/^The /, 'the ')} in a Chaos Run`;
  if (f.boss) return f.boss === 'potter' ? 'Defeat a hidden boss' : `Defeat ${BOSSES[f.boss].name.replace(/^The /, 'the ')}`;
  if (f.secret) return 'Hidden. Look around.';
  return 'Yours from the start';
}

const NAV = [['home', 'Home', 'home'], ['modes', 'Play', 'play'], ['events', 'Events', 'events'], ['ranks', 'Compete', 'ranks'], ['profile', 'Profile', 'profile']];
export const TAB_OF = { home: 'home', daily: 'home', chaos: 'modes', modes: 'modes', stages: 'modes', missions: 'modes', bosses: 'modes', lab: 'modes', events: 'events', ranks: 'ranks', duels: 'ranks', records: 'ranks', profile: 'profile', achievements: 'profile', collection: 'profile', stats: 'profile' };

// The header and main navigation, shared by every menu page. `was` is the tab
// the light slides from.
export function chrome(d, screen, alerts, was = screen) {
  const at = s => NAV.findIndex(n => n[0] === TAB_OF[s]);
  const l = levelOf(d.xp);
  const tab = TAB_OF[screen];
  const dots = new Set(alerts.map(a => (a.tab === 'play' ? 'modes' : a.tab)));
  return `<button class="plate" data-go="profile" aria-label="Profile: ${esc(d.name || 'Player')}, level ${l.level}">${portrait(d.look, 48)}<span class="plate-text"><b>${esc(d.name || 'Player')}</b><span>Level ${l.level}</span>${meter(l.into, l.need, `${fmt(l.into)} of ${fmt(l.need)} XP`, 'thin')}</span></button>
    <nav aria-label="Main">${tab ? `<i class="mark-at" style="--at:${at(screen)};--was:${TAB_OF[was] ? at(was) : at(screen)}"></i>` : ''}${NAV.map(([id, name, ic]) => `<button data-go="${id}" ${tab === id ? 'aria-current="page"' : ''}>${icon(ic)}<span>${name}</span>${dots.has(id) ? '<i class="dot"></i><span class="sr">, something to collect</span>' : ''}</button>`).join('')}</nav>
    <div class="head-side">${gems(d.shards)}<button class="icon" data-act="alerts" aria-label="Notifications: ${alerts.length}">${icon('bell')}${alerts.length ? `<i class="dot num">${alerts.length}</i>` : ''}</button><button class="icon" data-go="settings" aria-label="Settings">${icon('gear')}</button></div>`;
}
