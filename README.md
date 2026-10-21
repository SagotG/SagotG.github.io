# sagotg.github.io

Portfolio de Guillaume Sagot, développeur Front-End senior et Tech Lead (FR : `/`, EN : `/en/`).

Site statique en HTML et CSS, avec un seul petit script en amélioration progressive (thème clair/sombre, courriel protégé), sans CDN ni outil de suivi.

- **Accessibilité** : totalement conforme au RGAA 4.1.2 (déclaration : `/accessibilite/`, EN : `/en/accessibility/`), contrastes AAA en thème clair et sombre, aucune animation.
- **Courriel** : jamais écrit en clair dans le code ni affiché à l'écran (encodé, décodé seulement au clic).
- **Sécurité** : CSP stricte (`default-src 'none'`, script local uniquement, Trusted Types), polices auto-hébergées, empreintes SRI sur le CSS et le JS.
- **Ancres** : chaque section et chaque poste a un identifiant et un lien `#` direct.

Les pages annexes (déclaration d'accessibilité, plan du site) sont générées ; la grille RGAA se trouve dans `tools/build_pages.py`.
Après toute modification des pages ou de `assets/`, régénérer puis mettre à jour les empreintes SRI :

```sh
python3 tools/build_pages.py
python3 tools/sri.py
```
