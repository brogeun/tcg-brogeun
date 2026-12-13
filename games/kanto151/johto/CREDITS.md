# Johto development expansion — sources and credits

This isolated, private, noncommercial fan-game expansion is in development. Pokémon character and name rights belong to Nintendo, Game Freak, Creatures and their respective owners. No affiliation or endorsement is implied. No official game music, cries, ripped models or ROM data are included.

## 96 upstream Pokémon models

**Cobblemon team and contributing artists** — [Cobblemon Assets](https://gitlab.com/cable-mc/cobblemon-assets), [Generation 2 source models](https://gitlab.com/cable-mc/cobblemon-assets/-/tree/master/blockbench/pokemon/gen2). Runtime JSON/PNG exports come from the already cached [pinned Cobblemon revision](https://gitlab.com/cable-mc/cobblemon/-/tree/0d9a4f939219e48fcbda2548827abb950a04b065/common/src/main/resources/assets/cobblemon): `0d9a4f939219e48fcbda2548827abb950a04b065`.

The existing project cache contains real model, normal/shiny texture, resolver and animation files for 96 of the 100 Johto species, including Lugia and Ho-Oh. Imported source bytes and all available individual model license files remain unchanged. Thirty-three upstream model folders contain no individual license file in this pinned export; their manifest entries explicitly use a copy of the project's preserved shared Cobblemon license instead. The existing project credits identify **Creative Commons Attribution–NonCommercial 3.0 Unported**; the full preserved license is in `licenses/Cobblemon-CC-BY-NC-3.0.txt`. The fan-asset license does not grant rights in the underlying Pokémon intellectual property. The existing cache credits record the upstream asset-source revision as `b3492e4396fdaf1235d1d9721a7de6f3d79f06df`; this offline build does not claim a new upstream license review.

`data/asset-provenance.json` records each file's exact source, size and SHA-256 hash, the two source archive hashes and their coverage. Original assets are parsed through the existing project's Bedrock-to-Three.js browser adapter. JSON poser files exist only for some upstream species; the same adapter's named animation selection handles the others. Game-specific audio/particle references are not imported.

The pinned Cyndaquil/Quilava/Typhlosion fire animations contain broken grouping parentheses, Togetic contains the invalid numeric token `-0.0.5`, and three Mareep debug/test clips reference undefined bare walk/run constants. Original files remain untouched. Minimal repaired copies under `assets/cobblemon/runtime/animations/` are used for playback: missing grouping parentheses are inserted, the ambiguous invalid Togetic foot offset becomes neutral zero, and the unused Mareep debug root-motion offsets become zero because browser movement already controls the actor position. `data/expression-repairs.json` records every exact original/replacement/location. These runtime adaptations retain the source asset license and attribution.

## Four original development models

The pinned cache has no Raikou (#243), Entei (#244), Suicune (#245) or Celebi (#251) model/animation/texture folders. `scripts/build-development-models.py` builds original, simplified block assemblies for these four species, with normal/shiny colour atlases, authored idle/walk/battle/attack/recoil/faint/sleep animations, and a separate translucent wing layer for Celebi. Their geometry, textures and animations are authored by this KANTO151 Johto project for private development; **they are not Cobblemon artwork**. Every corresponding manifest/provenance entry is marked `authored-development-model` and every model folder has its own development-art notice.

These models make the 100-species development build functional while clearly identifying the four art assets that still need a later art-quality pass. They are not represented as final, officially sourced or upstream-licensed artwork.

## Species facts

**PokéAPI contributors** — [PokéAPI source repository](https://github.com/PokeAPI/pokeapi), pinned revision `d4f9a4af58ade123fbc0558f68b1c69daa97d9e4`, **BSD 3-Clause**. The database is rebuilt from the existing local CSV cache: Korean/English names, modern types/stats, dimensions, capture rates and evolution relations. Full license: `licenses/POKEAPI-LICENSE.md`. Exact input hashes: `data/species-provenance.json`.

Region assignments, story/event gating and development geometry/animation code are original game adaptations. Friendship, day/night, held-item and relative-stat evolution conditions are preserved in the data. Trade evolutions additionally expose the existing game's `link-cable` item adaptation. `data/evolution-links.json` preserves links crossing between Kanto and Johto without modifying Kanto's original data.

## Rebuild and verify

From the game project directory, run `python johto/scripts/build-data.py`, then `node johto/scripts/data.test.mjs`. The builder reads only the existing local caches and writes only inside `johto/`. Use `--archive-dir PATH` if the two cached archives have been moved. The test validates species coverage, event-only legendaries, source hashes, every geometry variant, PNG structure, all resolved texture/layer references, named animation selection and finite animation channels through the actual runtime adapter. A structural test does not claim GPU rendering or a complete gameplay playthrough.
