import { effects, equipEffects } from './card-effects.js';
import { createFusionGroups } from './fusion-groups.js';
import { chain, bestOrders, fusionIndex, assessCombo } from './engine.js';

const $ = id => document.getElementById(id);
const escape = value => String(value).replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]);
const num = new Intl.NumberFormat('es-VE');
const pct = new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 4 });
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const idText = id => String(id).padStart(3, '0');
const types = {
  Aqua:'Acuático', Beast:'Bestia', 'Beast-Warrior':'Guerrero bestia', Dinosaur:'Dinosaurio',
  Dragon:'Dragón', Fairy:'Hada', Fiend:'Demonio', Fish:'Pez', Insect:'Insecto', Machine:'Máquina',
  Plant:'Planta', Pyro:'Piro', Reptile:'Reptil', Rock:'Roca', 'Sea Serpent':'Serpiente marina',
  Spellcaster:'Lanzador de conjuros', Thunder:'Trueno', Warrior:'Guerrero', 'Winged Beast':'Bestia alada',
  Zombie:'Zombi', Equip:'Equipo', Magic:'Magia', Ritual:'Ritual', Trap:'Trampa',
};
const ranks = ['S/A-POW', 'B/C/D', 'S/A-TEC'];
const state = {q:'', type:'', page:1, dq:'', duelist:'', rank:'', owned:'', cq:'',
  a:'Dragon', b:'Thunder', min:'', max:'', family:'Dragon', showRare:false, printedTypes:false, pick:'', hand:[], glitches:false};
const storageKey = 'fm-companion.collection.v1';
let collection = {};
try { collection = JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch {}
const cardDialog = $('card-dialog');
let activeCard;
let installPrompt;
let offlineReady = false;
addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
});
$('install').onclick = async () => {
  if (installPrompt) await installPrompt.prompt();
  installPrompt = undefined;
  $('install').hidden = true;
};
function connection() {
  $('connection').textContent = navigator.onLine ? (offlineReady ? 'Lista sin conexión' : '') : 'Sin conexión';
}
addEventListener('online', connection);
addEventListener('offline', connection);
connection();

async function start() {
  const response = await fetch('./data.json');
  if (!response.ok) throw new Error('No se pudo cargar la base');
  const [data, art, details] = await Promise.all([
    response.json(),
    fetch('./art.json').then(res => res.ok ? res.json() : {}).catch(() => ({})),
    fetch('./card-details.json').then(res => res.ok ? res.json() : {}).catch(() => ({})),
  ]);
  document.addEventListener('error', event => {
    if (event.target.matches?.('.card-art img')) event.target.hidden = true;
  }, true);
  const cards = data.cards.map(([id, name, type, atk, def, code, cost, level]) => ({
    id, name, type, atk, def, code, cost, level,
    search: normalize([idText(id), name, code, types[type], type].join(' ')),
  }));
  const byId = new Map(cards.map(card => [card.id, card]));
  const duelists = new Map(data.duelists);
  const completeIndex = fusionIndex([...data.fusions, ...data.glitches]);
  const regularIndex = fusionIndex(data.fusions);
  const byCard = new Map(cards.map(card => [card.id, []]));
  const partners = new Map(cards.map(card => [card.id, []]));
  const drops = data.drops.map(([who, rank, id, weight]) => ({who, rank, id, weight}))
    .sort((a,b) => b.weight - a.weight || a.who - b.who || a.rank - b.rank);
  for (const drop of drops) byCard.get(drop.id).push(drop);
  for (const [a,b,result] of data.fusions) {
    partners.get(a).push([b,result]);
    if (a !== b) partners.get(b).push([a,result]);
  }
  const matches = (card, query) => normalize(query).split(/\s+/).every(term => card.search.includes(term.replace(/^#/, '')));
  const cardLink = id => `<button class="card-link" data-card="${id}">${escape(byId.get(id).name)}</button>`;
  const options = (values, selected, blank) =>
    (blank ? `<option value="">${blank}</option>` : '') + values.map(([value, label]) =>
      `<option value="${escape(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escape(label)}</option>`).join('');
  const typeOptions = Object.entries(types).sort(([,a],[,b]) => a.localeCompare(b,'es'));
  const earlyDrop = new Map();
  for (const {who,id,weight} of drops) {
    if (who <= 7) earlyDrop.set(id, Math.max(earlyDrop.get(id) ?? 0, weight));
  }
  const extraGroups = {Female:'Mujer', Turtle:'Tortuga', AngelWinged:'Alas de ángel'};
  const familyOptions = [...Object.entries(extraGroups), ...typeOptions];
  const familyName = key => extraGroups[key] ?? types[key];
  const fusionGroups = createFusionGroups(cards, data.fusions);
  const sameGroups = (a,b,c,d) => a===c && b===d || a===d && b===c;
  const attackRules = {
    'Pyro|Warrior': {
      133: 'Ambos materiales por debajo de 1.100 ATK.',
      15: 'ATK más alto entre 1.100 y 1.799. Con Dragon Piper, el Guerrero necesita al menos 1.100 ATK.',
      473: 'ATK más alto entre 1.800 y 1.899.',
    },
    'Dragon|Thunder': {
      425: 'Ambos materiales por debajo de 1.600 ATK.',
      613: 'ATK más alto entre 1.600 y 2.799.',
    },
    'Dragon|Rock': {426: 'Ambos materiales por debajo de 2.000 ATK.'},
    'Dragon|Plant': {571: 'Ambos materiales por debajo de 2.100 ATK.'},
    'Plant|Zombie': {
      228: 'Ambos materiales por debajo de 1.000 ATK.',
      99: 'ATK más alto entre 1.000 y 1.799.',
    },
  };
  const attackRule = (a,b,result) => attackRules[[a,b].sort().join('|')]?.[result];
  const currentPage = () => {
    const hash = location.hash.slice(1);
    return ['cartas','drops','fusiones','calcular','coleccion'].includes(hash) ? hash : 'cartas';
  };
  const count = id => Number.isSafeInteger(collection[id]) && collection[id] > 0 ? collection[id] : 0;
  function qty(id) {
    const name = escape(byId.get(id).name);
    return `<span class="qty"><button data-qty="-1" data-id="${id}" aria-label="Quitar copia de ${name}" ${count(id) ? '' : 'disabled'}>−</button><output>${count(id)}</output><button data-qty="1" data-id="${id}" aria-label="Añadir copia de ${name}">+</button></span>`;
  }
  function artwork(card, size = '') {
    const image = art[card.id];
    const label = image?.[1] ? 'Impresión TCG' : 'Arte de Forbidden Memories';
    return `<figure class="card-art ${size}"><span aria-hidden="true">#${idText(card.id)}</span>
      ${image ? `<img src="${escape(image[0])}" alt="${escape(card.name)} · ${label}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}
      ${image?.[1] && size !== 'mini' ? '<figcaption>Arte TCG</figcaption>' : ''}</figure>`;
  }
  const stats = card => card.atk == null ? '<span class="hint">Sin ATK ni DEF</span>' :
    `<span class="stat">ATK <strong>${num.format(card.atk)}</strong></span><span class="stat">DEF <strong>${num.format(card.def)}</strong></span>`;
  function tile(card) {
    return `<article class="tile"><span class="meta">#${idText(card.id)} · ${types[card.type]}</span>
      ${artwork(card)}
      ${cardLink(card.id)}
      <small>${card.atk == null ? '' : `ATK ${card.atk} · DEF ${card.def} · `}${card.code ?? 'Sin código'}</small>
      <div class="line"><small>${card.cost == null ? 'Sin canje' : `★ ${num.format(card.cost)}`}</small>${qty(card.id)}</div></article>`;
  }
  const query = (id, label, placeholder) => `<label>${label}<input id="${id}" type="search" value="${escape(state[id])}" placeholder="${placeholder}" autocomplete="off"></label>`;
  function renderCards(ownedOnly) {
    $('view').innerHTML = `<h2>${ownedOnly ? 'Mi colección' : 'Cartas'}</h2>
      <div class="controls">${query('q','Buscar carta','Nombre, número o código')}
      <label>Tipo<select id="type">${options(typeOptions,state.type,'Todos los tipos')}</select></label>
      ${ownedOnly ? `<label>Estado<select id="owned">${options([['missing','Me faltan'],['all','Todas las cartas']],state.owned,'Tengo')}</select></label>` : ''}</div>
      <div id="results"></div>`;
    updateCards(ownedOnly);
  }
  function updateCards(ownedOnly) {
    const found = cards.filter(c => matches(c,state.q) && (!state.type || c.type === state.type)
      && (!ownedOnly || state.owned === 'all' || (state.owned === 'missing' ? !count(c.id) : count(c.id))));
    const total = Math.max(1, Math.ceil(found.length/36));
    state.page = Math.min(state.page,total);
    const list = found.slice((state.page-1)*36,state.page*36);
    const tracked = cards.filter(c => count(c.id));
    $('results').innerHTML = `<p class="hint" role="status">${ownedOnly
      ? `${tracked.length} de 722 cartas distintas · ${num.format(tracked.reduce((n,c)=>n+count(c.id),0))} copias guardadas en este dispositivo · `
      : ''}${num.format(found.length)} ${found.length === 1 ? 'resultado' : 'resultados'}</p>
      ${found.length ? `<div class="grid">${list.map(tile).join('')}</div>` : '<p>Sin cartas para estos filtros.</p>'}
      ${total > 1 ? `<div class="actions pager"><button data-page="-1" ${state.page===1?'disabled':''}>Anterior</button>
      <span>Página ${state.page} de ${total}</span><button data-page="1" ${state.page===total?'disabled':''}>Siguiente</button></div>` : ''}`;
  }
  function dropTable(list, showCard) {
    if (!list.length) return '<p>Sin premios registrados para esta búsqueda.</p>';
    return `<div class="table"><table><thead><tr>${showCard?'<th>Carta</th>':''}<th>Duelista</th><th>Rango</th><th>Probabilidad</th></tr></thead>
    <tbody>${list.map(({who,rank,id,weight}) => `<tr>${showCard?`<td>${cardLink(id)}</td>`:''}<td>${escape(duelists.get(who))}</td><td><span class="rank">${ranks[rank]}</span></td>
      <td>${pct.format(weight/2048)} <small>(${weight}/2048)</small></td></tr>`).join('')}</tbody></table></div>`;
  }
  function renderDrops() {
    $('view').innerHTML = `<h2>Premios por duelo</h2><p class="hint">Probabilidad por victoria para el rango seleccionado.</p>
      <div class="controls">${query('dq','Carta','Nombre, número o código')}
      <label>Duelista<select id="duelist">${options([...duelists],state.duelist,'Todos los duelistas')}</select></label>
      <label>Rango<select id="rank">${options(ranks.map((r,i)=>[i,r]),state.rank,'Todos los rangos')}</select></label></div><div id="results"></div>`;
    updateDrops();
  }
  function updateDrops() {
    const found = drops.filter(d => (!state.duelist || +state.duelist===d.who)
      && (state.rank === '' || +state.rank===d.rank) && matches(byId.get(d.id),state.dq));
    const total = Math.max(1,Math.ceil(found.length/60));
    state.page = Math.min(total,state.page);
    $('results').innerHTML = `<p class="hint" role="status">${num.format(found.length)} premios</p>
      ${dropTable(found.slice((state.page-1)*60,state.page*60),true)}
      ${total > 1 ? `<div class="actions pager"><button data-page="-1" ${state.page===1?'disabled':''}>Anterior</button>
      <span>Página ${state.page} de ${total}</span><button data-page="1" ${state.page===total?'disabled':''}>Siguiente</button></div>` : ''}`;
  }
  const attributes = {Dark:'Oscuridad', Light:'Luz', Earth:'Tierra', Water:'Agua', Fire:'Fuego', Wind:'Viento'};
  const stars = {Sun:'Sol', Moon:'Luna', Mercury:'Mercurio', Venus:'Venus', Mars:'Marte',
    Jupiter:'Júpiter', Saturn:'Saturno', Uranus:'Urano', Neptune:'Neptuno', Pluto:'Plutón'};
  const equipmentByMonster = new Map();
  for (const [equip, monsters] of Object.entries(details.equips ?? {})) {
    for (const id of monsters) {
      if (equipEffects[equip]) continue;
      if (!equipmentByMonster.has(id)) equipmentByMonster.set(id, []);
      equipmentByMonster.get(id).push(Number(equip));
    }
  }
  function describeCard(c) {
    const ritual = details.rituals?.[c.id];
    if (ritual) {
      const [result, ...materials] = ritual;
      return `<h3>Efecto en PS1</h3><p>Invoca a ${cardLink(result)}. Para activar el ritual, pon estos tres monstruos boca arriba en tu campo.</p>
        <ul>${materials.map(id => `<li>${cardLink(id)}</li>`).join('')}</ul>`;
    }
    if (c.type === 'Equip') {
      const bonus = c.id === 657 ? '1.000' : '500';
      const text = equipEffects[c.id] ?? `Aumenta en ${bonus} el ATK y la DEF de un monstruo compatible.`;
      const targets = equipEffects[c.id] ? [] : (details.equips?.[c.id] ?? []);
      return `<h3>Efecto en PS1</h3><p>${text}</p>
        ${targets.length ? `<details><summary>Monstruos compatibles (${targets.length})</summary>
        <div class="compatible-list">${targets.map(cardLink).join('')}</div></details>` : ''}`;
    }
    if (effects[c.id]) return `<h3>Efecto en PS1</h3><p>${effects[c.id]}</p>`;
    const profile = details.monsters?.[c.id];
    if (!profile) return '';
    const [attribute, first, second] = profile;
    const role = c.atk > c.def ? 'Tiene más ATK que DEF.' : c.def > c.atk
      ? 'Tiene más DEF que ATK.' : 'Tiene el mismo ATK y DEF.';
    const equips = equipmentByMonster.get(c.id) ?? [];
    return `<h3>Descripción</h3><p>Monstruo de tipo ${types[c.type]} y atributo ${attributes[attribute]}. ${role}</p>
      <p>Estrellas guardianas · <strong>${stars[first]}</strong> y <strong>${stars[second]}</strong></p>
      ${equips.length ? `<details><summary>Equipos compatibles (${equips.length})</summary>
      <div class="compatible-list">${equips.map(cardLink).join('')}</div></details>` : ''}`;
  }
  function showCard(id) {
    const c = byId.get(id);
    activeCard = id;
    const fusionRows = [...partners.get(id)].sort((a,b)=>(byId.get(b[1]).atk??0)-(byId.get(a[1]).atk??0));
    $('card-body').innerHTML = `<button class="close" data-close aria-label="Cerrar ficha">×</button>
      ${artwork(c,'detail-art')}
      <p class="meta">#${idText(id)} · ${types[c.type]}</p><h2 id="card-title">${escape(c.name)}</h2>
      <p>${c.atk == null ? '' : `ATK ${c.atk} · DEF ${c.def} · Nivel ${c.level}<br>`}
      Código ${c.code ? `<strong>${c.code}</strong>` : 'no disponible'} · ${c.cost == null ? 'Sin canje' : `★ ${num.format(c.cost)}`}</p>
      <div class="actions">${qty(id)}<button data-calc="${id}" ${state.hand.length>=5?'disabled':''}>Añadir a calculadora</button></div>
      <div class="stack"><section class="panel card-description">${describeCard(c)}</section><details class="group" open><summary>Drops (${byCard.get(id).length})</summary>${dropTable(byCard.get(id),false)}</details>
      <details class="group"><summary>Fusiones como material (${fusionRows.length})</summary>
      ${fusionRows.length ? `<div class="table"><table><thead><tr><th>Material</th><th>Resultado</th></tr></thead><tbody>
      ${fusionRows.map(([a,b])=>`<tr><td>${cardLink(a)}</td><td>${cardLink(b)}</td></tr>`).join('')}</tbody></table></div>` : '<p>Sin fusiones registradas.</p>'}</details></div>`;
    if (!cardDialog.open) cardDialog.showModal();
  }
  const common = [
    ['Rock','Female','Roca + Mujer puede dar Mystical Sand (2.100 ATK / 1.700 DEF). Ejemplo: Ancient Jar + Mystical Elf. Ver pares exactos muestra las cartas compatibles.'],
    ['Beast','Warrior','Busca Tiger Axe con materiales de ATK bajo. Algunas guerreras también pueden formar Nekogal #2.'],
    ['Dragon','Thunder','Si ambos materiales tienen menos de 1.600 ATK, busca Thunder Dragon. Si alguno tiene 1.600 ATK o más y ambos tienen menos de 2.800, busca Twin-headed Thunder Dragon.'],
    ['Dragon','Rock','La regla habitual da Stone D. cuando ambos materiales tienen menos de 2.000 ATK.'],
    ['Dragon','Plant','La regla habitual da B. Dragon Jungle King cuando ambos materiales tienen menos de 2.100 ATK.'],
    ['Warrior','Pyro','Compara el ATK más alto de los dos materiales. Masaki the Legendary Swordsman (1.100 ATK) + Dragon Piper (200 ATK) da Flame Swordsman.'],
    ['Dragon','Aqua','Busca Spike Seadra por debajo de 1.600 ATK y Kairyu-shin desde 1.600 hasta 1.799. Sea King Dragon está en Dragón + Tortuga.'],
  ];
  function renderFusions() {
    $('view').innerHTML = `<h2>Fusiones fáciles y comunes</h2>
      <p class="hint">Elige una familia para ver con qué combinarla. La lista común muestra resultados con al menos 12 pares válidos y prioriza ejemplos con buenos drops en los primeros duelos. La familia de fusión puede diferir del tipo de la ficha. Fire Kraken cuenta como Piro y Dragon Statue como Dragón en las recetas que usan esos grupos. Las condiciones de ATK corresponden a reglas generales. Comprueba las excepciones en los pares exactos.</p>
      <div class="controls"><label>Familia del material<select id="family">${options(familyOptions,state.family)}</select></label>
      <label class="toggle"><input id="showRare" type="checkbox" ${state.showRare?'checked':''}> Incluir combinaciones poco comunes</label></div>
      <div id="family-results" class="stack"></div>
      <h2 id="fusion-filters">Buscar pares exactos</h2>
      <p class="hint">El filtro de ATK se aplica al material más fuerte. Usa grupos de fusión para consultar las reglas generales. El modo por tipo impreso también permite buscar pares específicos.</p>
      <div class="actions">${common.map(([a,b])=>`<button data-recipe="${a}|${b}">${familyName(a)} + ${familyName(b)}</button>`).join('')}</div>
      <div class="controls"><label>Material 1<select id="a">${options(familyOptions,state.a)}</select></label>
      <label>Material 2<select id="b">${options(familyOptions,state.b)}</select></label>
      <label>ATK mínimo<input type="number" min="0" id="min" value="${escape(state.min)}" placeholder="Sin mínimo"></label>
      <label>ATK máximo<input type="number" min="0" id="max" value="${escape(state.max)}" placeholder="Sin máximo"></label></div>
      <div class="controls"><label class="toggle"><input id="printedTypes" type="checkbox" ${state.printedTypes?'checked':''}> Buscar por tipo impreso de ambas cartas</label></div>
      <div id="results" class="stack"></div>`;
    updateFamilyGuide();
    updateFusions();
  }
  function updateFamilyGuide() {
    const groups = new Map();
    const family = state.family;
    for (const [a,b,result] of data.fusions) {
      const first = byId.get(a), second = byId.get(b);
      const partners = new Set();
      for (const [left,right] of fusionGroups.recipes(first,second,result)) {
        if (left === family) partners.add(right);
        if (right === family) partners.add(left);
      }
      const odds = [earlyDrop.get(a) ?? 0, earlyDrop.get(b) ?? 0];
      const score = Math.min(...odds) * 10000 + Math.max(...odds);
      for (const partner of partners) {
        if (!groups.has(partner)) groups.set(partner, new Map());
        const results = groups.get(partner);
        if (!results.has(result)) results.set(result,{result, pairs:0, example:[a,b], score:-1});
        const row = results.get(result);
        row.pairs++;
        const exampleScore = attackRule(family,partner,result) && result === 15 && a === 40 && b === 293
          ? Infinity : score;
        if (exampleScore > row.score) Object.assign(row,{example:[a,b],score:exampleScore});
      }
    }
    const groupsToShow = [...groups].map(([partner,results]) => [
      partner, [...results.values()].filter(row => state.showRare || row.pairs >= 12)
        .sort((a,b) => b.pairs-a.pairs || a.result-b.result),
    ]).filter(([,rows]) => rows.length).sort(([a,rowsA],[b,rowsB]) => {
      if (family === 'Female' && (a === 'Rock' || b === 'Rock')) return a === 'Rock' ? -1 : 1;
      return rowsB[0].pairs-rowsA[0].pairs || familyName(a).localeCompare(familyName(b),'es');
    });
    $('family-results').innerHTML = groupsToShow.map(([partner,rows],i) => `<details class="group" ${i===0?'open':''}>
      <summary>${familyName(family)} + ${familyName(partner)} · ${rows.length} ${rows.length===1?'resultado':'resultados'}</summary>
      ${rows.map(({result,pairs,example:[a,b]})=>`<div class="suggestion">
        <div>${cardLink(result)} <span class="stats">${stats(byId.get(result))}</span>
        <small> · ${pairs} ${pairs===1?'par válido':'pares válidos'}</small>
        ${attackRule(family,partner,result) ? `<div class="fusion-condition">${attackRule(family,partner,result)}</div>` : ''}
        <div class="hint">Ejemplo · ${cardLink(a)} + ${cardLink(b)}</div></div>
        <button data-order="${a},${b}">Probar ejemplo</button>
      </div>`).join('')}
      <button class="family-pairs" data-recipe="${family}|${partner}" data-scroll-fusion>Ver pares exactos</button>
      </details>`).join('') || '<p>Sin resultados comunes para esta familia. Activa las combinaciones poco comunes para ver los demás pares.</p>';
  }
  function updateFusions() {
    const min = state.min === '' ? -Infinity : Number(state.min);
    const max = state.max === '' ? Infinity : Number(state.max);
    const groups = new Map();
    for (const [a,b,result] of data.fusions) {
      const first = byId.get(a), second = byId.get(b);
      const matches = state.printedTypes && !extraGroups[state.a] && !extraGroups[state.b]
        ? sameGroups(first.type,second.type,state.a,state.b)
        : fusionGroups.recipes(first,second,result).some(([left,right]) => sameGroups(left,right,state.a,state.b));
      if (!matches) continue;
      const attack = first.atk == null && second.atk == null ? null : Math.max(first.atk ?? 0,second.atk ?? 0);
      if (attack == null ? Number.isFinite(min) || Number.isFinite(max) : attack < min || attack > max) continue;
      if (!groups.has(result)) groups.set(result, []);
      groups.get(result).push([a,b,attack]);
    }
    const guide = !state.printedTypes && common.find(([a,b]) => (a===state.a && b===state.b)||(a===state.b && b===state.a));
    const groupHtml = [...groups].sort((a,b)=>b[1].length-a[1].length).map(([id,rows]) => {
      const atk = rows.map(row=>row[2]).filter(value=>value!=null);
      const observed = atk.length ? ` · ATK observado ${Math.min(...atk)}–${Math.max(...atk)}` : '';
      const condition = !state.printedTypes && attackRule(state.a,state.b,id);
      return `<div class="panel"><details data-pairs="${id}"><summary>${escape(byId.get(id).name)} · ${rows.length} pares${observed}</summary><div class="pair-list"></div></details>
        ${condition ? `<p class="fusion-condition">${condition}</p>` : ''}</div>`;
    });
    $('results').innerHTML = (guide ? `<p class="hint">${guide[2]}</p>` : '')
      + (min > max ? '<p>El ATK mínimo supera al máximo.</p>' : (groupHtml.join('') || '<p>Sin fusiones para estos tipos y valores de ATK.</p>'));
    for (const detail of $('results').querySelectorAll('[data-pairs]')) {
      detail.addEventListener('toggle', () => {
        const list = detail.querySelector('.pair-list');
        if (!detail.open || list.hasChildNodes()) return;
        const rows = groups.get(+detail.dataset.pairs);
        list.innerHTML = `<div class="table"><table><thead><tr><th>Material 1</th><th>Material 2</th><th>ATK mayor</th></tr></thead><tbody>
          ${rows.map(([a,b,atk])=>`<tr><td>${cardLink(a)}</td><td>${cardLink(b)}</td><td>${atk ?? '—'}</td></tr>`).join('')}</tbody></table></div>`;
      });
    }
  }
  function renderCalculator() {
    $('view').innerHTML = `<h2>Calculadora de fusiones</h2>
      <p class="hint">Elige de 2 a 5 cartas y ordénalas como en el juego. Si un par falla, la segunda carta pasa al siguiente intento. La calculadora simula fusiones de cartas. Los rituales y efectos de equipamiento quedan fuera de la simulación.</p>
      <div class="controls">${query('pick','Añadir material','Nombre, número o código')}</div><div id="picks" class="pick"></div>
      <div id="hand" class="stack"></div>`;
    updateCalculator();
  }
  function updatePicks() {
    const found = state.pick ? cards.filter(c=>matches(c,state.pick)).slice(0,8) : [];
    $('picks').innerHTML = state.hand.length>=5 ? '<p class="hint">Llegaste al límite de cinco cartas.</p>'
      : found.map(c=>`<button data-add="${c.id}">#${idText(c.id)} · ${escape(c.name)}${c.atk==null?'':` · ATK ${c.atk}`}</button>`).join('')
      || (state.pick ? '<p>Sin resultados.</p>' : '');
  }
  function updateCalculator() {
    updatePicks();
    const hand = state.hand;
    const index = state.glitches ? completeIndex : regularIndex;
    const trace = hand.length >= 2 ? chain(hand,index) : null;
    const final = trace && byId.get(trace.result);
    const rating = trace && assessCombo(hand, trace, id => byId.get(id));
    const failures = trace?.steps.filter(step => !step.fused).length ?? 0;
    const suggestions = trace ? bestOrders(hand,index,id=>byId.get(id).atk??-1)
      .filter(item => item.order.some((id, i) => id !== hand[i]))
      .filter(item => {
        const card = byId.get(item.result);
        const last = item.steps.at(-1);
        return last.fused && ((card.atk ?? -1) > (final.atk ?? -1)
          || ((card.atk ?? -1) === (final.atk ?? -1)
            && ((card.def ?? -1) > (final.def ?? -1) || item.steps.length - item.successes < failures)));
      }).slice(0, 3) : [];
    const missing = Math.max(0, hand.length - 2);
    const upgrades = trace ? [...new Set(hand)].flatMap(material =>
      partners.get(material).map(([partner, result]) => ({material, partner, result})))
      .filter(({partner, result, material}) => (byId.get(result).atk ?? -1) > (final.atk ?? -1)
        && (partner !== material || hand.filter(id => id === material).length > 1 || count(partner) > 1))
      .sort((a,b) => Number(Boolean(count(b.partner))) - Number(Boolean(count(a.partner)))
        || byId.get(b.result).atk - byId.get(a.result).atk)
      .filter((row, i, rows) => rows.findIndex(other => other.result === row.result) === i).slice(0,3) : [];
    $('hand').innerHTML = `<div class="panel stack"><strong>Materiales elegidos (${hand.length}/5)</strong>
      ${hand.map((id,i)=>`<div class="order"><span class="material">${artwork(byId.get(id),'mini')} ${i+1}. ${cardLink(id)}</span>
      <button data-move="-1" data-at="${i}" aria-label="Subir carta ${i+1}" ${i===0?'disabled':''}>↑</button>
      <button data-move="1" data-at="${i}" aria-label="Bajar carta ${i+1}" ${i===hand.length-1?'disabled':''}>↓</button>
      <button data-remove="${i}" aria-label="Quitar carta ${i+1}">×</button></div>`).join('')}
      <label class="toggle"><input id="glitches" type="checkbox" ${state.glitches?'checked':''}> Incluir las 15 fusiones por fallo del juego</label></div>
      ${trace ? `<div class="panel combo-result"><h3>Resultado del orden elegido</h3>
      <div class="result-layout">${artwork(final,'result-art')}<div>
      <p class="result">Carta final · ${cardLink(final.id)}</p>
      <div class="stats">${stats(final)}</div>
      <p class="rating ${rating.tone}">${rating.label}</p><p>${rating.note}</p></div></div>
      <details><summary>Ver pasos de fusión</summary><ol class="steps">
      ${trace.steps.map(s=>`<li>${cardLink(s.first)} + ${cardLink(s.second)} → ${s.fused?cardLink(s.result):`Sin fusión. Sigue ${cardLink(s.result)}.`}</li>`).join('')}</ol></details></div>
      <div class="panel"><h3>Sugerencias</h3>
      ${suggestions.map(s=>`<div class="suggestion">${cardLink(s.result)} <span class="stats">${stats(byId.get(s.result))}</span>
      <p class="hint">${s.order.map(id=>escape(byId.get(id).name)).join(' → ')}</p>
      <button data-order="${s.order.join(',')}">Aplicar orden</button></div>`).join('')}
      ${upgrades.map(({material,partner,result})=>`<div class="suggestion">
      <div>${cardLink(material)} + ${cardLink(partner)} → ${cardLink(result)}</div>
      <span class="stats">${stats(byId.get(result))}</span>
      ${count(partner) ? '<small>En tu colección</small>' : ''}
      <button data-order="${material},${partner}">Probar este par</button>
      </div>`).join('')}
      ${!suggestions.length && !upgrades.length ? '<p class="hint">No se encontró un orden ni un par sugerido con mejor resultado para estos materiales.</p>' : ''}
      ${missing && upgrades.length ? '<small>Probar un par sustituye los materiales elegidos en la calculadora.</small>' : ''}
      <details><summary>Cómo se evalúa el combo</summary><p class="hint">Se comparan el ATK y la DEF base de la carta final con los valores más altos de tus materiales. Un buen combo suma al menos 300 ATK sin intentos fallidos. La nota no considera al rival ni las estrellas guardianas.</p></details></div>`
      : '<p class="hint">Añade al menos dos cartas para calcular.</p>'}`;
  }
  function render() {
    const page = currentPage();
    document.querySelectorAll('nav a').forEach(link => {
      if (link.hash === '#' + page) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    if (page === 'drops') renderDrops();
    else if (page === 'fusiones') renderFusions();
    else if (page === 'calcular') renderCalculator();
    else renderCards(page === 'coleccion');
  }
  function refreshResults() {
    const page = currentPage();
    if (page==='drops') updateDrops();
    else if (page==='fusiones') updateFusions();
    else if (page==='calcular') updateCalculator();
    else updateCards(page==='coleccion');
  }
  addEventListener('hashchange',()=>{ state.page=1; render(); });
  $('view').addEventListener('input',event=>{
    const el = event.target;
    if (!(el.id in state)) return;
    state[el.id] = el.type==='checkbox' ? el.checked : el.value;
    state.page=1;
    if (el.id==='pick') updatePicks();
    else if (el.id==='family' || el.id==='showRare') updateFamilyGuide();
    else refreshResults();
  });
  document.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (d.card) showCard(+d.card);
    if ('close' in d) cardDialog.close();
    if (d.qty) {
      const id = +d.id;
      const next = Math.max(0,count(id)+Number(d.qty));
      const updated = {...collection};
      if (next) updated[id]=next;
      else delete updated[id];
      try {
        localStorage.setItem(storageKey,JSON.stringify(updated));
      } catch {
        $('connection').textContent = 'No se pudo guardar la colección';
        return;
      }
      collection = updated;
      if (cardDialog.open) {
        const currentQty = $('card-body').querySelector('.qty');
        currentQty.outerHTML = qty(activeCard);
        $('card-body').querySelector(`[data-qty="${d.qty}"]:not(:disabled)`)?.focus();
      }
      if (['cartas','coleccion'].includes(currentPage())) {
        refreshResults();
        if (!cardDialog.open) {
          ($('view').querySelector(`[data-id="${id}"][data-qty="${d.qty}"]:not(:disabled)`)
            ?? $('view').querySelector('#q'))?.focus();
        }
      }
    }
    if (d.page) {
      state.page += Number(d.page);
      refreshResults();
      $('view').scrollIntoView({block:'start'});
    }
    if (d.recipe) {
      [state.a,state.b] = d.recipe.split('|');
      state.min = state.max = '';
      state.printedTypes = false;
      renderFusions();
      if ('scrollFusion' in d) $('fusion-filters').scrollIntoView({block:'start'});
    }
    if ((d.add || d.calc) && state.hand.length < 5) {
      state.hand.push(+(d.add || d.calc));
      state.pick = '';
      if (d.calc) cardDialog.close();
      if (currentPage() !== 'calcular') location.hash = 'calcular';
      else {
        $('pick').value = '';
        updateCalculator();
        $('pick').focus();
      }
    }
    if (d.order) {
      state.hand = d.order.split(',').map(Number);
      if (currentPage() !== 'calcular') {
        state.pick = '';
        location.hash = 'calcular';
      } else {
        updateCalculator();
        $('hand').querySelector('.combo-result')?.scrollIntoView({block:'nearest'});
      }
    }
    if (d.remove !== undefined) {
      state.hand.splice(+d.remove,1);
      updateCalculator();
    }
    if (d.move) {
      const at = +d.at, target = at + Number(d.move);
      if (target < 0 || target >= state.hand.length) return;
      [state.hand[target],state.hand[at]] = [state.hand[at],state.hand[target]];
      updateCalculator();
      $('hand').querySelector(`[data-at="${target}"][data-move="${d.move}"]:not(:disabled)`)?.focus();
    }
  });
  render();
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      offlineReady = true;
      connection();
    } catch {
      $('connection').textContent = 'Modo offline no disponible';
    }
  }
}
start().catch(error => {
  console.error(error);
  $('view').textContent = 'No se pudo cargar la base. Recarga con conexión a internet.';
});
