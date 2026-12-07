import { createFusionGroups } from '../public/fusion-groups.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bestOrders, chain, fusionIndex, pairKey, assessCombo } from '../public/engine.js';

const data = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url)));
const index = fusionIndex(data.fusions);

test('audited catalogue and drops preserve their identifiers and weights', () => {
  assert.deepEqual(data.cards.map(([id]) => id), Array.from({length:722},(_,i)=>i+1));
  assert.equal(data.cards[16][5], '08124921');
  assert.equal(data.duelists.length, 39);
  assert.equal(data.audit.matchedDropPools, 117);
  const pools = new Map();
  for (const [duelist, rank, card, weight] of data.drops) {
    assert.ok(card >= 1 && card <= 722);
    const key = `${duelist}/${rank}`;
    pools.set(key, (pools.get(key) ?? 0) + weight);
  }
  assert.equal(pools.size,117);
  assert.ok([...pools.values()].every(total => total === 2048));
});

test('classic fusion, reset on failure, and five material limit', () => {
  assert.equal(index.size,25131);
  assert.equal(index.get(pairKey(4,425)),613);
  assert.equal(chain([1,4,425],index).result,613);
  assert.equal(chain([1,4,425],index).steps[0].fused,false);
  assert.equal(chain([1,4,425,4,425],index).steps.length,4);
  assert.throws(()=>chain([1,2,3,4,5,6],index),RangeError);
  assert.ok(bestOrders([425,1,4],index,id=>data.cards[id-1][3]??0).some(result=>result.result===613));
});

test('optional glitch fusions remain separate', () => {
  assert.equal(data.glitches.length,15);
  assert.equal(index.has(pairKey(23,147)), false);
  assert.equal(fusionIndex([...data.fusions,...data.glitches]).get(pairKey(23,147)),4);
});

test('combo grading accounts for stat gains and discarded results', () => {
  const card = id => {
    const [, , , atk, def] = data.cards[id - 1];
    return { atk, def };
  };
  assert.equal(assessCombo([4,425], chain([4,425],index), card).label, 'Buen combo');
  assert.equal(assessCombo([1,4], chain([1,4],index), card).label, 'Mal combo');
  assert.equal(assessCombo([4,425,1], chain([4,425,1],index), card).tone, 'weak');
  assert.equal(assessCombo([301,4,425], chain([301,4,425],index), card).tone, 'situational');
});

test('fusion families use the recipe material groups and keep exact pairs intact', () => {
  const cards = data.cards.map(([id,name,type]) => ({id,name,type}));
  const {recipes} = createFusionGroups(cards,data.fusions);
  for (const [a,b,result,expected] of [
    [399,519,15,['Pyro','Warrior']],
    [138,393,448,['Aqua','Dragon']],
    [2,167,531,['Female','Rock']],
  ]) {
    assert.equal(index.get(pairKey(a,b)),result);
    assert.deepEqual(recipes(cards[a-1],cards[b-1],result),[expected]);
  }
});

test('all card profiles have gameplay details and valid related cards', async () => {
  const {effects} = await import('../public/card-effects.js');
  const details = JSON.parse(readFileSync(new URL('../public/card-details.json', import.meta.url)));
  for (const [id,,type] of data.cards) {
    if (type === 'Magic' || type === 'Trap') assert.ok(effects[id], id);
    else if (type === 'Equip') assert.ok(details.equips[id]?.length, id);
    else if (type === 'Ritual') {
      assert.equal(details.rituals[id]?.length,4,id);
      assert.ok(details.rituals[id].every(card => details.monsters[card]),id);
    } else assert.equal(details.monsters[id]?.length,3,id);
  }
  assert.ok(details.equips[315].includes(613));
});
