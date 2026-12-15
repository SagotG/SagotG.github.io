"""Écrit les palettes dans style.css et leurs boutons dans les pages d'accueil."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

# fond, texte, accent, puis rouge à blanc, relevés sur les images de terminalcolors.com
PALETTES = {
    "dark-apprentice": ("Apprentice", "262626 bcbcbc 5f875f", "af5f5f 5f875f 87875f 5f87af 5f5f87 5f8787 6c6c6c"),
    "dark-ayu": ("Ayu", "0b0e14 bfbdb6 e6b450", "ea6c73 7fd962 f9af4f 53bdfa cda1fa 90e1c6 c7c7c7"),
    "dark-catppuccin": ("Catppuccin Mocha", "1e1e2e cdd6f4 b4befe", "f38ba8 a6e3a1 f9e2af 89b4fa f5c2e7 94e2d5 a6adc8"),
    "dark-dracula": ("Dracula", "282a36 f8f8f2 ff79c6", "ff5555 50fa7b f1fa8c bd93f9 ff79c6 8be9fd f8f8f2"),
    "dark-everforest": ("Everforest", "2d353b d3c6aa 83c092", "e67e80 a7c080 dbbc7f 7fbbb3 d699b6 83c092 d3c6aa"),
    "dark-github": ("GitHub", "010409 e6edf3 f78166", "ff7b72 3fb950 d29922 58a6ff bc8cff 39c5cf b1bac4"),
    "light-ayu": ("Ayu", "f8f9fa 5c6166 ffaa33", "ea6c6d 6cbf43 eca944 3199e1 9e75c7 46ba94 c7c7c7"),
    "light-catppuccin": ("Catppuccin Latte", "eff1f5 4c4f69 7287fd", "d20f39 40a02b df8e1d 1e66f5 ea76cb 179299 acb0be"),
    "light-everforest": ("Everforest", "fdf6e3 5c6a72 35a77c", "f85552 8da101 dfa000 3a94c5 df69ba 35a77c 939f91"),
    "light-github": ("GitHub", "f6f8fa 1f2328 fd8c73", "cf222e 116329 4d2d00 0969da 8250df 1b7c83 6e7781"),
    "light-gruvbox": ("Gruvbox", "fbf1c7 3c3836 d65d0e", "cc241d 98971a d79921 458588 b16286 689d6a 7c6f64"),
    "light-kanagawa": ("Kanagawa Lotus", "f2ecbc 545464 545464", "c84053 6f894e 77713f 4d699b b35b79 597b75 545464"),
}
DEFAULTS = {
    "dark": ("Cursor", "181818 E4E4E4 9DD0DF", "FFB4BC A8CC8C DBAB79 9DD0DF BE9DD0 7FD1C4 E4E4E4"),
    "light": ("Notion", "FFFFFF 37352F 1B4F8A", "8A2A25 2F6B3A 7A5A14 1B4F8A 6B3F8A 1D6B6B 55534E"),
}
SCAN, ROLL = 0.15, 0.04


def rgb(color):
    return [int(color[i:i + 2], 16) for i in (0, 2, 4)]


def mix(a, b, t):
    return "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(rgb(a), rgb(b)))


def luminance(color):
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (v / 255 for v in rgb(color)))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    low, high = sorted((luminance(a), luminance(b)))
    return (high + 0.05) / (low + 0.05)


def views(fg, bg, dark):
    yield fg, bg
    if dark:
        yield mix(fg, "000000", SCAN), mix(bg, "000000", SCAN)
        yield mix(fg, "ffffff", ROLL), mix(bg, "ffffff", ROLL)


def legible(color, backgrounds, minimum, dark):
    """Éclaircit ou fonce la couleur, juste assez pour le contraste voulu."""
    end = "ffffff" if dark else "000000"
    for step in range(101):
        tried = mix(color, end, step / 100)
        if all(ratio(f, b) >= minimum for bg in backgrounds for f, b in views(tried, bg, dark)):
            return tried
    raise SystemExit(f"contraste impossible : {color} sur {backgrounds}")


def variables(base, colors, dark):
    bg, text, accent = base.split()
    surface = mix(bg, text, 0.04)
    on = (bg, surface)
    return {
        "bg": bg, "surface": surface,
        "text": legible(text, on, 7.1, dark),
        "accent": legible(accent, on, 7.1, dark),
        "muted": legible(mix(text, bg, 0.15), on, 7.1, dark),
        "border": legible(mix(bg, text, 0.4), on, 3.1, dark),
        "rule": mix(bg, text, 0.12),
        "error": legible(colors.split()[0], on, 7.1, dark),
    }


def between(path, start, end, body):
    source = path.read_text(encoding="utf-8")
    head, rest = source.split(start)
    path.write_text(head + start + body + end + rest.split(end)[1], encoding="utf-8")


def sample(base, colors):
    bg, text, _ = base.split()
    bars = "".join(f'<rect x="{4 + i * 6}" y="7" width="4" height="14" fill="#{c}"/>' for i, c in enumerate(colors.split()[:6] + [text]))
    return f'<svg viewBox="0 0 48 28" width="48" height="28" aria-hidden="true" focusable="false"><rect width="48" height="28" fill="#{bg}"/>{bars}</svg>'


def button(ident, name, base, colors, lang):
    shade = ("sombre" if lang == "fr" else "dark") if ident.startswith("dark") else ("clair" if lang == "fr" else "light")
    return (f'<button type="button" class="swatch" data-pick="{ident}" aria-pressed="false" title="{name} ({shade})">'
            f'{sample(base, colors)}'
            f'<span class="visually-hidden">{name} ({shade})</span></button>')


def setup_step(every, lang):
    fr = lang == "fr"
    rows = []
    for n, ident in enumerate(sorted(every, key=lambda i: i.split("-")[0] != "dark"), 1):
        name, base, colors = every[ident]
        shade = ("sombre" if fr else "dark") if ident.startswith("dark") else ("clair" if fr else "light")
        mark = (" — par défaut" if fr else " — default") if ident == "dark" else ""
        rows.append(f'      <button type="button" class="setup-choice" data-theme-pick="{ident}">{sample(base, colors)}{n}) {name} ({shade}){mark}</button>\n')
    title = "Sélectionner le thème" if fr else "Select the theme"
    back = "Langue" if fr else "Language"
    return (f'    <div class="setup-step" data-step="theme" role="group" aria-labelledby="setup-theme" hidden>\n'
            f'      <p class="setup-title" id="setup-theme">&gt; {title}</p>\n' + "".join(rows) +
            f'      <button type="button" class="setup-choice" data-back="lang">0) {back}</button>\n    </div>\n')


def main():
    css = "".join(
        f':root[data-palette="{ident}"] {{ ' + "".join(f"--{k}: #{v}; " for k, v in variables(base, colors, ident.startswith("dark")).items()) + "}\n"
        for ident, (_, base, colors) in PALETTES.items())
    between(ROOT / "assets/css/style.css", "/* themes:debut */\n", "/* themes:fin */", css)
    every = {**DEFAULTS, **PALETTES}
    for page, lang, titles in (("index.html", "fr", ("Thèmes sombres", "Thèmes clairs")), ("en/index.html", "en", ("Dark themes", "Light themes"))):
        groups = ""
        for tone, title in zip(("dark", "light"), titles):
            buttons = "".join(f"            {button(i, *every[i], lang)}\n" for i in every if i.split("-")[0] == tone)
            groups += f'          <div class="swatches" role="group" aria-label="{title}">\n            <p aria-hidden="true">{title}</p>\n{buttons}          </div>\n'
        between(ROOT / page, "<!-- themes:debut -->\n", "          <!-- themes:fin -->", groups)
        between(ROOT / page, "<!-- setup-themes:debut -->\n", "    <!-- setup-themes:fin -->", setup_step(every, lang))


if __name__ == "__main__":
    main()
