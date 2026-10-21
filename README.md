# sagotg.github.io

Portfolio de Guillaume Sagot, développeur Front-End senior et Tech Lead (FR : `/`, EN : `/en/`).

Site statique en HTML et CSS, sans JavaScript, sans CDN ni outil de suivi.

- **Accessibilité** : HTML sémantique, lien d'évitement, focus visible, contrastes AAA en thème clair et sombre, aucune animation.
- **Sécurité** : CSP stricte (`default-src 'none'`, aucun script autorisé), polices auto-hébergées, empreinte SRI sur la feuille de style.
- **Ancres** : chaque section et chaque poste a un identifiant et un lien `#` direct.

Après toute modification de `assets/css/style.css`, mettre à jour les empreintes SRI :

```sh
python3 tools/sri.py
```
