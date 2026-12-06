export const pairKey = (a, b) => Math.min(a, b) * 1024 + Math.max(a, b);

export function fusionIndex(rows) {
  return new Map(rows.map(([a, b, result]) => [pairKey(a, b), result]));
}

export function chain(cards, index) {
  if (cards.length < 2 || cards.length > 5) throw new RangeError("Se necesitan de 2 a 5 cartas");
  let current = cards[0];
  const steps = [];
  for (const next of cards.slice(1)) {
    const fused = index.get(pairKey(current, next));
    steps.push({ first: current, second: next, result: fused ?? next, fused: fused !== undefined });
    current = fused ?? next;
  }
  return { result: current, steps };
}

export function bestOrders(cards, index, attack) {
  const orders = new Map();
  function walk(order, remaining) {
    if (!remaining.length) {
      const result = chain(order, index);
      const previous = orders.get(result.result);
      const successes = result.steps.filter(step => step.fused).length;
      if (successes && (!previous || successes > previous.successes)) {
        orders.set(result.result, { order, successes, ...result });
      }
      return;
    }
    for (const value of new Set(remaining)) {
      const next = [...remaining];
      next.splice(next.indexOf(value), 1);
      walk([...order, value], next);
    }
  }
  walk([], cards);
  return [...orders.values()].sort((a, b) => attack(b.result) - attack(a.result) || b.successes - a.successes);
}

export function assessCombo(hand, trace, card) {
  const result = card(trace.result);
  const highestAtk = Math.max(0, ...hand.map(id => card(id).atk ?? 0));
  const highestDef = Math.max(0, ...hand.map(id => card(id).def ?? 0));
  const successes = trace.steps.filter(step => step.fused).length;
  const failures = trace.steps.length - successes;
  if (!successes || !trace.steps.at(-1).fused) {
    return { label: 'Mal combo', tone: 'weak', note: successes
      ? 'La última carta reemplaza el resultado de la fusión anterior.'
      : 'Ningún par se fusiona. Solo queda la última carta.' };
  }
  if (result.atk == null) {
    return { label: 'Combo situacional', tone: 'situational', note: 'La carta final no tiene ATK ni DEF.' };
  }
  const atk = result.atk - highestAtk;
  const def = result.def - highestDef;
  if (atk >= 300 && !failures) {
    return { label: 'Buen combo', tone: 'good', note: `Ganas ${atk} ATK frente al material con mayor ataque.` };
  }
  if (atk <= 0 && def <= 0) {
    return { label: 'Mal combo', tone: 'weak', note: 'La carta final no supera el mejor ATK ni la mejor DEF de tus materiales.' };
  }
  const improvements = [atk > 0 && `+${atk} ATK`, def > 0 && `+${def} DEF`].filter(Boolean).join(' y ');
  const waste = failures ? ` Pierdes ${failures === 1 ? 'una carta' : failures + ' cartas'} en intentos fallidos.` : '';
  return { label: 'Combo situacional', tone: 'situational', note: `Ganas ${improvements} respecto al mejor valor de tus materiales.${waste}` };
}
