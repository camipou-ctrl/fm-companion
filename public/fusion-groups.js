// General recipes cross-checked against the game's exact fusion table.
// Source: https://github.com/MarceloSilvarolla/YFM-Database-and-Fusion-Guide/blob/be2a752bfa484a04c52b5b4bef6bed22d1a8fcf7/fusions.txt
const recipesByResult = {
  9: [["Beast", "Zombie"]], // Shadow Specter
  11: [["Dragon", "Warrior"]], // Sword Arm of Dragon
  15: [["Pyro", "Warrior"]], // Flame Swordsman
  30: [["Warrior", "Zombie"]], // Zombie Warrior
  39: [["Dragon", "Zombie"]], // Curse of Dragon
  64: [["UsableBeast", "Warrior"]], // Tiger Axe
  73: [["Aqua", "Dragon"]], // Kairyu-shin
  96: [["Warrior", "Zombie"]], // Armored Zombie
  97: [["Dragon", "Zombie"]], // Dragon Zombie
  99: [["Plant", "Zombie"]], // Pumpking the King of Ghosts
  133: [["Pyro", "Warrior"]], // Charubin the Fire Knight
  138: [["Dragon", "Warrior"]], // Dragon Statue
  154: [["Pyro", "Zombie"]], // Fire Reaper
  157: [["Plant", "Pyro"]], // Firegrass
  193: [["Beast", "Turtle"]], // Turtle Tiger
  215: [["Pyro", "Zombie"]], // Flame Ghost
  228: [["Plant", "Zombie"]], // Wood Remains
  230: [["Beast", "Fish"]], // Rare Fish
  244: [["Pyro", "Rock"]], // Dissolverock
  251: [["Female", "Fish"]], // Enchanting Mermaid
  272: [["Pyro", "Winged Beast"]], // Mavelus
  294: [["Dragon", "Warrior"]], // Dragoness the Wicked Knight
  404: [["Beast", "Fish"]], // Tatsunootoshigo
  409: [["Dragon", "Machine"]], // Metal Dragon
  412: [["UsableBeast", "Machine"]], // Giga-tech Wolf
  413: [["Machine", "Warrior"]], // Cyber Soldier
  423: [["UsableBeast", "Machine"]], // Dice Armadillo
  425: [["Dragon", "Thunder"]], // Thunder Dragon
  426: [["Dragon", "Rock"]], // Stone D.
  431: [["Female", "Fish"]], // Ice Water
  438: [["Fish", "Machine"]], // Metal Fish
  443: [["Turtle", "Dragon"]], // Sea King Dragon
  448: [["Aqua", "Dragon"]], // Spike Seadra
  449: [["Spellcaster", "Turtle"]], // 30,000-Year White Turtle
  456: [["Rock", "Warrior"]], // Minomushi Warrior
  457: [["Rock", "Zombie"]], // Stone Ghost
  458: [["Spellcaster", "Thunder"]], // Kaminari Attack
  459: [["Beast", "Thunder"]], // Tripwire Beast
  460: [["Aqua", "Thunder"]], // Bolt Escargot
  462: [["Spellcaster", "Thunder"]], // The Immortal of Thunder
  467: [["Pyro", "Winged Beast"]], // Crimson Sunbird
  470: [["Spellcaster", "Zombie"]], // Magical Ghost
  473: [["Pyro", "Warrior"]], // Vermillion Sparrow
  479: [["Insect", "Warrior"]], // Cockroach Knight
  483: [["Beast", "AngelWinged"]], // Garvas
  487: [["UsableBeast", "Plant"]], // Flower Wolf
  502: [["Dragon", "Warrior"]], // D. Human
  508: [["Dinosaur", "Machine"]], // Cyber Saurus
  511: [["Plant", "Warrior"]], // Bean Soldier
  518: [["Rock", "Turtle"]], // Boulder Tortoise
  520: [["Turtle", "Winged Beast"]], // Turtle Bird
  529: [["UsableBeast", "Pyro"]], // Flame Cerebrus
  531: [["Female", "Rock"]], // Mystical Sand
  539: [["Fish", "Zombie"]], // Corroding Shark
  542: [["Fish", "Machine"]], // Misairuzame
  545: [["Dragon", "Zombie"]], // Skelgon
  546: [["Fish", "Warrior"]], // Wow Warrior
  571: [["Dragon", "Plant"]], // B. Dragon Jungle King
  582: [["Fairy", "Female"]], // Dark Witch
  593: [["Pyro", "Turtle"]], // Giant Turtle Who Feeds on Flames
  610: [["Reptile", "Thunder"]], // Electric Lizard
  613: [["Dragon", "Thunder"]], // Twin-headed Thunder Dragon
  617: [["Beast", "Fish"]], // Marine Beast
  620: [["Plant", "Reptile"]], // Snakeyashi
  626: [["Female", "Fish"]], // Amazon of the Seas
  627: [["UsableBeast", "Female"]], // Nekogal #2
  638: [["Female", "Plant"]], // Queen of Autumn Leaves
};

export function createFusionGroups(cards, fusions) {
  const byName = new Map(cards.map(card => [card.name, card.id]));
  function materialsFor(anchor, result) {
    const id = byName.get(anchor);
    const outcome = byName.get(result);
    return new Set(fusions.flatMap(([a,b,r]) => {
      if (r !== outcome) return [];
      if (a === id) return [b];
      return b === id ? [a] : [];
    }));
  }

  // The reference identifies secondary groups with these known fusion pairs.
  const special = {
    Pyro: materialsFor('Punished Eagle','Crimson Sunbird'),
    Dragon: materialsFor('Sanga of the Thunder','Twin-headed Thunder Dragon'),
    Female: materialsFor('Stone Ogre Grotto','Mystical Sand'),
    UsableBeast: materialsFor('Vermillion Sparrow','Flame Cerebrus'),
    AngelWinged: new Set(),
  };
  const byId = new Map(cards.map(card => [card.id,card]));
  const garvas = byName.get('Garvas');
  for (const [a,b,result] of fusions) {
    if (result !== garvas) continue;
    for (const [beast, winged] of [[a,b],[b,a]]) {
      if (byId.get(beast).type === 'Beast' && (byId.get(winged).type !== 'Beast'
        || byId.get(winged).name === 'Fusionist')) special.AngelWinged.add(winged);
    }
  }
  const nonMonsters = new Set(['Equip','Magic','Ritual','Trap']);
  function matches(card, group) {
    if (group === 'Turtle') return !nonMonsters.has(card.type) && /turtle|tortoise/i.test(card.name);
    return group in special ? special[group].has(card.id) : card.type === group;
  }

  const display = group => group === 'UsableBeast' ? 'Beast' : group;
  function recipes(first, second, result) {
    const found = [];
    for (const [a,b] of recipesByResult[result] ?? []) {
      if (matches(first,a) && matches(second,b) || matches(first,b) && matches(second,a)) {
        found.push([display(a),display(b)]);
      }
    }
    return found;
  }
  return { recipes };
}
