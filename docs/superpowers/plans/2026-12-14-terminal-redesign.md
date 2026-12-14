# Refonte « terminal » : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformer le portfolio en terminal Pip-Boy / Night City, avec un mode simple et accessible.

**Architecture:** Le HTML sémantique actuel reste la seule source du contenu. Le script pose `data-mode` et `data-theme` sur `<html>`, le fragment d'URL désigne la catégorie, le CSS affiche ou masque. La logique pure est isolée dans `commands.js`, testée avec Node.

**Tech Stack:** HTML, CSS, JavaScript sans dépendance, `node --test`, Python 3 (`tools/`).

**Spec:** `docs/superpowers/specs/2026-12-14-terminal-redesign-design.md`

## Global Constraints

- Aucune dépendance, aucun build, aucun CDN, aucune requête externe. Aucun témoin.
- CSP inchangée : pas d'`innerHTML`, pas d'attribut `style`, pas de script en ligne. `textContent` et `createElement` seulement.
- Stockage : `mode` dans `sessionStorage` (durée de la session), `theme` dans `localStorage`, rien d'autre. Chaque accès protégé par `try/catch`.
- Adresse courriel jamais écrite dans la page ni affichée.
- Contrastes du texte ≥ 7:1, bordures et focus ≥ 3:1.
- Aucune animation en boucle ni de plus de 5 s ; tout est désactivé par `prefers-reduced-motion: reduce`.
- Sans JavaScript, tout le contenu s'affiche.
- Toute modification existe en FR (`index.html`) et EN (`en/index.html`).
- Après toute modification : `python3 tools/build_pages.py && python3 tools/sri.py`. `sri.py` exige l'ordre d'attributs `<script src="…" integrity="…"`.
- Travail sur la branche `feat/terminal`. **Ne pas fusionner dans `main` (publié par GitHub Pages) avant la tâche 5.**
- Chaque message de commit se termine par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Stockage bloqué ou valeur inconnue (ancien `theme=dark`) : démarrage et palette par défaut, aucune erreur (tâches 1 et 2).
2. Saisie avec espaces, majuscules, accents, ou numéro hors plage (`0`, `8`) : reconnue ou « commande inconnue » (tâche 1).
3. Fragment inconnu ou lien d'évitement : la vue ne change pas et la page n'est jamais vide (tâche 3).
4. Bouton « retour » jusqu'à l'URL sans fragment : retour à l'accueil (tâche 3).
5. Impression depuis le démarrage ou le terminal : toutes les sections sortent, lisibles en noir sur blanc (tâche 4).

## Fichiers

| Fichier | Rôle |
|---|---|
| `assets/js/commands.js` (nouveau) | Fonctions pures : commandes et mode initial |
| `assets/js/site.js` | DOM : modes, navigation, palette, courriel |
| `assets/css/style.css` | Palettes, mise en page, animations |
| `tools/test_commands.mjs`, `tools/test_styles.mjs` (nouveaux) | Tests |

---

### Task 1: Interprétation des commandes

**Files:** Create `assets/js/commands.js`, `tools/test_commands.mjs`

**Interfaces — Produces** (posées sur `globalThis`, script classique) :
- `parseCommand(input: string, ids: string[]) -> {type, id?}` ; `type` ∈ `section | home | help | email | simple | theme | clear | empty | unknown`
- `initialMode(saved: string|null, hash: string) -> "boot" | "terminal" | "simple"`

- [ ] **Step 1: Créer la branche** : `git switch -c feat/terminal`
- [ ] **Step 2: Écrire le test**

```js
import test from "node:test";
import assert from "node:assert/strict";
import "../assets/js/commands.js";

const ids = ["profil", "competences", "experience", "formation", "langues", "interets", "contact"];
const run = (s) => parseCommand(s, ids);

test("sections par nom ou numéro, sans tenir compte de la casse et des accents", () => {
  assert.deepEqual(run("  Compétences "), { type: "section", id: "competences" });
  assert.deepEqual(run("INTÉRÊTS"), { type: "section", id: "interets" });
  assert.deepEqual(run("1"), { type: "section", id: "profil" });
  assert.deepEqual(run("7"), { type: "section", id: "contact" });
});

test("commandes FR et EN", () => {
  for (const [input, type] of [["accueil", "home"], ["home", "home"], ["aide", "help"], ["help", "help"], ["ls", "help"],
    ["courriel", "email"], ["email", "email"], ["simple", "simple"], ["thème", "theme"], ["clear", "clear"], ["   ", "empty"]]) {
    assert.equal(run(input).type, type, input);
  }
});

test("saisies inconnues", () => {
  for (const input of ["0", "8", "01", "sudo", "<img>", "constructor", "__proto__"]) {
    assert.equal(run(input).type, "unknown", input);
  }
});

test("mode initial", () => {
  assert.equal(initialMode("simple", ""), "simple");
  assert.equal(initialMode("terminal", "#contact"), "terminal");
  assert.equal(initialMode(null, ""), "boot");
  assert.equal(initialMode("n'importe", ""), "boot");
  assert.equal(initialMode(null, "#experience"), "terminal");
  assert.equal(initialMode(null, "#contenu"), "boot");
  assert.equal(initialMode(null, "#content"), "boot");
});
```

- [ ] **Step 3:** `node --test tools/test_commands.mjs` → échec (module introuvable).
- [ ] **Step 4:** Implémenter les deux fonctions. Normalisation : `trim`, minuscules, `normalize("NFD")` puis retrait de `\p{M}`. Table des alias dans un `Map` (pas un objet, à cause de `constructor`).
- [ ] **Step 5:** Relancer le test → 4 réussites.
- [ ] **Step 6: Commit** `feat: interprétation des commandes du terminal`

### Task 2: Palettes, police et style global

**Files:**
- Create: `assets/fonts/jetbrains-mono.woff2`, `assets/fonts/OFL.txt`, `tools/test_styles.mjs`
- Modify: `assets/css/style.css`, `assets/js/site.js`, `tools/build_pages.py` (`L[..]["toggle"]`, `theme-color`), `index.html`, `en/index.html`

**Interfaces — Produces :** variables CSS `--bg --surface --text --accent --muted --border --rule` ; `data-theme="night"` sur `<html>` (absent = Pip-Boy) ; bouton `.theme-toggle` libellé « Night City », `aria-pressed="true"` quand actif.

| Variable | `:root` (Pip-Boy) | `:root[data-theme="night"]` |
|---|---|---|
| `--bg` | `#04120A` | `#0A0A12` |
| `--surface` | `#0A1F13` | `#15151F` |
| `--text` | `#A8FFCB` | `#E8E8F0` |
| `--accent` | `#2CFF88` | `#FCEE0A` |
| `--muted` | `#6FCF97` | `#00F0FF` |
| `--border` | `#3F8F5F` | `#6E6E8A` |
| `--rule` | `#1E4A31` | `#2A2A3D` |

- [ ] **Step 1: Écrire `tools/test_styles.mjs`** : lit `style.css`, extrait les variables des deux blocs ci-dessus, calcule les rapports WCAG et vérifie : `text`, `accent`, `muted` ≥ 7 sur `bg` **et** sur `surface` ; `border` ≥ 3 sur `bg` ; `assert.doesNotMatch(css, /\binfinite\b/)`.
- [ ] **Step 2:** `node --test tools/test_styles.mjs` → échec (blocs absents).
- [ ] **Step 3: Police.** Télécharger `JetBrainsMono-Regular.ttf` et `OFL.txt` depuis les versions officielles (github.com/JetBrains/JetBrainsMono), dans un dossier temporaire, puis :

```sh
pyftsubset JetBrainsMono-Regular.ttf --flavor=woff2 --output-file=assets/fonts/jetbrains-mono.woff2 \
  --unicodes="U+0000-00FF,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2500-259F"
```

- [ ] **Step 4: CSS.** Remplacer les thèmes clair/sombre (y compris `prefers-color-scheme`) par les deux palettes, avec `color-scheme: dark`. Monospace pour titres, navigation, boutons et terminal ; Roboto pour les paragraphes et listes. Lignes de balayage fixes, lueur sur les titres, coins coupés (`clip-path`, sans rogner le contour de focus). Conserver `[hidden]`, `.visually-hidden`, lien d'évitement, `:focus-visible`, `forced-colors`, `reduced-motion`, impression (noir sur blanc).
- [ ] **Step 5: JS.** `theme` vaut `"night"` ou rien ; toute autre valeur enregistrée est ignorée. Retirer `matchMedia` et `isDark`.
- [ ] **Step 6:** Libellé du bouton « Night City » dans les deux langues, `theme-color` à `#04120A`, puis régénérer et mettre à jour les SRI.
- [ ] **Step 7:** `node --test tools/test_styles.mjs && python3 tools/sri.py --check` → réussite. Vérifier à l'œil l'accueil, la déclaration, le plan du site et la 404.
- [ ] **Step 8: Commit** `feat: palettes Pip-Boy et Night City, police monospace`

### Task 3: Démarrage, modes et navigation

**Files:** Modify `index.html`, `en/index.html`, `assets/js/site.js`, `assets/css/style.css`, `tools/build_pages.py` (`L[..]["nav"]`)

**Interfaces — Consumes :** `parseCommand`, `initialMode` (tâche 1). **Produces :** `<html data-page="home" data-mode="boot|terminal|simple">`, classe `.current` sur la section affichée.

Balisage à ajouter dans les deux accueils :
- `data-page="home"` sur `<html>` (les autres pages ne reçoivent jamais de `data-mode`).
- `<script src="…/commands.js" integrity="sha384-SRI" crossorigin="anonymous">` avant `site.js`.
- Navigation : « Accueil » (`href="#"`) puis les 7 sections, numérotées de 1 à 7 en terminal. Même liste dans `build_pages.py`. **Ne pas modifier le balisage des `<section>`, `<h2>`, `<article>` et `<h3>`** : `sitemap_page` le lit par expressions régulières et produirait un plan vide sans erreur. Y ajouter `assert len(secs) == 7 and len(jobs) == 5`.
- Boutons d'en-tête `data-set-mode="simple"` et `data-set-mode="terminal"` ; le CSS montre celui qui change de mode.
- Après le bloc `.hero`, `div.boot` : lignes de démarrage (`aria-hidden`), bouton « Continuer en mode terminal », bouton « Mode simple et accessible », lien vers l'autre langue.
- Ensuite, `div.terminal`, **au-dessus des sections** (la saisie reste visible même quand une section est longue) :

```html
<div class="terminal">
  <div class="log" role="log" aria-label="Journal"
       data-shown="Section {0} affichée." data-home="Accueil affiché."
       data-unknown="Commande inconnue : {0}. Tapez aide."
       data-help="profil, competences, experience, formation, langues, interets, contact (ou 1 à 7), accueil, courriel, simple, theme, clear"></div>
  <form class="prompt"><label for="cmd">Commande (aide pour la liste)</label>
    <input id="cmd" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></form>
</div>
```

(EN : mêmes attributs traduits, avec les `id` anglais.)

- [ ] **Step 1: Modes.** Dans `<head>`, si `data-page="home"` : `data-mode = initialMode(<mode lu dans sessionStorage>, location.hash)`. Un clic sur `[data-set-mode]` change l'attribut, l'enregistre dans `sessionStorage` et place le focus : sur `#cmd` en terminal si `matchMedia("(pointer: fine)")`, sinon sur le `h1` (`tabindex="-1"`).
- [ ] **Step 2: Vue.** `showFromHash()` au chargement et sur `hashchange` :
  - fragment vide : aucune `.current` (accueil), titre d'origine ;
  - `getElementById(hash.slice(1))?.closest("main > section")` trouvé : cette section devient `.current`, `document.title = "<h2> | <titre d'origine>"`, puis `scrollIntoView()` sur la cible ;
  - sinon : ne rien changer.
  Le focus va au `h2` (`el.tabIndex = -1` posé par le JS, jamais dans le HTML) après un lien, et reste dans `#cmd` après une commande.
- [ ] **Step 3: Commandes.** `submit` avec `preventDefault()`. `ids` = les `id` de `main > section`. Écho `> saisie` puis réponse, en `textContent`. `section` : écrire `location.hash`. `home` : `location.hash = ""`. `email` : `location.href = "mailto:" + decode(...)`, sans rien écrire d'autre au journal. `theme` : clic sur `.theme-toggle`. Avant d'écrire `location.hash`, `submit` lève un drapeau « commande » (le focus reste dans `#cmd`) ; si le fragment est déjà le bon, `hashchange` ne se déclenche pas : appeler `showFromHash()` directement. `↑`/`↓` sur `#cmd` seulement, historique en mémoire ; aucun autre écouteur `keydown`.
- [ ] **Step 4: CSS de visibilité.**
  - sans `data-mode` : `.boot`, `.terminal` et les boutons de mode sont masqués ;
  - `boot` : masquer l'en-tête, les sections et `.hero > :not(h1)` ;
  - `terminal` : afficher `.terminal`, masquer les sections sans `.current` ; si une section est affichée, ne garder que le `h1` compact de `.hero` ;
  - `simple` : tout afficher sauf `.boot` et `.terminal`.
- [ ] **Step 5:** `python3 tools/build_pages.py && python3 tools/sri.py && node --test tools/test_commands.mjs tools/test_styles.mjs` → réussite.
- [ ] **Step 6: Vérifier dans le navigateur** (`python3 -m http.server`), FR et EN : le mode tient au rechargement, un nouvel onglet repasse par le démarrage ; ordre de tabulation au démarrage (évitement, Continuer, Mode simple) ; `#abbeal` ouvre Expérience ; `#nimporte` et le lien d'évitement ne vident pas la page ; « retour » ramène à l'accueil ; stockage bloqué et JS désactivé affichent le contenu ; aucune erreur CSP dans la console.
- [ ] **Step 7: Commit** `feat: démarrage, mode terminal et mode simple`

### Task 4: Art ASCII et animations

**Files:** Modify `index.html`, `en/index.html`, `assets/css/style.css`

**Interfaces — Consumes :** `data-mode`, `.current`, `.boot` (tâche 3).

- [ ] **Step 1:** `<pre class="banner" aria-hidden="true">` avec le nom en ASCII (60 colonnes au plus), près du `h1` ; masquée en mode simple, à l'impression et sous 30rem.
- [ ] **Step 2:** Animations en CSS seulement, avec `animation-fill-mode: backwards` pour que l'état sans animation soit complet : lignes de démarrage (≤ 3 s au total, `animation-delay` par `:nth-child`), bannière (≤ 2 s), balayage de `.current` (`clip-path`, ≤ 0,6 s), glitch du `h2` (≤ 0,3 s, moins de 3 flashs). Toutes sous `[data-mode="boot"]` ou `[data-mode="terminal"]`.
- [ ] **Step 3: Impression.** Dans `@media print`, redéfinir les variables sur `:root, :root[data-theme="night"]` (fond blanc, textes noirs ou gris foncé), sinon le vert Pip-Boy sort sur papier blanc. `main > section { display: block !important; clip-path: none; }` ; masquer `.boot`, `.terminal`, `.banner`.
- [ ] **Step 4:** `python3 tools/sri.py && node --test tools/test_styles.mjs` → réussite.
- [ ] **Step 5: Vérifier :** mouvement réduit (tout immédiat), 320 px et zoom 200 % sans défilement horizontal, aperçu d'impression depuis le démarrage et le terminal (toutes les sections), contraste forcé.
- [ ] **Step 6: Commit** `feat: art ASCII et animations`

### Task 5: Audit, documentation et CI

**Files:** Modify `tools/build_pages.py` (`THEMES`, `AUDIT_DATE`, textes de la déclaration), `README.md`, `.github/workflows/check.yml`, pages générées

- [ ] **Step 1: Réauditer les 106 critères** sur les six pages et la 404 : axe-core, validateur Nu, clavier, lecteur d'écran (Orca ou NVDA), les deux palettes, les trois modes. Corriger les non-conformités ; celles qui restent sont déclarées `NC` avec une remarque.
- [ ] **Step 2:** Mettre à jour les lignes de `THEMES`, `AUDIT_DATE`, les textes « thème clair et sombre » et « aucune image, vidéo, cadre ni formulaire », l'environnement et les outils réellement utilisés. Si le code de `build_pages.py` ne gère pas `NC` (libellé du résultat), l'ajouter. La mention de conformité découle des résultats. `404.html` n'est pas généré et contient « totalement conforme » en dur : le corriger à la main selon le résultat.
- [ ] **Step 3:** README : retirer « aucune animation » et « thème clair/sombre », décrire les modes et la commande de test.
- [ ] **Step 4:** CI : ajouter l'étape `node --test tools/test_commands.mjs tools/test_styles.mjs`.
- [ ] **Step 5:** `python3 tools/build_pages.py && python3 tools/sri.py && python3 tools/sri.py --check && node --test tools/test_commands.mjs tools/test_styles.mjs` → réussite.
- [ ] **Step 6: Commit** `docs: audit RGAA et documentation de la refonte`
