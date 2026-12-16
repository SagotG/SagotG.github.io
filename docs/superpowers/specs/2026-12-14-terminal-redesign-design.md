# Refonte « terminal » du portfolio : document de conception

Date : 2026-12-14. Statut : approuvé.

Les points marqués **(proposé)** sont des choix faits dans ce document, pas encore validés.

## 1. Intention

Refaire entièrement le site, avec un contenu quasiment identique, sous la forme d'un terminal animé en ASCII, inspiré de Cyberpunk 2077 et du Pip-Boy de Fallout 3 (couleurs et esthétique).

À l'arrivée, le visiteur voit d'abord le terminal et choisit : **mode simple** ou **continuer**.

### Objectifs

- Navigation de catégorie en catégorie au clavier dans le faux terminal, ou par des boutons en mode « simple et accessible ».
- Animations ASCII.
- Conservation des règles RGPD et WCAG/RGAA déjà en place.

### Hors périmètre

- Réécrire le contenu.
- Dépendances, étape de build, serveur, suivi d'audience.
- Son, animations en boucle, mini-jeux, niveaux de compétence inventés.
- Logos, polices ou images des deux jeux : on s'en inspire seulement.

### Ce qui ferait échouer le projet

- Un contenu accessible uniquement en tapant des commandes.
- Une déclaration d'accessibilité qui annonce une conformité non revérifiée.
- L'adresse courriel écrite dans la page ou affichée à l'écran.

## 2. Approches étudiées

| Approche | Pour | Contre |
|---|---|---|
| **A. JavaScript sans dépendance, par-dessus le HTML sémantique actuel (retenue, proposé)** | Contenu lisible sans JS, CSP et SRI inchangés, aucun build | Terminal écrit à la main (petit) |
| B. Bibliothèque de terminal (xterm.js) | Vrai rendu de terminal | Contenu recopié dans le terminal, styles injectés bloqués par `style-src 'self'`, accessibilité plus difficile |
| C. Framework (Angular, React) avec build | Familier | Aucun bénéfice pour un site statique de cette taille, contenu dépendant du JS |

## 3. Principe

**Le terminal n'affiche pas une copie du contenu : il montre les vraies sections HTML, une à la fois.**

- Les `<section>` de `index.html` et `en/index.html` restent la seule source du contenu.
- La catégorie courante est le fragment d'URL (`#experience`). Une commande ou un bouton ne fait que changer ce fragment. Le bouton « retour » du navigateur et les liens directs fonctionnent donc sans code de plus.
- Un fragment qui vise un poste (`#abbeal`) affiche la section parente (`element.closest('main > section')`).
- Le mode est un attribut `data-mode="boot|terminal|simple"` sur `<html>`, posé par le script chargé dans `<head>` (même mécanisme que le thème actuel, sans clignotement). Le CSS fait le reste.
- Sans JavaScript, aucun attribut : toute la page s'affiche.
- Un fragment qui ne vise aucune section (lien d'évitement `#contenu` ou `#main`) ne change pas la catégorie affichée.
- Le `<h1>` (le nom) reste présent sur tous les écrans, en version compacte hors de l'accueil.

## 4. Écrans

### 4.1 Démarrage (`boot`)

```
┌──────────────────────────────────────────────┐
│ SAGOT-OS v2.0                                │
│ > chargement du profil ............... [OK]  │
│ > modules : angular react typescript  [OK]   │
│                                              │
│ [ Continuer en mode terminal ]               │
│ [ Mode simple et accessible ]                │
└──────────────────────────────────────────────┘
```

- L'écran de démarrage est dans `<main>`, avec le `<h1>` (le nom) visible : le lien d'évitement y mène. Les sections et la navigation sont masquées.
- Ordre de tabulation : lien d'évitement, « Continuer », « Mode simple ».
- Les deux boutons sont utilisables dès la première image : on n'attend pas la fin de l'animation.
- Animation d'au plus 3 s, jouée une fois.
- **(validé)** Le choix du mode est gardé pour la session seulement (`sessionStorage`) : il tient au rechargement et au changement de page dans le même onglet. Une nouvelle visite repasse par l'écran d'arrivée. Un bouton permet de changer de mode à tout moment.
- **(proposé)** Une arrivée sur un lien direct (`/#experience`) sans choix mémorisé saute le démarrage et ouvre le terminal sur la catégorie.

### 4.2 Mode terminal

```
 [Accueil] [1 Profil] [2 Compétences] … [7 Contact]     [Mode simple] [Palette] [EN]
 ┌─ ascii décoratif ──────────────────────────────────────────────────────────────┐
 │  contenu HTML de la section courante                                           │
 └────────────────────────────────────────────────────────────────────────────────┘
 journal : > competences  →  Section Compétences affichée.
 visiteur@sagot:~$ _
```

- L'accueil (aucun fragment) montre la présentation actuelle (nom, accroche, actions) et une invite à taper `aide`.
- Les boutons de catégorie restent disponibles : la souris et le tactile n'obligent jamais à taper.

Commandes (insensibles à la casse et aux accents) :

| Français | Anglais | Effet |
|---|---|---|
| `profil`, `competences`, `experience`, `formation`, `langues`, `interets`, `contact` | `summary`, `skills`, `experience`, `education`, `languages`, `interests`, `contact` | Affiche la section |
| `1` à `7` | idem | Affiche la section de ce rang |
| `accueil` | `home` | Retour à l'accueil |
| `aide`, `ls` | `help`, `ls` | Liste les commandes |
| `courriel` | `email` | Ouvre le logiciel de courriel |
| `simple` | `simple` | Passe en mode simple |
| `theme` | `theme` | Change de palette |
| `clear` | `clear` | Vide le journal |

- Les noms de section sont les `id` déjà présents dans chaque page : pas de table de correspondance à maintenir.
- Commande inconnue : message dans le journal qui renvoie vers `aide`.
- `↑` et `↓` parcourent l'historique (en mémoire, non enregistré). `Tab` n'est jamais intercepté.

### 4.3 Mode simple et accessible

**(validé)** Toute la page sur un seul écran, comme aujourd'hui, avec la palette du thème, sans animation ni ASCII. Les boutons de catégorie (les 7) sont des liens d'ancre qui mènent à chaque section. La recherche dans la page et l'impression fonctionnent normalement.

## 5. Direction visuelle

**(proposé)** Deux palettes sombres remplacent le thème clair/sombre. Le bouton existant passe de l'une à l'autre.

| Rôle | Pip-Boy (par défaut) | Night City |
|---|---|---|
| Fond | `#04120A` | `#0A0A12` |
| Texte | `#A8FFCB` (16,3:1) | `#E8E8F0` (16,2:1) |
| Accent | `#2CFF88` (14,4:1) | `#FCEE0A` (16,3:1) |
| Secondaire | `#6FCF97` (10,1:1) | `#00F0FF` (14,0:1) |
| Bordures (≥ 3:1) | `#3F8F5F` (4,8:1) | `#6E6E8A` (4,0:1) |

- Le rouge `#FF5C6C` (6,6:1) est sous le seuil AAA : décoration et bordures seulement, jamais du texte courant.
- **Police** : une monospace libre (JetBrains Mono, licence OFL), auto-hébergée en WOFF2, avec un sous-ensemble incluant les caractères de cadre et de blocs (U+2500 à U+259F). **(proposé)** Roboto reste pour les longs paragraphes, plus lisible.
- Effets : lignes de balayage fixes en CSS, lueur légère sur les titres, coins coupés façon Cyberpunk. Aucun effet ne doit réduire le contraste du texte.

### Animations

| Animation | Durée | Répétition |
|---|---|---|
| Lignes de démarrage | ≤ 3 s | une fois |
| Apparition d'une section (balayage ligne par ligne) | ≤ 0,6 s | à chaque changement |
| Bannière ASCII du nom sur l'accueil | ≤ 2 s | une fois |
| Effet « glitch » sur un titre | ≤ 0,3 s, moins de 3 flashs | une fois |

- Aucune boucle et rien de plus de 5 s : aucun bouton pause n'est nécessaire (13.8). Le curseur est celui, natif, du champ de saisie.
- `prefers-reduced-motion: reduce` : tout s'affiche immédiatement. La règle CSS actuelle est conservée, et le JS ne lance aucune temporisation.
- Le texte réel n'est jamais tapé caractère par caractère : il est complet dans le DOM, seule son apparition est animée.

## 6. Contraintes à respecter

### Sécurité (CSP actuelle, inchangée)

- `require-trusted-types-for 'script'; trusted-types 'none'` : pas d'`innerHTML` ni d'équivalent. Utiliser `textContent` et `createElement`.
- Pas d'attribut `style`, pas de script en ligne, pas de CDN, pas d'`eval`. Les animations sont en CSS, déclenchées par des classes.
- `form-action 'none'` reste : le champ de commande traite `submit` avec `preventDefault()`.
- SRI sur le JS et le CSS (`python3 tools/sri.py`, vérifié en CI).

### Vie privée (RGPD, Loi 25)

- Aucun témoin, aucun suivi, aucune requête externe.
- `sessionStorage` pour le mode, `localStorage` pour la palette : uniquement des préférences. Aucune donnée personnelle. Le site reste fonctionnel si le stockage est refusé.
- Les commandes tapées ne sont ni enregistrées ni transmises.
- Courriel : encodage XOR actuel, décodé seulement sur une action de l'utilisateur (clic ou commande validée). La commande ouvre `mailto:` sans écrire l'adresse dans le journal.

### Accessibilité (RGAA 4.1.2, WCAG 2.2)

- Contrastes du texte ≥ 7:1, composants et focus ≥ 3:1, dans les deux palettes.
- Art ASCII : purement décoratif, `aria-hidden="true"`. Le texte équivalent est toujours du vrai HTML (13.5, 13.6).
- Champ de commande avec une étiquette visible ou accessible (11.1, 11.2), suggestions du clavier mobile désactivées (`autocomplete`, `autocapitalize`, `spellcheck`).
- Journal en `role="log"` : retours de commandes courts seulement (7.5).
- Aucun raccourci d'un seul caractère hors du champ de saisie (12.10).
- Changement de catégorie : par commande, le focus reste dans le champ et le journal annonce la section ; par bouton, le focus va au titre de la section.
- Changement de mode : le focus va au titre principal (ou au champ de saisie en mode terminal, sur ordinateur seulement, pour ne pas ouvrir le clavier mobile).
- Le titre du document suit la catégorie affichée.
- Aucun défilement horizontal à 320 px : la bannière ASCII est réduite ou masquée sur petit écran (10.11). Zoom 200 % (10.4).
- Conservés : lien d'évitement, focus visible, `forced-colors`, impression (toutes les sections, sans ASCII), attributs `lang`.

## 7. Fichiers touchés

| Fichier | Changement |
|---|---|
| `index.html`, `en/index.html` | Écran de démarrage, boutons de catégorie et de mode, champ et journal (masqués sans JS), art ASCII |
| `assets/js/site.js` | Modes, palettes. Courriel inchangé |
| `assets/js/commands.js` (nouveau) | Interprétation des commandes, fonction pure exportable pour Node ; balise `<script>` avec SRI dans les deux accueils |
| `tools/test_commands.mjs` (nouveau) | Test `node --test` |
| `assets/css/style.css` | Réécriture visuelle, animations |
| `assets/fonts/` | Police monospace et sa licence |
| `tools/build_pages.py` | En-tête, palettes, `theme-color`, grille RGAA, déclaration |
| Pages générées, `404.html` | Nouveau style (sans terminal) |
| `README.md` | Retirer « aucune animation » et « thème clair/sombre » |
| `.github/workflows/check.yml` | Ajouter le test ci-dessous |

Les textes propres au terminal (messages, aide) sont dans le HTML de chaque langue, pas dans le JS.

## 8. Déclaration d'accessibilité

La refonte est totale : **toute la grille est à réauditer**. Points les plus exposés : 3.x (contrastes, y compris sur les fonds secondaires comme les étiquettes et encadrés), 7.x, 8.5 et 8.6 (titre du document), 9.1 (titres avec une seule section visible), 10.x, 11.x, 12.8, 12.10, 13.5 à 13.8. La mention « totalement conforme » et la date d'audit ne sont publiées qu'après cette réévaluation.

## 9. Vérification

- **Automatique** : un test `node --test` sans dépendance sur l'interprétation des commandes (accents, casse, numéros, commande inconnue) ; `python3 tools/sri.py --check`.
- **Manuelle** : parcours complet au clavier ; lecteur d'écran (Orca ou NVDA) ; 320 px et zoom 200 % ; `prefers-reduced-motion` ; JS désactivé ; stockage bloqué ; contraste forcé ; impression ; console sans violation CSP ; FR et EN.

## 10. Laissé à l'implémentation

Dessin de l'art ASCII, textes de démarrage et d'aide, détail du CSS, découpage de `site.js`.

## 11. Révision du 2026-12-14 (après essai)

Demandé : en mode terminal, toute la largeur de l'écran ; un usage proche de fish sur CachyOS ; en première page « GS » en art ASCII, le nom, les explications actuelles et le choix du mode. Ces points remplacent les §4.1, §4.2 et §5 quand ils se contredisent.

Choix d'implémentation **(proposé)** :

- Accueil façon fastfetch : logo « GS » à gauche, informations et menu à droite ; empilé sur petit écran. Ordre de tabulation : évitement, courriel, LinkedIn, Continuer, Mode simple.
- Invite collée en bas, à la « pure » : `visiteur@sagot ~/section` puis `❯`, rouge après une erreur.
- Suggestion en gris acceptée par → ou Fin ; ↑ ↓ cherchent par préfixe ; commande inconnue soulignée en rouge. `Tab` reste libre (12.9).
- `cd section`, `cat section`, `cd`, `fastfetch` en plus des commandes existantes.
- Une seule section affichée à la fois ; le journal garde 4 lignes. L'empilement des sorties, comme un vrai terminal, reste à décider.

## 12. Seconde révision du 2026-12-14

Demandé : plus proche d'un vrai terminal, effet d'écran cathodique, Night City seul et par défaut, pied de page fixé en bas. Remplace ce qui précède en cas de contradiction.

- Les sorties s'empilent. Seule la dernière est la vraie section ; les précédentes (4 au plus) sont des copies figées, inertes et masquées aux technologies d'assistance.
- L'invite suit la sortie et reste au-dessus de la barre d'état. Le pied de page est cette barre, collée en bas sur toutes les pages (rien n'est collé quand l'écran est trop bas).
- Présentation en texte : monospace, navigation en liste de fenêtres tmux, boutons entre crochets.
- Effet cathodique **(proposé)** : lignes de balayage, vignettage, halo, décalage de couleurs, allumage unique. Aucun scintillement en boucle (13.8). Retiré en mode simple, à l'impression et en contraste forcé.
- Une seule palette. Plus de commande `theme` ni de `localStorage` : seul le mode est gardé, en `sessionStorage`.

## 13. Défaut de rafraîchissement (2026-12-14)

Demandé : un faux problème de rafraîchissement, comme sur les vieux écrans. Il remplace le « aucune boucle » des §5 et §12 : bande qui descend, lignes qui rampent, décrochage bref toutes les 7 s. Actif par défaut, arrêtable par un bouton du pied de page (choix gardé pour la session), absent en mode simple, en mouvement réduit, en contraste forcé, à l'impression et sans JavaScript.

## 14. Repartir au propre (2026-12-14)

- **Effacer** (bouton, `clear`, Ctrl+L) : vide l'écran, garde le dossier courant ; Ctrl+L garde aussi le texte en cours.
- **Recommencer** (bouton, `reset`) : écran neuf avec la présentation, dossier `~`.
- **Ctrl+C** sans sélection : abandonne la ligne. Avec une sélection, il copie.
- L'historique des commandes (↑) est conservé. Ces raccourcis n'agissent que dans la saisie.
- Les boutons Effacer, Recommencer et Scintillement sont dans l'en-tête (au démarrage, seul Scintillement y figure).

## 15. Thèmes et langue (2026-12-14)

- **Sombre** (par défaut), couleurs de Cursor, style plus sobre : onglets, filets pleins, boutons arrondis, invite dans un champ encadré. **Clair**, couleurs de Notion. Remplace la palette Night City (§12).
- Effets d'écran : réduits à de fines lignes de balayage et au défaut de rafraîchissement, en thème sombre seulement. Halo, frange colorée et vignettage retirés.
- Commandes `theme [clair|sombre]` et `lang [fr|en]` (sans argument : bascule), bouton « Thème clair » dans l'en-tête. Choix gardé pour la session.

## 16. Glitch et cathodique renforcé (2026-12-14)

- Thème sombre : retour du halo, de la frange de couleurs et des bords assombris ; lignes de balayage plus marquées. Bleu et gris secondaire éclaircis pour garder 7:1.
- Le décrochage d'image devient un glitch : décalage de quelques pixels et séparation des couleurs, deux fois toutes les 6 s. Arrêté par le bouton « Scintillement ».

## 17. Démarrage simulé (2026-12-14)

- À la première arrivée de la session sur l'écran de choix : journal de démarrage façon Linux (4 s), puis logo GS centré avec barre de chargement (2,5 s), puis l'écran de choix.
- Bouton « Passer », toute touche (sauf Tab) ou clic pour l'interrompre. Absent en mouvement réduit, sur un lien profond, sans JavaScript et si le mode est déjà choisi.

## 18. Assistant de configuration (2026-12-14)

- Écran de choix : GS, nom, « Développeur Front-End senior » et infos. La description, « et Tech Lead » et les boutons de contact n'apparaissent qu'ensuite.
- En capitales : 1) Français / 2) English, puis 1) Terminal / 2) Accessible / 0) Langue. Clic, Tab, flèches ou chiffres (quand un choix a le focus). Remplace les lignes « SAGOT-OS », les deux boutons et le lien de langue.

## 19. Tableau de bord « tree » (2026-12-14)

- `tree` ouvre un tableau de bord : à gauche les catégories et les postes listés façon `ls -la`, à droite la section choisie, en boîtes à la btop.
- Options : « tout afficher » (`t`, bouton ou `tree -a`) et « quitter » (`q`, Échap, bouton). Flèches pour naviguer. Ces touches n'agissent que dans le tableau.
- Toute autre commande (sauf `theme`) ou un onglet de l'en-tête en sort.

## 20. Arrêt du système (2026-12-14)

- Commande `shutdown` (ou `poweroff`) et bouton « I/O » dans l'en-tête (modes terminal et accessible).
- Confirmation en capitales dans un dialogue, « Non » par défaut. Puis 10 s d'arrêt des services dans l'ordre inverse du démarrage, passables. Puis un seul bouton « Démarrer », qui rejoue le démarrage.
- Éteint, le site le reste au rechargement de l'onglet. Mouvement réduit : écran éteint tout de suite.

## 21. Corrections après revue (2026-12-14)

- « Passer » une seule fois, lien direct mémorisé, tableau de bord quitté par `clear` et gardant le focus, confirmation de `theme` visible.
- Accessibilité : focus jamais sous l'invite, bannière dégagée, espacement du texte, 7:1 au survol, contraste forcé, cibles de 24 px, `lang`, titre des écrans de démarrage et d'arrêt, touches uniques limitées au focus.

## 22. Tableau de bord au démarrage (2026-12-14)

- Choisir « Terminal » dans l'assistant de démarrage lance `tree all`. Le bouton « Mode terminal » de l'en-tête ne le relance pas.

## 23. En-tête (2026-12-14)

- Bouton « Réglages » (volet : Effacer, thème, scintillement, langue). « Recommencer » reste à côté.
- Mode simple et mode terminal : boutons à icône (livre ouvert, invite), avec nom accessible et infobulle.
- Bouton « I/O » lie de vin (#722F37, texte blanc).

## 24. Manuel interactif (2026-12-14)

- `aide`, `help`, `man` ou `ls` ouvrent une page façon `man` dans un dialogue : commandes en gras et couleur d'accent, options soulignées.
- ↑↓ choisissent la commande, ←→ l'option, Entrée la lance, `q` ou Échap quitte. Remplace la ligne d'aide du journal.

## 25. Logos des entreprises (2026-12-14)

- En mode terminal, le logo de l'entreprise en blocs, en haut à gauche de chaque poste (`data-company`), dessiné d'après les sites officiels. Validés un par un par Guillaume.

## 26. Barre du haut et espacement (2026-12-14)

- Plus d'espace entre les sections.
- Barre fine et collée, à la GNOME 3 : menu burger à gauche (sections numérotées, style technique), heure HH:MM:SS au centre (un clic la fige), icônes à droite (« Recommencer » devient une icône). Sans JavaScript, les liens restent à plat.

## 27. Interface en composants (2026-12-14)

- `assets/js/hooks.js` : mini-librairie sans dépendance (`mount`, `useState`, `useRef`, `useEffect`, `useEvent`, magasins partagés, session). Rendu synchrone, sans DOM virtuel : le HTML reste la source.
- `site.js` est découpé en composants, sans changement de comportement. Commentaires réduits aux raisons non évidentes, en une phrase.

## 28. JavaScript minifié (2026-12-14)

- Les pages chargent des `.min.js` produits par `esbuild` (`npm run build`), les sources restent lisibles. La CI vérifie qu'ils correspondent.
- `logos.min.js` est différé. Aucune dépendance n'est embarquée dans le site.

## 29. Bibliothèque de thèmes (2026-12-14)

- Six palettes sombres et six claires, relevées sur les images de terminalcolors.com, en plus des deux thèmes d'origine. Choix dans les réglages, par une bande de couleurs.
- `tools/gen_themes.py` garde les fonds et ajuste textes (7:1) et bordures (3:1). Thème clair : `data-theme="light"` ; palette : `data-palette`.

## 30. Suites de la vérification (2026-12-14)

- Contraste forcé : section courante, thème choisi et horloge figée restent distincts.
- Une erreur dans un composant ne le fige plus.
- Les contrôles en navigateur sont dans `tools/e2e/` et lancés par la CI.

## 31. Boutons de la barre (2026-12-14)

- Mode simple en vert, réglages en jaune orangé, arrêt en vermillon avec une icône marche/arrêt. Contrastes mesurés dans les quatorze thèmes par `tools/e2e/buttons.mjs`.

- Les trois boutons font 24 px, comme les pastilles de macOS, icône centrée (mesurée à 0,5 px près).

## 32. Écran éteint en WebGL (2026-12-15)

- Après l'arrêt, l'écran « Système éteint » affiche une scène WebGL2 écrite à la main (`assets/js/whales.js`, sans bibliothèque) : sept baleines bleu foncé nagent en groupe, chacune composée de plus de cent filaments lumineux (corps, nageoires, queue). Une onde de lumière néon les parcourt du nez à la queue. Pas d'ASCII art.
- Fond : dégradé du bleu clair au violet puis au mauve, qui ondule en vagues et s'assombrit linéairement jusqu'à très foncé en 120 s (les baleines s'éclairent un peu), avec une fine texture de raies et des particules multicolores. Ni grille low poly, ni point rouge, ni rayons.
- Option « Suivre le curseur » (désactivée par défaut, `aria-pressed`) : les baleines nagent vers le pointeur en gardant leur forme 3D (cap et inclinaison lissés). Pour limiter les ressources : vitesse de nage plafonnée, pointeur échantillonné à 15 Hz au plus, rendu limité à 30 images/s.
- Chargé seulement à l'arrêt, par `import()` (le CSP interdit de créer un `<script>`). Sans WebGL2 ou si le chargement échoue, l'écran uni et le bouton Démarrer restent.
- Mouvement : image fixe si `prefers-reduced-motion` ou si les animations sont coupées dans l'en-tête ; sinon un bouton « Figer l'animation » (WCAG 2.2.2). Le canvas est `aria-hidden`.
- Le bouton « Recommencer l'expérience » (ex-Démarrer, focus initial) ouvre, avec « Suivre le curseur » et « Figer l'animation », un groupe de boutons en haut à droite (`.startup-tools`, `role="group"` nommé « Commandes »). Il est encadré à la btop++ : bordure arrondie, police à chasse fixe, titre « ┤ commandes ├ » posé sur le trait (décoratif, `aria-hidden`). Boutons empilés, de même largeur.
- Boutons pleins sur la scène (contraste), trame de scanlines retirée sur cet écran.
- Contrôle : `tools/e2e/whales.mjs` (pixels lus dans le canvas) ; géométrie : `tools/test_whales.mjs`.

## 33. Assistant de démarrage en trois étapes (2026-12-15)

- Langue, puis **thème**, puis version. L'étape thème liste les 14 thèmes (générée par `tools/gen_themes.py` entre `<!-- setup-themes:debut -->` et `<!-- setup-themes:fin -->`) ; le thème en cours (par défaut Cursor, sombre, marqué « par défaut ») est préselectionné et a le focus ; chaque choix montre un échantillon de couleurs (fond et bandes, comme les pastilles des réglages, `aria-hidden`) ; choisir un thème l'applique et passe à la version. « 0) » revient à l'étape précédente.
- L'étape version s'intitule « Sélectionner la version », Terminal est préselectionné (`aria-current`, focus) et un texte explicatif, relié au groupe par `aria-describedby`, dit que Terminal est une expérience moins accessible et que Accessible est beaucoup plus lisible.
- Après un changement de langue, l'assistant reprend à l'étape thème (`session setup=theme`).
- Contrôle : `tools/e2e/setup.mjs`.

## 34. Revue de code et ressources (2026-12-15)

- Feuille de style minifiée (`style.min.css`, générée par `npm run build`, la source reste `style.css`) : 45,3 → 34,3 Ko, 11,7 → 8,2 Ko compressés, sur le chemin critique du rendu.
- Effet d'écran cathodique : la trame qui rampe (`crawl`) est une translation d'une période (4 px) composée par le GPU au lieu d'un `background-position` qui redessinait tout l'écran ; le décrochage (`tear`) est une rafale de 0,45 s posée toutes les 6 s par `site.js` (`data-glitch`) au lieu d'une animation continue sur `text-shadow`. Coût au repos en mode terminal : 682 → 79 ms de CPU par 10 s.
- Horloge : un réveil par seconde pile, aucun figée ou onglet caché (avant : 4 par seconde en permanence).
- Baleines : emplacements d'uniformes mis en cache, une matrice par baleine et par image (avant : deux), code mort retiré.
- CI : actions épinglées par empreinte, annulation des exécutions périmées, délai maximal, Dependabot hebdomadaire (actions et esbuild). Capture d'écran oubliée retirée du dépôt.

## 35. Sécurité (2026-12-15)

- Audit du dépôt : aucun secret, courriel absent du dépôt et de l'historique, commits signés de l'adresse `noreply` de GitHub, `npm audit` sans vulnérabilité, aucune API d'injection dans le JavaScript (pas d'`innerHTML`, d'`eval` ni de `document.write`), valeurs de session validées.
- Réglages GitHub : HTTPS imposé sur Pages (le domaine personnalisé répondait en HTTP, et l'ancienne adresse y redirigeait), alertes de vulnérabilités et correctifs automatiques Dependabot, signalement privé des vulnérabilités. Détection de secrets et protection à la poussée déjà actives.
- `SECURITY.md` et `.well-known/security.txt` (à renouveler avant la date `Expires`, 2027-12-15).
- Limites connues : GitHub Pages ne permet pas d'envoyer d'en-têtes HTTP, donc ni `frame-ancestors`, ni HSTS préchargé, ni `Permissions-Policy` ; la CSP passe par une balise `meta`. `whales.min.js` est chargé par `import()`, sans SRI.

## 36. Jeu « beat them all » sur l'écran éteint (16 décembre 2026)

- Bouton « Jouer » dans le cadre des commandes (pointeur précis seulement ; absent en mouvement réduit ou animations coupées).
- Les autres baleines filent hors écran, la plus grosse reste, la vue recule (2,5 s), le fond s'assombrit.
- Flèches : nager et s'orienter. Espace : lasers verts depuis la bouche. Échap : quitter. À la mort : fenêtre « Vous êtes mort » (Recommencer ou Quitter).
- Vagues de chasseurs (triangles rouges à halo brillant, pulsés à environ 1 Hz), tirs rouges. Laser : explosion en mini glitch.
- Barre de vie ; chaque choc (rayon ou vaisseau) coûte 8 %. Score, vagues croissantes.
- Logique pure dans `assets/js/game.js` (chargé au clic), rendu dans `whales.js`.
