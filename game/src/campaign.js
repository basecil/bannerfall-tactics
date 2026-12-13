// The 9-mission campaign over the 6 terrain maps. Objectives vary so the
// same grid never plays the same twice: rout, defend, escort, seize, boss.
export const MISSIONS = [
  { name: '1 · First Banner', map: 0, objective: 'rout', rounds: 0,
    text: 'Rout the raiders at Emberford Crossing.',
    player: ['blade', 'archer', 'cleric', 'lancer'],
    enemy: ['blade', 'rogue', 'archer', 'frost'] },
  { name: '2 · Chapel Bells', map: 1, objective: 'rout', rounds: 0,
    text: 'Clear the Sunken Chapel. Ember tiles burn — do not linger.',
    player: ['blade', 'archer', 'cleric', 'lancer', 'frost'],
    enemy: ['warden', 'pyre', 'blade', 'archer', 'rogue'] },
  { name: '3 · Hold the Hill', map: 2, objective: 'defend', rounds: 6,
    text: 'Defend Gallows Hill for 6 rounds. The hill is yours to lose.',
    player: ['warden', 'archer', 'cleric', 'blade', 'lancer'],
    enemy: ['blade', 'blade', 'rogue', 'pyre', 'archer', 'lancer'] },
  { name: '4 · Causeway Escort', map: 3, objective: 'escort', rounds: 0,
    text: 'Escort your Cleric across the causeway to the far bank.',
    player: ['blade', 'lancer', 'cleric', 'archer', 'rogue'],
    enemy: ['archer', 'blade', 'frost', 'warden', 'rogue'] },
  { name: '5 · Seize the Standard', map: 5, objective: 'seize', rounds: 0,
    text: 'Seize the enemy standard at the field’s heart.',
    player: ['lancer', 'rogue', 'archer', 'cleric', 'blade', 'frost'],
    enemy: ['warden', 'blade', 'archer', 'pyre', 'cleric', 'rogue'] },
  { name: '6 · Ash and Frost', map: 4, objective: 'rout', rounds: 0,
    text: 'Rout the caldera cult. Frost first, then Pyre: shatter them.',
    player: ['pyre', 'frost', 'blade', 'cleric', 'archer', 'warden'],
    enemy: ['pyre', 'cleric', 'blade', 'rogue', 'frost', 'archer'] },
  { name: '7 · The Long Ford', map: 0, objective: 'defend', rounds: 7,
    text: 'Hold the ford for 7 rounds against the second wave.',
    player: ['warden', 'lancer', 'archer', 'cleric', 'frost', 'blade'],
    enemy: ['lancer', 'blade', 'blade', 'pyre', 'archer', 'rogue', 'cleric'] },
  { name: '8 · Chapel of Embers', map: 1, objective: 'seize', rounds: 0,
    text: 'Seize the chapel standard before the embers take the nave.',
    player: ['rogue', 'blade', 'pyre', 'cleric', 'archer', 'lancer'],
    enemy: ['warden', 'frost', 'pyre', 'blade', 'archer', 'rogue', 'cleric'] },
  { name: '9 · Bannerfall', map: 5, objective: 'boss', rounds: 0,
    text: 'Break Warlord Varg and his banner guard. End it here.',
    player: ['blade', 'lancer', 'archer', 'pyre', 'frost', 'cleric', 'rogue', 'warden'],
    enemy: ['warden', 'blade', 'pyre', 'archer', 'rogue', 'cleric', 'lancer', 'blade'] },
];

export const OBJECTIVE_LABEL = {
  rout: 'Rout every foe', defend: 'Survive the rounds', escort: 'Cleric to the far bank',
  seize: 'Stand on the standard', boss: 'Defeat the Warlord',
};

// Node positions for the campaign map screen (a winding road, 1280x720).
export const MAP_NODES = [
  { x: 170, y: 470 }, { x: 300, y: 330 }, { x: 425, y: 455 }, { x: 550, y: 315 },
  { x: 670, y: 440 }, { x: 785, y: 305 }, { x: 900, y: 430 }, { x: 1015, y: 300 },
  { x: 1125, y: 420 },
];
