# Project Napoleon MVP

Prototype full-stack d'un simulateur de bataille IA inspire de Project Napoleon.

L'application affiche un champ de bataille 3D isometrique dans le navigateur. Quatre factions sont commandees par des strateges LLM simules, et chaque armee est composee de mini-agents autonomes qui bougent, attaquent et meurent en temps reel.

## Deploiement

Application en ligne : [https://napoleon-pi.vercel.app](https://napoleon-pi.vercel.app)

## Capture

![Capture de la simulation Napoleon](docs/simulation-screenshot.png)

## Lancer l'application

Depuis la racine du projet :

```bash
cd /Users/augustinmorieux/Documents/napole0n
corepack pnpm@9.15.4 install
corepack pnpm@9.15.4 dev
```

Puis ouvrir :

```text
http://localhost:3000
```

## Utilisation

Dans l'interface :

- `Start` lance la bataille.
- `Pause` / `Resume` met la simulation en pause ou la relance.
- `Restart` reconstruit une bataille avec les parametres actuels.
- `Speed` change la vitesse : `0.5x`, `1x`, `2x`, `4x`.
- `Mock` / `Real LLM` choisit entre les commandants simules et les appels API.
- Les toggles de simulation activent ou desactivent les couches avancees : Battle Royale, ressources de survie, heatmaps, objectifs, evenements de map, diplomatie, apprentissage et replay.
- Le bouton plein ecran agrandit le champ de bataille.
- Le bouton `☀` / `☾` bascule entre dark mode et light mode.
- La molette de la souris zoome sur la position du curseur dans le battlefield.
- `Export JSON` telecharge les logs de bataille.

## Parametres d'armee

La section `Army size` permet de configurer la composition de chaque equipe avant de lancer ou relancer une bataille.

Types disponibles :

- `Fantassin`
- `Cavalier`
- `Archer`
- `Canon`
- `Piquer`
- `Berserker`

Chaque type a :

- un toggle pour l'activer/desactiver ;
- un slider pour choisir combien d'unites de ce type apparaissent par equipe.

Le compteur `X/team` indique le nombre total d'unites par faction, commandant inclus. Modifier un slider ou un toggle reconstruit la bataille avec la nouvelle composition.

## Couches de simulation avancees

Les idees inspirees de `life.html` et `swarm.html` sont integrees en version MVP :

- `Battle Royale` : une safe zone circulaire apparait sur le terrain et se retrecit pendant la bataille. Les unites hors zone perdent vie, ravitaillement et moral.
- `Survival resources` : chaque unite possede du ravitaillement. Les unites isolees ou a court de ressources perdent du moral et peuvent mourir de l'arene.
- `Loot crates` : des caisses apparaissent sur la map : soin, ravitaillement, munitions, arme, artillerie et moral.
- `Heatmaps + trails` : le canvas affiche les traces recentes des unites, les zones de combat, de mort et de pression.
- `Dynamic objectives` : trois objectifs existent sur la map : center relay, north antenna, south artifact. Les factions doivent les tenir assez longtemps pour marquer l'objectif.
- `Map events` : la simulation declenche des bombardements, tempetes, brouillard, champs de mines, drones, supply drops et shifts de zone.
- `AI diplomacy` : les factions en retard peuvent negocier un cessez-le-feu temporaire. Les factions avec un fort trait de trahison peuvent rompre l'accord.
- `Commander traits` : chaque faction possede des traits internes : agressivite, prudence, biais de flanc, trahison, obsession du centre et focus survie.
- `Round learning` : a la fin d'une bataille, les doctrines evoluent legerement selon les resultats : objectifs captures, survie, cavalerie/artillerie encore utiles.
- `Replay frames` : la simulation capture des frames compactes pour analyser le leader, les vivants par faction, le rayon de zone et les proprietaires d'objectifs.

## Mode LLM

Le mode par defaut est `Mock`, donc aucun appel API LLM et aucun token n'est consomme.

Le toggle `Real LLM` utilise `/api/commander`. Si les cles API ne sont pas configurees, l'application retombe automatiquement sur le mock.

Variables possibles :

```bash
OPENAI_API_KEY=...
XAI_API_KEY=...
ANTHROPIC_API_KEY=...
GEMINI_API_KEY=...
```

## Commandes utiles

```bash
corepack pnpm@9.15.4 typecheck
corepack pnpm@9.15.4 lint
corepack pnpm@9.15.4 build
```

## Structure

```text
app/                  Pages Next.js et routes API
components/           UI React et canvas 3D
lib/simulation/       Moteur de simulation deterministe
lib/llm/              Providers LLM, prompt et validation Zod
lib/utils/            Geometrie, hasard seedable, logs
store/                Store Zustand
```

## Notes techniques

- Le moteur de simulation reste separe du rendu React.
- Le rendu battlefield utilise Three.js.
- Les sorties LLM sont validees avec Zod.
- La simulation est deterministe a seed identique et composition identique.
