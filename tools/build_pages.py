"""Génère les pages annexes (déclaration d'accessibilité RGAA, plan du site) en FR et EN,
et harmonise le pied de page de toutes les pages. Relancer tools/sri.py ensuite."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://guillaume.sagotg.dev/"
AUDIT_DATE = ("2026-12-14", "14 décembre 2026", "December 14, 2026")
MAIL = "AAYOHwsSEh4CXRQSABwTMwYRBRYGH0kQCB4="
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; "
       "form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'; upgrade-insecure-requests")

# ------------------------------------------------------------------ Grille RGAA 4.1.2
# (numéro, intitulé FR, intitulé EN, statut C/NC/NA, remarque FR, remarque EN)
C, NA = "C", "NA"
THEMES = [
    ("Images", "Images", [
        ("1.1", "Chaque image porteuse d’information a-t-elle une alternative textuelle?", "Does each informative image have a text alternative?", NA, "Aucune image dans les contenus.", "No images in the content."),
        ("1.2", "Chaque image de décoration est-elle correctement ignorée par les technologies d’assistance?", "Is each decorative image correctly ignored by assistive technologies?", NA, "Les symboles décoratifs générés en CSS ont une alternative vide; voir 13.5 pour l’art ASCII.", "Decorative CSS-generated symbols have an empty alternative; see 13.5 for ASCII art."),
        ("1.3", "L’alternative de chaque image porteuse d’information est-elle pertinente?", "Is the alternative of each informative image relevant?", NA, "", ""),
        ("1.4", "L’alternative de chaque image test ou CAPTCHA permet-elle d’en identifier la nature et la fonction?", "Does each test image or CAPTCHA alternative identify its nature and function?", NA, "", ""),
        ("1.5", "Pour chaque CAPTCHA, une solution d’accès alternative est-elle présente?", "Is an alternative access solution provided for each CAPTCHA?", NA, "", ""),
        ("1.6", "Chaque image porteuse d’information a-t-elle, si nécessaire, une description détaillée?", "Does each informative image have a detailed description if needed?", NA, "", ""),
        ("1.7", "Chaque description détaillée est-elle pertinente?", "Is each detailed description relevant?", NA, "", ""),
        ("1.8", "Chaque image texte porteuse d’information est-elle remplacée par du texte stylé?", "Is each informative text image replaced by styled text?", NA, "", ""),
        ("1.9", "Chaque légende d’image est-elle correctement reliée à l’image?", "Is each image caption correctly associated with its image?", NA, "", ""),
    ]),
    ("Cadres", "Frames", [
        ("2.1", "Chaque cadre a-t-il un titre de cadre?", "Does each frame have a frame title?", NA, "Aucun cadre (iframe).", "No frames (iframe)."),
        ("2.2", "Chaque titre de cadre est-il pertinent?", "Is each frame title relevant?", NA, "", ""),
    ]),
    ("Couleurs", "Colours", [
        ("3.1", "L’information n’est-elle pas donnée uniquement par la couleur?", "Is information not conveyed by colour alone?", C, "Les liens sont soulignés; la section courante du menu est marquée d’une barre et d’un fond, et exposée par aria-current; une commande inconnue est soulignée et signalée par un message.", "Links are underlined; the current menu section has a bar and a background, and is exposed with aria-current; an unknown command is underlined and reported in a message."),
        ("3.2", "Le contraste entre la couleur du texte et celle de son arrière-plan est-il suffisant?", "Is the contrast between text and background colours sufficient?", C, "Tous les textes dépassent 7:1, dans les thèmes sombre et clair, y compris sous les lignes de balayage.", "All text exceeds 7:1, in both the dark and light themes, including under the scan lines."),
        ("3.3", "Les couleurs des composants d’interface et des éléments graphiques porteurs d’information sont-elles suffisamment contrastées?", "Do user interface components and informative graphics have sufficient contrast?", C, "Bordures et contour de focus : au moins 3:1.", "Borders and focus outline: at least 3:1."),
    ]),
    ("Multimédia", "Multimedia", [
        (f"4.{i}", fr, en, NA, "Aucun média audio ou vidéo." if i == 1 else "", "No audio or video media." if i == 1 else "")
        for i, (fr, en) in enumerate([
            ("Chaque média temporel pré-enregistré a-t-il une transcription textuelle ou une audiodescription?", "Does each prerecorded time-based medium have a transcript or audio description?"),
            ("La transcription ou l’audiodescription est-elle pertinente?", "Is the transcript or audio description relevant?"),
            ("Chaque média temporel synchronisé a-t-il des sous-titres synchronisés?", "Does each synchronised medium have synchronised captions?"),
            ("Les sous-titres synchronisés sont-ils pertinents?", "Are the synchronised captions relevant?"),
            ("Chaque média temporel pré-enregistré a-t-il une audiodescription synchronisée?", "Does each prerecorded medium have synchronised audio description?"),
            ("L’audiodescription synchronisée est-elle pertinente?", "Is the synchronised audio description relevant?"),
            ("Chaque média temporel est-il clairement identifiable?", "Is each time-based medium clearly identifiable?"),
            ("Chaque média non temporel a-t-il une alternative?", "Does each non-time-based medium have an alternative?"),
            ("L’alternative du média non temporel est-elle pertinente?", "Is the alternative to the non-time-based medium relevant?"),
            ("Chaque son déclenché automatiquement est-il contrôlable?", "Can each automatically triggered sound be controlled?"),
            ("La consultation de chaque média temporel est-elle contrôlable au clavier et au pointeur?", "Can each time-based medium be controlled by keyboard and pointer?"),
            ("La consultation de chaque média non temporel est-elle contrôlable au clavier et au pointeur?", "Can each non-time-based medium be controlled by keyboard and pointer?"),
            ("Chaque média est-il compatible avec les technologies d’assistance?", "Is each medium compatible with assistive technologies?"),
        ], start=1)
    ]),
    ("Tableaux", "Tables", [
        ("5.1", "Chaque tableau de données complexe a-t-il un résumé?", "Does each complex data table have a summary?", NA, "Tableaux de données simples uniquement.", "Simple data tables only."),
        ("5.2", "Le résumé de chaque tableau complexe est-il pertinent?", "Is each complex table summary relevant?", NA, "", ""),
        ("5.3", "Le contenu de chaque tableau de mise en forme reste-t-il compréhensible une fois linéarisé?", "Is each layout table understandable when linearised?", NA, "Aucun tableau de mise en forme.", "No layout tables."),
        ("5.4", "Le titre de chaque tableau de données est-il correctement associé au tableau?", "Is each data table title correctly associated with the table?", C, "Élément caption sur chaque tableau de cette déclaration.", "Caption element on each table in this statement."),
        ("5.5", "Le titre de chaque tableau de données est-il pertinent?", "Is each data table title relevant?", C, "", ""),
        ("5.6", "Les en-têtes de colonnes et de lignes sont-ils correctement déclarés?", "Are column and row headers correctly declared?", C, "Éléments th avec scope.", "th elements with scope."),
        ("5.7", "La technique appropriée est-elle utilisée pour associer chaque cellule à ses en-têtes?", "Is the appropriate technique used to associate cells with their headers?", C, "", ""),
        ("5.8", "Chaque tableau de mise en forme évite-t-il les éléments propres aux tableaux de données?", "Does each layout table avoid data table elements?", NA, "", ""),
    ]),
    ("Liens", "Links", [
        ("6.1", "Chaque lien est-il explicite?", "Is each link explicit?", C, "Les liens d’ancre « # » ont un intitulé masqué, par exemple « Lien vers la section Profil ».", "“#” anchor links have a hidden label, for example “Link to the Summary section”."),
        ("6.2", "Chaque lien a-t-il un intitulé?", "Does each link have a label?", C, "", ""),
    ]),
    ("Scripts", "Scripts", [
        ("7.1", "Chaque script est-il, si nécessaire, compatible avec les technologies d’assistance?", "Is each script compatible with assistive technologies where needed?", C, "Boutons natifs, champ étiqueté, journal en role=\"log\". L’art ASCII est masqué aux technologies d’assistance.", "Native buttons, labelled input, log with role=\"log\". ASCII art is hidden from assistive technologies."),
        ("7.2", "Pour chaque script ayant une alternative, cette alternative est-elle pertinente?", "Is the alternative to each script relevant?", C, "Sans JavaScript, tout le contenu s’affiche; le terminal et les boutons sont masqués et un message renvoie vers LinkedIn.", "Without JavaScript, all content is shown; the terminal and buttons are hidden and a message points to LinkedIn."),
        ("7.3", "Chaque script est-il contrôlable par le clavier et par tout dispositif de pointage?", "Is each script operable by keyboard and any pointing device?", C, "Éléments natifs (button, a, input). Les commandes se valident avec Entrée ; la flèche droite accepte la suggestion et Tab n’est jamais intercepté. Effacer et recommencer : boutons, commandes ou Ctrl+L.", "Native elements (button, a, input). Commands are submitted with Enter; the right arrow accepts the suggestion and Tab is never intercepted. Clear and restart: buttons, commands or Ctrl+L."),
        ("7.4", "Pour chaque script qui initie un changement de contexte, l’utilisateur est-il averti ou en a-t-il le contrôle?", "Is the user warned of, or in control of, each change of context?", C, "Changement de vue, de mode ou ouverture de la messagerie uniquement à la demande : lien, bouton ou commande validée.", "View change, mode change or email client only on request: link, button or submitted command."),
        ("7.5", "Les messages de statut sont-ils correctement restitués par les technologies d’assistance?", "Are status messages correctly rendered by assistive technologies?", C, "Retours des commandes dans un journal role=\"log\"; confirmation de copie en role=\"status\". L’historique visuel des sorties est masqué aux technologies d’assistance : chaque contenu reste accessible par une commande ou le menu.", "Command feedback in a role=\"log\" region; copy confirmation in a role=\"status\" region. The visual output history is hidden from assistive technologies: all content remains reachable through a command or the menu."),
    ]),
    ("Éléments obligatoires", "Mandatory elements", [
        ("8.1", "Chaque page est-elle définie par un type de document?", "Is each page defined by a document type?", C, "", ""),
        ("8.2", "Le code source généré est-il valide selon le type de document?", "Is the generated source code valid for the document type?", C, "Validateur Nu du W3C : aucune erreur.", "W3C Nu validator: no errors."),
        ("8.3", "La langue par défaut est-elle présente?", "Is the default language present?", C, "", ""),
        ("8.4", "La langue par défaut est-elle pertinente?", "Is the default language relevant?", C, "fr-CA et en-CA.", "fr-CA and en-CA."),
        ("8.5", "Chaque page a-t-elle un titre de page?", "Does each page have a page title?", C, "", ""),
        ("8.6", "Le titre de page est-il pertinent?", "Is the page title relevant?", C, "Dans le terminal, le titre reprend la catégorie affichée.", "In the terminal, the title includes the displayed category."),
        ("8.7", "Chaque changement de langue est-il indiqué dans le code source?", "Is each change of language indicated in the source code?", C, "Termes anglais de la version française (Tech Lead, Product Owners, Full Stack…) balisés lang=\"en\".", "French terms in the English version (Baccalauréat, Français) are marked lang=\"fr\"."),
        ("8.8", "Le code de langue de chaque changement de langue est-il valide et pertinent?", "Is the language code of each change valid and relevant?", C, "", ""),
        ("8.9", "Les balises ne sont-elles pas utilisées uniquement à des fins de présentation?", "Are tags not used for presentation only?", C, "", ""),
        ("8.10", "Les changements du sens de lecture sont-ils signalés?", "Are changes in reading direction indicated?", NA, "Aucun texte de droite à gauche.", "No right-to-left text."),
    ]),
    ("Structuration de l’information", "Information structure", [
        ("9.1", "L’information est-elle structurée par l’utilisation appropriée de titres?", "Is information structured with appropriate headings?", C, "Un h1 par page, hiérarchie h2 à h4 sans saut.", "One h1 per page, h2 to h4 hierarchy without gaps."),
        ("9.2", "La structure du document est-elle cohérente?", "Is the document structure coherent?", C, "Zones header, nav, main et footer.", "header, nav, main and footer regions."),
        ("9.3", "Chaque liste est-elle correctement structurée?", "Is each list correctly structured?", C, "Listes ul et dl.", "ul and dl lists."),
        ("9.4", "Chaque citation est-elle correctement indiquée?", "Is each quotation correctly marked?", NA, "", ""),
    ]),
    ("Présentation de l’information", "Presentation of information", [
        ("10.1", "Les feuilles de style sont-elles utilisées pour contrôler la présentation?", "Are style sheets used to control presentation?", C, "Aucun attribut de présentation ni style en ligne (interdit par la CSP).", "No presentational attributes or inline styles (blocked by the CSP)."),
        ("10.2", "Le contenu visible porteur d’information reste-t-il présent sans feuille de style?", "Does visible informative content remain without style sheets?", C, "", ""),
        ("10.3", "L’information reste-t-elle compréhensible sans feuille de style?", "Does information remain understandable without style sheets?", C, "", ""),
        ("10.4", "Le texte reste-t-il lisible lorsque la taille des caractères est augmentée jusqu’à 200 %?", "Is text still readable when font size is increased to 200%?", C, "Tailles en rem, testé à 200 % sans perte ni chevauchement.", "Sizes in rem, tested at 200% without loss or overlap."),
        ("10.5", "Les couleurs de police et de fond sont-elles correctement déclarées?", "Are text and background colours correctly declared?", C, "", ""),
        ("10.6", "Chaque lien dont la nature n’est pas évidente est-il visible par rapport au texte environnant?", "Is each link visually distinguishable from surrounding text?", C, "Liens soulignés.", "Links are underlined."),
        ("10.7", "Pour chaque élément recevant le focus, la prise de focus est-elle visible?", "Is focus visible on each focusable element?", C, "Contour de 3 px.", "3px outline."),
        ("10.8", "Les contenus cachés ont-ils vocation à être ignorés par les technologies d’assistance?", "Are hidden contents meant to be ignored by assistive technologies?", C, "", ""),
        ("10.9", "L’information n’est-elle pas donnée uniquement par la forme, la taille ou la position?", "Is information not conveyed by shape, size or position alone?", C, "", ""),
        ("10.10", "L’information n’est-elle pas donnée par la forme, la taille ou la position de manière non pertinente?", "Is information conveyed by shape, size or position implemented relevantly?", C, "", ""),
        ("10.11", "Les contenus peuvent-ils être présentés sans défilement horizontal à 320 px de large?", "Can content be presented without horizontal scrolling at 320px wide?", C, "Testé à 320 px.", "Tested at 320px."),
        ("10.12", "Les propriétés d’espacement du texte peuvent-elles être redéfinies sans perte de contenu?", "Can text spacing be overridden without loss of content?", C, "Testé avec les valeurs du critère (interligne 1,5, paragraphes 2×, lettres 0,12, mots 0,16).", "Tested with the criterion values (line height 1.5, paragraphs 2×, letters 0.12, words 0.16)."),
        ("10.13", "Les contenus additionnels apparaissant au survol ou au focus sont-ils contrôlables?", "Are additional contents shown on hover or focus controllable?", NA, "Aucune infobulle ni contenu additionnel.", "No tooltips or additional content."),
        ("10.14", "Les contenus additionnels apparaissant via CSS peuvent-ils être rendus visibles au clavier et au pointeur?", "Can additional CSS-revealed content be made visible by keyboard and pointer?", C, "Lien d’évitement visible à la prise de focus.", "Skip link shown on focus."),
    ]),
    ("Formulaires", "Forms", [
        # Un seul champ (la commande du terminal) : étiquette présente, pertinente et accolée
        *[(f"11.{i}", fr, en, C if i in (1, 2, 4) else NA, "Champ de commande du terminal." if i == 1 else "",
           "Terminal command input." if i == 1 else "")
          for i, (fr, en) in enumerate([
              ("Chaque champ de formulaire a-t-il une étiquette?", "Does each form field have a label?"),
              ("Chaque étiquette associée à un champ est-elle pertinente?", "Is each field label relevant?"),
              ("Les étiquettes de champs de même fonction sont-elles cohérentes?", "Are labels of fields with the same function consistent?"),
              ("Chaque étiquette et son champ sont-ils accolés?", "Are each label and its field adjacent?"),
              ("Les champs de même nature sont-ils regroupés?", "Are related fields grouped?"),
              ("Chaque regroupement de champs a-t-il une légende?", "Does each group of fields have a legend?"),
              ("Chaque légende de regroupement est-elle pertinente?", "Is each group legend relevant?"),
              ("Les items de même nature d’une liste de choix sont-ils regroupés?", "Are related options in a select list grouped?"),
          ], start=1)],
        ("11.9", "L’intitulé de chaque bouton est-il pertinent?", "Is each button label relevant?", C, "« Mode simple », « Copier l’adresse ».", "“Simple mode”, “Copy address”."),
        ("11.10", "Le contrôle de saisie est-il utilisé de manière pertinente?", "Is input validation used relevantly?", C, "Une commande inconnue est signalée dans le journal.", "An unknown command is reported in the log."),
        ("11.11", "Le contrôle de saisie est-il accompagné de suggestions?", "Is input validation accompanied by suggestions?", C, "Le message d’erreur renvoie vers la commande « aide », qui liste les saisies possibles.", "The error message points to the “help” command, which lists the accepted entries."),
        ("11.12", "Les données à caractère financier, juridique ou personnel peuvent-elles être modifiées, vérifiées ou annulées?", "Can financial, legal or personal data be modified, checked or cancelled?", NA, "", ""),
        ("11.13", "La finalité d’un champ de saisie peut-elle être déduite?", "Can the purpose of an input field be determined?", NA, "", ""),
    ]),
    ("Navigation", "Navigation", [
        ("12.1", "Chaque ensemble de pages dispose-t-il de deux systèmes de navigation différents, au moins?", "Does each set of pages have at least two different navigation systems?", C, "Menu de navigation et plan du site.", "Navigation menu and site map."),
        ("12.2", "Le menu et les barres de navigation sont-ils toujours à la même place?", "Are menus and navigation bars always in the same place?", C, "", ""),
        ("12.3", "La page « plan du site » est-elle pertinente?", "Is the site map page relevant?", C, "", ""),
        ("12.4", "La page « plan du site » est-elle atteignable de manière identique?", "Is the site map page reachable in the same way?", C, "Lien dans le pied de page de chaque page.", "Link in the footer of every page."),
        ("12.5", "Le moteur de recherche est-il atteignable de manière identique?", "Is the search engine reachable in the same way?", NA, "Aucun moteur de recherche.", "No search engine."),
        ("12.6", "Les zones de regroupement de contenus peuvent-elles être atteintes ou évitées?", "Can content regions be reached or skipped?", C, "Repères ARIA natifs (banner, navigation, main, contentinfo).", "Native ARIA landmarks (banner, navigation, main, contentinfo)."),
        ("12.7", "Un lien d’évitement ou d’accès rapide à la zone de contenu principal est-il présent?", "Is there a skip link to the main content?", C, "« Aller au contenu », premier élément focalisable.", "“Skip to content”, first focusable element."),
        ("12.8", "L’ordre de tabulation est-il cohérent?", "Is the tab order coherent?", C, "", ""),
        ("12.9", "La navigation ne contient-elle pas de piège au clavier?", "Is navigation free of keyboard traps?", C, "", ""),
        ("12.10", "Les raccourcis clavier utilisant une seule touche sont-ils contrôlables?", "Can single-key keyboard shortcuts be controlled?", C, "Les raccourcis à une seule touche (lettres du tableau « tree » et du manuel, chiffres de l’assistant et de la confirmation d’arrêt, touche quelconque pour passer le démarrage ou l’arrêt) n’agissent que lorsque le focus est dans le composant.", "Single-key shortcuts (letters in the “tree” dashboard and the manual, digits in the setup assistant and shutdown confirmation, any key to skip startup or shutdown) only act while focus is inside the component."),
        ("12.11", "Les contenus additionnels apparaissant au survol, au focus ou à l’activation sont-ils atteignables au clavier?", "Are additional contents on hover, focus or activation keyboard reachable?", NA, "", ""),
    ]),
    ("Consultation", "Consultation", [
        ("13.1", "L’utilisateur a-t-il le contrôle de chaque limite de temps?", "Does the user control each time limit?", NA, "Aucune limite de temps.", "No time limits."),
        ("13.2", "L’ouverture d’une nouvelle fenêtre ne se fait-elle pas sans action de l’utilisateur?", "Do new windows open only on user action?", C, "Aucune ouverture automatique; les liens s’ouvrent dans le même onglet.", "No automatic opening; links open in the same tab."),
        ("13.3", "Chaque document bureautique en téléchargement a-t-il une version accessible?", "Does each downloadable office document have an accessible version?", NA, "Aucun document en téléchargement.", "No downloadable documents."),
        ("13.4", "La version accessible d’un document bureautique offre-t-elle la même information?", "Does the accessible version of an office document offer the same information?", NA, "", ""),
        ("13.5", "Chaque contenu cryptique a-t-il une alternative?", "Does each cryptic content have an alternative?", C, "Art ASCII décoratif masqué aux technologies d’assistance : le nom est en texte dans le h1, les entreprises et les technologies des logos sont citées dans le texte de chaque poste; symbole « # » des liens d’ancre doté d’un intitulé explicite.", "Decorative ASCII art hidden from assistive technologies: the name is real text in the h1 and the companies and technologies in the logos are named in each job’s text; the “#” anchor symbol has an explicit label."),
        ("13.6", "L’alternative de chaque contenu cryptique est-elle pertinente?", "Is the alternative of each cryptic content relevant?", C, "", ""),
        ("13.7", "Les changements brusques de luminosité et les effets de flash sont-ils correctement utilisés?", "Are sudden brightness changes and flashes used correctly?", C, "Aucun flash : les effets d’écran, y compris continus, ne changent que très faiblement la luminosité.", "No flash: screen effects, including continuous ones, change brightness only very slightly."),
        ("13.8", "Chaque contenu en mouvement ou clignotant est-il contrôlable?", "Can each moving or blinking content be controlled?", C, "Les animations d’entrée durent 3 s au plus; le démarrage simulé de l’accueil (6,5 s, une fois par session) se passe par un bouton, une touche ou un clic, comme l’arrêt simulé (10 s, déclenché et confirmé par l’utilisateur). Le défaut de rafraîchissement et le curseur clignotant, continus, s’arrêtent avec le bouton « Scintillement » des réglages; ces animations sont désactivées par la préférence de mouvement réduit. L’horloge de la barre du haut change chaque seconde : un clic sur elle la fige, un second la relance.", "Entry animations last 3 s at most; the simulated boot of the home page (6.5 s, once per session) can be skipped with a button, a key or a click, like the simulated shutdown (10 s, started and confirmed by the user). The continuous screen refresh effect and blinking cursor are stopped with the “Flicker” button in the settings; these animations are disabled by the reduced motion preference. The clock in the top bar changes every second: one click on it freezes it, another restarts it."),
        ("13.9", "Le contenu est-il consultable quelle que soit l’orientation de l’écran?", "Is content viewable in any screen orientation?", C, "", ""),
        ("13.10", "Les fonctionnalités utilisables par un geste complexe le sont-elles par un geste simple?", "Are complex-gesture features usable with a simple gesture?", NA, "", ""),
        ("13.11", "Les actions déclenchées au pointeur sur un point unique peuvent-elles être annulées?", "Can single-pointer actions be cancelled?", C, "Éléments natifs, activation au relâchement.", "Native elements, activated on release."),
        ("13.12", "Les fonctionnalités déclenchées par un mouvement de l’appareil sont-elles utilisables autrement?", "Are motion-triggered features usable otherwise?", NA, "", ""),
    ]),
]
assert sum(len(t[2]) for t in THEMES) == 106
ALL = [c for t in THEMES for c in t[2]]
N_C, N_NA = sum(c[3] == C for c in ALL), sum(c[3] == NA for c in ALL)
N_NC = len(ALL) - N_C - N_NA
RATE = round(100 * N_C / (N_C + N_NC))
# Tant que l'essai au lecteur d'écran n'est pas fait, aucun niveau de conformité n'est annoncé.
# Après l'essai : passer à True, ajuster la grille et AUDIT_DATE, puis le pied de page de 404.html.
SR_TESTED = False
STATUS_FR, STATUS_EN = (("totalement conforme", "fully compliant") if N_NC == 0 else ("partiellement conforme", "partially compliant")) \
    if SR_TESTED else ("en cours de vérification", "under review")

# ------------------------------------------------------------------ Textes par langue
L = {
    "fr": dict(
        lang="fr-CA", og="fr_CA", skip="Aller au contenu", main_id="contenu", nav_label="Sections de la page",
        nav=[("", "Accueil"), ("profil", "Profil"), ("competences", "Compétences"), ("experience", "Expérience"), ("formation", "Formation"), ("langues", "Langues"), ("interets", "Intérêts"), ("contact", "Contact")],
        footer_a11y=f"Accessibilité : {STATUS_FR}",
        footer_map="Plan du site", refresh="Scintillement", theme="Thème clair", footer_note="© 2026 Guillaume Sagot. Site statique, sans témoins (cookies) ni outil de suivi.",
        footer_label="Liens de pied de page", other="English", other_lang="en-CA", other_hidden=" version",
        a11y_dir="accessibilite/", map_dir="plan-du-site/", home="",
    ),
    "en": dict(
        lang="en-CA", og="en_CA", skip="Skip to content", main_id="content", nav_label="Page sections",
        nav=[("", "Home"), ("summary", "Summary"), ("skills", "Skills"), ("experience", "Experience"), ("education", "Education"), ("languages", "Languages"), ("interests", "Interests"), ("contact", "Contact")],
        footer_a11y=f"Accessibility: {STATUS_EN}",
        footer_map="Site map", refresh="Flicker", theme="Light theme", footer_note="© 2026 Guillaume Sagot. Static site, no cookies, no tracking.",
        footer_label="Footer links", other="Français", other_lang="fr-CA", other_hidden=" (version française)",
        a11y_dir="en/accessibility/", map_dir="en/site-map/", home="en/",
    ),
}
OTHER = {"fr": "en", "en": "fr"}


def rel(from_dir, target):
    """Chemin relatif entre deux chemins de la racine du site (répertoires terminés par /)."""
    depth = from_dir.count("/")
    return "../" * depth + target if target or depth else "./"


def anchor_link(lang, target, label):
    return f'<a class="anchor" href="#{target}"><span class="visually-hidden">{label}</span></a>'


def head_block(lang, page_dir, other_dir, title, desc):
    t = L[lang]
    hreflangs = {"fr": page_dir if lang == "fr" else other_dir, "en": page_dir if lang == "en" else other_dir}
    return f"""<!doctype html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="author" content="Guillaume Sagot">
<link rel="canonical" href="{SITE}{page_dir}">
<link rel="alternate" hreflang="fr-CA" href="{SITE}{hreflangs['fr']}">
<link rel="alternate" hreflang="en-CA" href="{SITE}{hreflangs['en']}">
<link rel="alternate" hreflang="x-default" href="{SITE}{hreflangs['fr']}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:url" content="{SITE}{page_dir}">
<meta property="og:locale" content="{t['og']}">
<meta name="theme-color" content="#181818">
<link rel="icon" href="{rel(page_dir, 'favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="{rel(page_dir, 'assets/css/style.min.css')}" integrity="sha384-SRI" crossorigin="anonymous">
<script src="{rel(page_dir, 'assets/js/hooks.min.js')}" integrity="sha384-SRI" crossorigin="anonymous"></script>
<script src="{rel(page_dir, 'assets/js/site.min.js')}" integrity="sha384-SRI" crossorigin="anonymous"></script>
</head>"""


def header_block(lang, page_dir, other_dir):
    t = L[lang]
    home = rel(page_dir, t["home"])
    items = "\n".join(f'        <li><a href="{home}#{i}">{label}</a></li>' for i, label in t["nav"])
    return f"""<body>
<a class="skip-link" href="#{t['main_id']}">{t['skip']}</a>

<header class="site-header">
  <div class="wrap">
    <nav class="site-nav" aria-label="{t['nav_label']}">
      <ul>
{items}
      </ul>
    </nav>
    <div class="header-tools">
      <button type="button" class="theme-toggle" aria-pressed="false" hidden>{t['theme']}</button>
      <button type="button" class="refresh-toggle" aria-pressed="false" hidden>{t['refresh']}</button>
      <p class="lang-switch"><a href="{rel(page_dir, other_dir)}" hreflang="{t['other_lang']}" lang="{t['other_lang']}">{t['other']}<span class="visually-hidden">{t['other_hidden']}</span></a></p>
    </div>
  </div>
</header>"""


def footer_block(lang, page_dir, current=None):
    t = L[lang]
    def item(target, label):
        cur = ' aria-current="page"' if current == target else ""
        return f'<li><a href="{rel(page_dir, target)}"{cur}>{label}</a></li>'
    return f"""<footer class="site-footer">
  <div class="wrap">
    <ul class="footer-links" aria-label="{t['footer_label']}">
      {item(t['a11y_dir'], t['footer_a11y'])}
      {item(t['map_dir'], t['footer_map'])}
    </ul>
    <p>{t['footer_note']}</p>
  </div>
</footer>
</body>
</html>
"""


def section(lang, sid, title, body):
    label = f"Lien vers la section {title}" if lang == "fr" else f"Link to the {title} section"
    return f"""  <section id="{sid}" aria-labelledby="{sid}-titre">
    <div class="wrap">
      <div class="head"><h2 id="{sid}-titre">{title}</h2>{anchor_link(lang, sid, label)}</div>
{body}
    </div>
  </section>
"""


# ------------------------------------------------------------------ Déclaration d'accessibilité
def a11y_page(lang):
    t, fr = L[lang], lang == "fr"
    page_dir, other_dir = t["a11y_dir"], L[OTHER[lang]]["a11y_dir"]
    title = "Déclaration d’accessibilité | Guillaume SAGOT" if fr else "Accessibility statement | Guillaume SAGOT"
    desc = ("Déclaration d’accessibilité RGAA 4.1.2 du portfolio de Guillaume Sagot : état de conformité, résultats et grille d’audit détaillée."
            if fr else "RGAA 4.1.2 accessibility statement for Guillaume Sagot’s portfolio: compliance status, results and detailed audit grid.")
    if SR_TESTED:
        verdict = (f"Le site est <strong>{STATUS_FR}</strong> avec le RGAA 4.1.2." if fr
                   else f"This website is <strong>{STATUS_EN}</strong> with RGAA 4.1.2.")
        provisional, sr_line = "", ""
    else:
        verdict = (f"La conformité au RGAA 4.1.2 est <strong>{STATUS_FR}</strong> : l’essai avec un lecteur d’écran reste à faire." if fr
                   else f"Compliance with RGAA 4.1.2 is <strong>{STATUS_EN}</strong>: screen reader testing is still to be done.")
        provisional = "<strong>Résultats provisoires.</strong> " if fr else "<strong>Provisional results.</strong> "
        sr_line = ("\n        <li>Aucun essai avec un lecteur d’écran à ce jour</li>" if fr else "\n        <li>No screen reader testing yet</li>")
    mail = (f'<a href="#retour" data-mail="{MAIL}">m’écrire un courriel</a>' if fr
            else f'<a href="#feedback" data-mail="{MAIL}">send me an email</a>')
    linkedin = '<a href="https://www.linkedin.com/in/guillaume-sagot-365758bb/" rel="noopener noreferrer">LinkedIn</a>'

    rows_out = []
    for n, (tfr, ten, crits) in enumerate(THEMES, start=1):
        name = tfr if fr else ten
        tid = f"thematique-{n}" if fr else f"topic-{n}"
        rows = []
        for num, cfr, cen, st, nfr, nen in crits:
            label, note = (cfr, nfr) if fr else (cen, nen)
            result = {"C": "Conforme" if fr else "Compliant", "NA": "Non applicable" if fr else "Not applicable"}[st]
            note_html = f'<p class="note">{note}</p>' if note else ""
            rows.append(f'            <tr><th scope="row">{num}</th><td><p>{label}</p>{note_html}</td><td class="result-{st.lower()}">{result}</td></tr>')
        caption = (f"Thématique {n} : {name}" if fr else f"Topic {n}: {name}")
        anchor_label = (f"Lien vers la thématique {n}, {name}" if fr else f"Link to topic {n}, {name}")
        rows_out.append(f"""      <div class="head grid-head" id="{tid}"><h3>{caption}</h3>{anchor_link(lang, tid, anchor_label)}</div>
      <table class="audit">
        <caption class="visually-hidden">{caption}</caption>
        <thead><tr><th scope="col">{'Critère' if fr else 'Criterion'}</th><th scope="col">{'Intitulé' if fr else 'Description'}</th><th scope="col">{'Résultat' if fr else 'Result'}</th></tr></thead>
        <tbody>
{chr(10).join(rows)}
        </tbody>
      </table>""")
    toc = "\n".join(
        f'        <li><a href="#{("thematique-" if fr else "topic-")}{n}">{(tfr if fr else ten)}</a></li>'
        for n, (tfr, ten, _) in enumerate(THEMES, start=1))

    if fr:
        sections = [
            ("etat", "État de conformité", f"""      <p>Guillaume Sagot s’engage à rendre son site accessible, conformément au Référentiel général d’amélioration de
      l’accessibilité (RGAA), version 4.1.2, qui reprend les critères des WCAG 2.1 de niveaux A et AA.</p>
      <p>Cette déclaration s’applique au site <a href="{rel(page_dir, '')}">guillaume.sagotg.dev</a>, en français et en anglais.</p>
      <p class="callout">{verdict}</p>"""),
            ("resultats", "Résultats des tests", f"""      <p>{provisional}L’audit interne réalisé le <time datetime="{AUDIT_DATE[0]}">{AUDIT_DATE[1]}</time> révèle que <strong>{RATE} %</strong> des
      critères applicables sont respectés.</p>
      <ul class="plain">
        <li>{N_C} critères conformes</li>
        <li>{N_NC} critère{'s' if N_NC > 1 else ''} non conforme{'s' if N_NC > 1 else ''}</li>
        <li>{N_NA} critères non applicables (aucune image, vidéo ni cadre)</li>
      </ul>
      <p>Au-delà du RGAA, les contrastes des textes respectent le niveau AAA des WCAG (au moins 7:1).</p>"""),
            ("non-accessibles", "Contenus non accessibles", """      <p>Aucun contenu non conforme ni dérogation n’a été identifié.</p>"""),
            ("etablissement", "Établissement de cette déclaration", f"""      <p>Déclaration établie le <time datetime="{AUDIT_DATE[0]}">{AUDIT_DATE[1]}</time>.</p>
      <h3>Technologies utilisées</h3>
      <ul class="plain"><li>HTML5</li><li>CSS</li><li>JavaScript, en amélioration progressive : le site reste utilisable sans</li></ul>
      <h3>Environnement de test</h3>
      <ul class="plain">
        <li>Google Chrome 155 sous Linux, écran de démarrage, modes terminal et simple</li>
        <li>Largeurs d’écran de 320 px et 1280 px, texte agrandi à 200 %, espacement du texte augmenté</li>
        <li>Navigation au clavier seul</li>{sr_line}
      </ul>
      <h3>Outils d’évaluation</h3>
      <ul class="plain">
        <li>axe-core 4.14.1 (règles WCAG 2.2 A, AA, AAA et bonnes pratiques)</li>
        <li>Validateur Nu du W3C (code HTML)</li>
        <li>Arbre d’accessibilité de Chrome (noms, rôles et états)</li>
        <li>Calcul des rapports de contraste selon la formule WCAG 2</li>
      </ul>
      <h3>Pages auditées</h3>
      <ul class="plain">
        <li><a href="{rel(page_dir, '')}">Accueil</a> et sa version <a href="{rel(page_dir, 'en/')}" hreflang="en-CA" lang="en-CA">anglaise</a></li>
        <li>Déclaration d’accessibilité (cette page) et sa version anglaise</li>
        <li><a href="{rel(page_dir, 'plan-du-site/')}">Plan du site</a> et sa version anglaise</li>
        <li>Page d’erreur 404</li>
      </ul>"""),
            ("grille", "Grille d’audit détaillée", f"""      <p>Résultat de chacun des 106 critères du RGAA 4.1.2, regroupés en 13 thématiques.</p>
      <nav aria-label="Thématiques de la grille">
      <ul class="toc">
{toc}
      </ul>
      </nav>
{chr(10).join(rows_out)}"""),
            ("retour", "Retour d’information et contact", f"""      <p>Si vous n’arrivez pas à accéder à un contenu ou à un service, vous pouvez me le signaler pour obtenir une
      alternative accessible ou le contenu sous une autre forme : {mail} ou me contacter sur {linkedin}.</p>"""),
        ]
        h1, intro = "Déclaration d’accessibilité", "Résultat de l’audit de ce site selon le RGAA 4.1.2."
    else:
        sections = [
            ("status", "Compliance status", f"""      <p>Guillaume Sagot is committed to making this website accessible, in line with the French accessibility
      standard RGAA (Référentiel général d’amélioration de l’accessibilité) version 4.1.2, which covers the WCAG 2.1
      level A and AA success criteria.</p>
      <p>This statement applies to <a href="{rel(page_dir, 'en/')}">guillaume.sagotg.dev</a>, in French and English.</p>
      <p class="callout">{verdict}</p>"""),
            ("results", "Test results", f"""      <p>{provisional}The internal audit carried out on <time datetime="{AUDIT_DATE[0]}">{AUDIT_DATE[2]}</time> shows that
      <strong>{RATE}%</strong> of the applicable criteria are met.</p>
      <ul class="plain">
        <li>{N_C} criteria compliant</li>
        <li>{N_NC} criteri{'a' if N_NC != 1 else 'on'} non-compliant</li>
        <li>{N_NA} criteria not applicable (no images, video or frames)</li>
      </ul>
      <p>Beyond RGAA, text contrast meets WCAG level AAA (at least 7:1).</p>"""),
            ("non-accessible", "Non-accessible content", """      <p>No non-compliant content or exemption has been identified.</p>"""),
            ("preparation", "Preparation of this statement", f"""      <p>Statement prepared on <time datetime="{AUDIT_DATE[0]}">{AUDIT_DATE[2]}</time>.</p>
      <h3>Technologies used</h3>
      <ul class="plain"><li>HTML5</li><li>CSS</li><li>JavaScript, as progressive enhancement: the site remains usable without it</li></ul>
      <h3>Test environment</h3>
      <ul class="plain">
        <li>Google Chrome 155 on Linux, boot screen, terminal and simple modes</li>
        <li>Screen widths of 320px and 1280px, text enlarged to 200%, increased text spacing</li>
        <li>Keyboard-only navigation</li>{sr_line}
      </ul>
      <h3>Evaluation tools</h3>
      <ul class="plain">
        <li>axe-core 4.14.1 (WCAG 2.2 A, AA, AAA and best-practice rules)</li>
        <li>W3C Nu HTML validator</li>
        <li>Chrome accessibility tree (names, roles and states)</li>
        <li>Contrast ratios computed with the WCAG 2 formula</li>
      </ul>
      <h3>Audited pages</h3>
      <ul class="plain">
        <li><a href="{rel(page_dir, 'en/')}">Home page</a> and its <a href="{rel(page_dir, '')}" hreflang="fr-CA" lang="fr-CA">French version</a></li>
        <li>Accessibility statement (this page) and its French version</li>
        <li><a href="{rel(page_dir, 'en/site-map/')}">Site map</a> and its French version</li>
        <li>404 error page</li>
      </ul>"""),
            ("audit-grid", "Detailed audit grid", f"""      <p>Result for each of the 106 RGAA 4.1.2 criteria, grouped into 13 topics. Criterion wording is a summary
      translation of the French original.</p>
      <nav aria-label="Audit grid topics">
      <ul class="toc">
{toc}
      </ul>
      </nav>
{chr(10).join(rows_out)}"""),
            ("feedback", "Feedback and contact", f"""      <p>If you cannot access some content or a feature, let me know so I can provide an accessible alternative or
      the content in another format: {mail} or reach me on {linkedin}.</p>"""),
        ]
        h1, intro = "Accessibility statement", "Audit results for this website against RGAA 4.1.2."

    body = "".join(section(lang, sid, title_, content) for sid, title_, content in sections)
    return (head_block(lang, page_dir, other_dir, title, desc) + "\n" + header_block(lang, page_dir, other_dir) + f"""

<main id="{t['main_id']}" tabindex="-1">
  <div class="wrap">
    <div class="hero page-hero">
      <h1>{h1}</h1>
      <p class="lead">{intro}</p>
    </div>
  </div>

{body}</main>

""" + footer_block(lang, page_dir, current=page_dir))


# ------------------------------------------------------------------ Plan du site
def sitemap_page(lang):
    t, fr = L[lang], lang == "fr"
    page_dir, other_dir = t["map_dir"], L[OTHER[lang]]["map_dir"]
    home = rel(page_dir, t["home"])
    src = (ROOT / (t["home"] + "index.html")).read_text(encoding="utf-8")
    # Sections et postes lus directement dans la page d'accueil, pour rester synchronisés
    secs = re.findall(r'<section id="([^"]+)" aria-labelledby="[^"]+">\s*<div class="wrap">\s*<div class="head"><h2 id="[^"]+">(.*?)</h2>', src)
    jobs = re.findall(r'<article class="job" id="([^"]+)"[^>]*>\s*<div class="head"><h3 id="[^"]+">(.*?)</h3>', src)
    orgs = re.findall(r'<p class="org">([^<,]+)', src)
    # Ce balisage est lu par expressions régulières : sans ces vérifications, le plan se viderait sans erreur
    assert len(secs) == 7 and len(jobs) == 5, f"accueil illisible : {len(secs)} sections, {len(jobs)} postes"
    items = []
    for sid, label in secs:
        sub = ""
        if sid == "experience":
            sub = "\n            <ul>\n" + "\n".join(
                f'              <li><a href="{home}#{jid}">{jl}, {org}</a></li>' for (jid, jl), org in zip(jobs, orgs)) + "\n            </ul>"
        items.append(f'          <li><a href="{home}#{sid}">{label}</a>{sub}</li>')
    title = "Plan du site | Guillaume SAGOT" if fr else "Site map | Guillaume SAGOT"
    desc = "Plan du site du portfolio de Guillaume Sagot." if fr else "Site map of Guillaume Sagot’s portfolio."
    a11y = rel(page_dir, t["a11y_dir"])
    other_home = rel(page_dir, L[OTHER[lang]]["home"])
    nav_label = "Plan du site" if fr else "Site map"
    return (head_block(lang, page_dir, other_dir, title, desc) + "\n" + header_block(lang, page_dir, other_dir) + f"""

<main id="{t['main_id']}" tabindex="-1">
  <div class="wrap">
    <div class="hero page-hero">
      <h1>{'Plan du site' if fr else 'Site map'}</h1>
    </div>
    <nav aria-label="{nav_label}">
      <ul class="sitemap">
        <li><a href="{home}">{'Accueil' if fr else 'Home'}</a>
          <ul>
{chr(10).join(items)}
          </ul>
        </li>
        <li><a href="{a11y}">{'Déclaration d’accessibilité' if fr else 'Accessibility statement'}</a></li>
        <li><a href="./" aria-current="page">{'Plan du site' if fr else 'Site map'}</a></li>
        <li><a href="{other_home}" hreflang="{t['other_lang']}" lang="{t['other_lang']}">{'English version' if fr else 'Version française'}</a></li>
      </ul>
    </nav>
  </div>
</main>

""" + footer_block(lang, page_dir, current=page_dir))


# ------------------------------------------------------------------ Écriture
for lang in ("fr", "en"):
    for page_dir, html in ((L[lang]["a11y_dir"], a11y_page(lang)), (L[lang]["map_dir"], sitemap_page(lang))):
        out = ROOT / page_dir / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        old = out.read_text(encoding="utf-8") if out.exists() else ""
        # Conserver les empreintes SRI déjà calculées
        for m in re.finditer(r'(href|src)="([^"]+)" integrity="(sha384-[^"]+)"', old):
            html = html.replace(f'{m[1]}="{m[2]}" integrity="sha384-SRI"', f'{m[1]}="{m[2]}" integrity="{m[3]}"')
        out.write_text(html, encoding="utf-8")

    # Pied de page commun sur la page d'accueil
    home_file = ROOT / L[lang]["home"] / "index.html"
    s = home_file.read_text(encoding="utf-8")
    s = re.sub(r'<footer class="site-footer">.*</html>\n?', footer_block(lang, L[lang]["home"]), s, flags=re.S)
    home_file.write_text(s, encoding="utf-8")

print(f"RGAA : {N_C} C, {N_NC} NC, {N_NA} NA, taux {RATE} %")
