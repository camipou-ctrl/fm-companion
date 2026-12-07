// Original Spanish summaries for the PS1 game.
const destroy = type => `Destruye los monstruos rivales de tipo ${type} que están en el campo.`;
const field = (name, bonus, penalty) => `Cambia el terreno de ambos jugadores a ${name}. Los tipos ${bonus} ganan 500 ATK y 500 DEF${penalty ? `. Los tipos ${penalty} pierden 500 ATK y 500 DEF` : ''}.`;
const heal = amount => `Recuperas ${amount} puntos de vida.`;
const damage = amount => `Inflige ${amount} puntos de daño directo al rival.`;
const trap = limit => `Se activa cuando un monstruo rival con ${limit} ATK o menos ataca. Destruye al atacante.`;

export const effects = {
  320: 'Cambia a posición de ataque los monstruos rivales que estén en defensa.',
  329: destroy('Dragón'),
  330: field('Bosque','Bestia, Guerrero bestia, Insecto y Planta'),
  331: field('Yermo','Dinosaurio, Zombi y Roca'),
  332: field('Montaña','Dragón, Bestia alada y Trueno'),
  333: field('Pradera','Guerrero y Guerrero bestia'),
  334: field('Mar','Acuático, Pez, Serpiente marina y Trueno','Máquina y Piro'),
  335: field('Oscuridad','Lanzador de conjuros y Demonio','Hada'),
  336: 'Elimina todas las cartas del campo de ambos jugadores.',
  337: 'Destruye todos los monstruos del rival que están en el campo.',
  338: heal('200'), 339: heal('500'), 340: heal('1.000'), 341: heal('2.000'), 342: heal('5.000'),
  343: damage('50'), 344: damage('100'), 345: damage('200'), 346: damage('500'), 347: damage('1.000'),
  348: 'Revela los monstruos del rival e impide que ataque durante tres turnos.',
  349: 'Reduce en 500 el ATK y la DEF de cada monstruo rival en juego.',
  350: 'Voltea boca arriba los monstruos del campo.',
  653: destroy('Guerrero'),
  655: 'Anula las reducciones de poder aplicadas por Spellbinding Circle y Shadow Spell.',
  656: destroy('Zombi'),
  660: destroy('Máquina'),
  661: 'Destruye los monstruos rivales en juego con 1.500 ATK o más.',
  662: destroy('Insecto'),
  663: destroy('Roca'),
  664: destroy('Pez'),
  669: 'Reduce en 1.000 el ATK y la DEF de cada monstruo rival en juego.',
  672: 'Elimina las magias y trampas del rival colocadas en el campo.',
  681: trap('500'), 682: trap('1.000'), 683: trap('1.500'),
  684: trap('2.000'), 685: trap('3.000'),
  686: 'Destruye al monstruo rival que ataca, sin límite de ATK.',
  687: 'Si el rival usa una magia de daño directo, le devuelve ese daño.',
  688: 'Si el rival juega una carta para recuperar puntos de vida, pierde esa cantidad en su lugar.',
  689: 'Invierte la mejora de un equipo del rival y la convierte en una reducción.',
  690: 'Sirve de señuelo. Cuando el rival ataca, no aplica ningún efecto.',
};

export const equipEffects = {
  318: 'Combínala con Harpie Lady para obtener Harpie Lady Sisters.',
  658: 'Transforma a Zoa en Metalzoa. También tiene fusiones concretas, como Jirai Gumo → Launcher Spider.',
};
