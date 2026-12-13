# Bannerfall Tactics — 8 unit classes, 6 terrain maps, 9-mission campaign

![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/basecil/bannerfall-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/basecil/bannerfall-tactics/reward.svg)

An original desktop-browser turn-based tactics game for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Two banners meet on a 12×9 grid. Every unit acts in **initiative order** —
the bar across the top always shows who is next. Before any strike lands you
read a **damage preview**: hit chance, damage range, crit chance, whether the
target can counter, and exactly which rule (forest cover, high ground, a flank,
a taunt) moved the numbers. When a shot misses, the battle log says why.

## The systems

- **8 classes, distinct silhouettes** — Blade (melee), Lancer (reach 2),
  Archer (range 2–4, arcs over cover), Pyre Mage (splash fire), Frost Adept
  (slow and freeze), Cleric (heal + shield), Rogue (backstab crit, stealth),
  Warden (taunt + zone of control). Each carries 2 cooldown abilities.
- **Combos that reward sequencing** — Frost then Pyre shatters for bonus
  damage, a Rogue behind a Warden-taunted foe crits, a Cleric-shielded Lancer
  charges harder.
- **6 terrain maps** — forest cover that blocks sight, hills for high ground,
  rivers that slow you except at fords, ruined walls, bridge chokepoints and
  ember tiles that burn whoever ends a turn on them.
- **An enemy AI with intent** — it focuses your wounded, flanks for backstabs
  and cover denial, takes the hill, protects its Cleric and retreats to heal.
  A telegraphed intent icon (sword / bow / heal / move) floats over every foe.
- **9-mission campaign** — rout, defend, escort, seize-the-banner and boss
  objectives on a node map with stars, roster level-ups between missions, a
  permadeath toggle and three difficulties, plus free skirmish and a seeded
  daily battle.

## Controls

Click a highlighted tile to move (blue), click a foe in range (red) to open
the damage preview, then Confirm or Esc. Buttons or keys 1/2 fire abilities,
E ends the activation, arrows + Enter play keyboard-only, M returns to the
campaign map, S toggles sound.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

Hand-in: `main.ts` copies `game/` + `screenshots/` to the output directory and
writes `dossier.json` via the vendored make.fun library. Deterministic
screenshot states: `?shot=cover|map|unit|victory&seed=20261214`.

## Layout

`game/src/` is split by job: `config`, `rng`, `grid` (terrain + line of
sight), `pathfinding`, `classes`, `abilities`, `combat` (preview +
resolution), `ai` (utility scoring + intents), `campaign` (missions +
objectives), `state`, `render-board`, `render-ui`, `input`, `audio` (synth),
`shots`, and `main` wiring the loop. MIT licensed; all names, art and sound
original — everything is drawn and sounded in code, no assets, no network.
