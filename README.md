# sagotg.github.io

Portfolio de Guillaume Sagot, développeur Full Stack TypeScript (FR : `/`, EN : `/en/`).

Site statique en HTML, CSS et JavaScript sans dépendance, présenté comme un terminal (thèmes sombres ou clairs au choix, effet d'écran cathodique), sans CDN ni outil de suivi.

- **Modes** : un écran d'arrivée propose le terminal (commandes au clavier, `aide` pour la liste) ou le mode simple et accessible (toute la page, un bouton par section). Le choix est gardé pour la session. Sans JavaScript, tout le contenu s'affiche.
- **Accessibilité** : audit RGAA 4.1.2 en cours, aucune conformité annoncée avant l'essai au lecteur d'écran (`SR_TESTED` dans `tools/build_pages.py`) (déclaration : `/accessibilite/`, EN : `/en/accessibility/`), contrastes AAA, animations brèves désactivées par `prefers-reduced-motion`. Essai au lecteur d'écran à faire.
- **Courriel** : jamais écrit en clair dans le code ni affiché à l'écran (encodé, décodé seulement au clic).
- **Sécurité** : CSP stricte (`default-src 'none'`, script local uniquement, Trusted Types), polices auto-hébergées, empreintes SRI sur le CSS et le JS.
- **Ancres** : chaque section et chaque poste a un identifiant et un lien `#` direct.

Les pages annexes (déclaration d'accessibilité, plan du site) sont générées ; la grille RGAA se trouve dans `tools/build_pages.py`.
Après toute modification des pages ou de `assets/`, régénérer puis mettre à jour les empreintes SRI :

```sh
python3 tools/gen_logos.py      # logos colorés (logos.js et leurs classes dans style.css)
npm ci --ignore-scripts   # une fois : installe esbuild
python3 tools/gen_themes.py # palettes (aussi lancé par le build)
npm run build             # minifie le JS et le CSS, génère les pages annexes, met à jour les empreintes SRI
node --test tools/*.mjs      # tests unitaires
npm run e2e                  # contrôles dans Chrome (Node 22), environ 15 minutes
```
