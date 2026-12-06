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
