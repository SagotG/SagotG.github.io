"""Dessine les logos des technologies en blocs colorés : écrit assets/js/logos.js et les classes de couleur de style.css.
Chaque logo est décrit par des formes dans un carré 0..100 ; une case de texte vaut 2 x 2 points."""
import math
import pathlib

COLS, ROWS = 24, 12
QUADRANTS = " ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█"  # masque : haut-gauche 1, haut-droit 2, bas-gauche 4, bas-droit 8


def poly(color, *points):
    def hit(x, y):
        inside = False
        for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]):
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                inside = not inside
        return inside
    return color, hit


def oval(color, cx, cy, rx, ry, angle=0, hole=0.0):
    """Ellipse, éventuellement inclinée ; hole > 0 en fait un anneau (proportion évidée)."""
    a = math.radians(angle)

    def hit(x, y):
        dx, dy = x - cx, y - cy
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        r = math.hypot(u / rx, v / ry)
        return hole <= r <= 1
    return color, hit


def stroke(color, width, *points):
    def hit(x, y):
        for (x1, y1), (x2, y2) in zip(points, points[1:]):
            dx, dy = x2 - x1, y2 - y1
            t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
            if math.hypot(x - x1 - t * dx, y - y1 - t * dy) <= width / 2:
                return True
        return False
    return color, hit


def rect(color, x, y, w, h):
    return poly(color, (x, y), (x + w, y), (x + w, y + h), (x, y + h))


WHITE = "#FFFFFF"

LOGOS = {
    "angular": ("Angular", [
        poly("#DD0031", (50, 0), (98, 17), (90, 78), (50, 100), (10, 78), (2, 17)),
        poly("#C3002F", (50, 0), (98, 17), (90, 78), (50, 100)),
        poly(WHITE, (50, 10), (21, 76), (33, 76), (50, 34), (67, 76), (79, 76)),
        rect(WHITE, 36, 54, 28, 10),
    ]),
    "react": ("React", [
        oval("#61DAFB", 50, 50, 50, 20, 0, .76),
        oval("#61DAFB", 50, 50, 50, 20, 60, .76),
        oval("#61DAFB", 50, 50, 50, 20, 120, .76),
        oval("#61DAFB", 50, 50, 10, 10),
    ]),
    "typescript": ("TypeScript", [
        rect("#3178C6", 0, 0, 100, 100),
        rect(WHITE, 14, 46, 36, 10), rect(WHITE, 27, 46, 10, 46),
        stroke(WHITE, 9, (86, 52), (64, 52), (60, 62), (66, 69), (80, 72), (86, 79), (81, 88), (58, 88)),
    ]),
    "nestjs": ("NestJS", [
        oval("#E0234E", 50, 60, 42, 40),
        poly("#E0234E", (22, 34), (30, 2), (46, 24)),
        poly("#E0234E", (44, 24), (66, 0), (66, 30)),
        poly("#E0234E", (62, 26), (92, 12), (86, 46)),
        stroke(WHITE, 8, (32, 80), (32, 44), (64, 78), (64, 42)),
    ]),
    "spring": ("Spring Boot", [
        oval("#6DB33F", 50, 50, 50, 50),
        poly("#FFFFFF", (22, 72), (24, 46), (40, 32), (62, 30), (80, 16), (84, 46), (74, 68), (54, 78), (34, 78), (22, 88)),
        stroke("#6DB33F", 7, (24, 84), (46, 66), (68, 50)),
    ]),
    "azure": ("Azure", [
        poly("#0062AD", (34, 6), (64, 6), (32, 96), (0, 86)),
        poly("#0078D4", (30, 64), (68, 64), (84, 94), (44, 80)),
        poly("#3CA5E8", (38, 6), (66, 6), (100, 90), (86, 96), (46, 56), (60, 42)),
    ]),
    "node": ("Node.js", [
        poly("#5FA04E", (50, 0), (94, 25), (94, 75), (50, 100), (6, 75), (6, 25)),
        stroke(WHITE, 9, (44, 34), (44, 68), (36, 74), (24, 68)),
        stroke(WHITE, 9, (78, 36), (60, 36), (56, 45), (63, 52), (74, 55), (79, 63), (73, 72), (56, 72)),
    ]),
    "go": ("Go", [
        stroke("#00ADD8", 6, (6, 34), (20, 34)), stroke("#00ADD8", 6, (0, 50), (18, 50)),
        stroke("#00ADD8", 6, (10, 66), (20, 66)),
        oval("#00ADD8", 42, 50, 18, 30, 0, .55),
        poly(None, (44, 36), (66, 22), (66, 48), (44, 48)),
        rect("#00ADD8", 42, 46, 18, 12),
        oval("#00ADD8", 82, 50, 18, 30, 0, .52),
    ]),
    "postgresql": ("PostgreSQL", [
        # silhouette blanche puis bleue : le contour détache l'éléphant du fond sombre
        oval(WHITE, 25, 34, 25, 34), oval(WHITE, 75, 34, 25, 34), oval(WHITE, 50, 36, 32, 37),
        stroke(WHITE, 30, (50, 50), (50, 82), (60, 90), (74, 84)),
        oval("#336791", 25, 34, 20, 29), oval("#336791", 75, 34, 20, 29), oval("#336791", 50, 36, 27, 32),
        stroke("#336791", 19, (50, 50), (50, 82), (60, 90), (73, 85)),
        stroke(WHITE, 5, (32, 18), (26, 46), (36, 66)), stroke(WHITE, 5, (68, 18), (74, 46), (64, 66)),
        oval(WHITE, 40, 36, 5, 6), oval(WHITE, 60, 36, 5, 6),
    ]),
    "anthropic": ("Anthropic", [
        poly("#D97757", (2, 88), (27, 12), (45, 12), (70, 88), (54, 88), (49, 72), (23, 72), (18, 88)),
        poly(None, (28, 57), (36, 31), (44, 57)),
        poly("#D97757", (55, 12), (72, 12), (98, 88), (81, 88)),
    ]),
    "git": ("Git", [
        poly("#F05032", (50, 0), (100, 50), (50, 100), (0, 50)),
        stroke("#FFFFFF", 7, (32, 24), (50, 40), (50, 72)),
        stroke("#FFFFFF", 7, (50, 40), (68, 56)),
        oval("#FFFFFF", 50, 40, 9, 9),
        oval("#FFFFFF", 50, 72, 9, 9),
        oval("#FFFFFF", 68, 56, 9, 9),
    ]),
    "nginx": ("Nginx", [
        poly("#009639", (50, 0), (93, 25), (93, 75), (50, 100), (7, 75), (7, 25)),
        stroke("#FFFFFF", 11, (34, 72), (34, 28), (66, 72), (66, 28)),
    ]),
    "kubernetes": ("Kubernetes", [
        poly("#326CE5", (50, 0), (89, 19), (99, 61), (72, 95), (28, 95), (1, 61), (11, 19)),
        oval("#FFFFFF", 50, 52, 26, 26, hole=0.62),
        stroke("#FFFFFF", 7, (50, 52), (50, 14)),
        stroke("#FFFFFF", 7, (50, 52), (80, 28)),
        stroke("#FFFFFF", 7, (50, 52), (87, 61)),
        stroke("#FFFFFF", 7, (50, 52), (66, 86)),
        stroke("#FFFFFF", 7, (50, 52), (34, 86)),
        stroke("#FFFFFF", 7, (50, 52), (13, 61)),
        stroke("#FFFFFF", 7, (50, 52), (20, 28)),
    ]),
    "docker": ("Docker", [
        *[rect("#2496ED", x, y, 11, 11) for x, y in ((17, 40), (30, 40), (43, 40), (56, 40), (30, 27), (43, 27), (56, 27), (56, 14))],
        poly("#2496ED", (2, 54), (76, 54), (80, 40), (87, 46), (98, 47), (93, 58), (84, 60), (74, 80), (54, 90), (28, 90), (10, 76)),
        oval(WHITE, 24, 68, 4, 4),
    ]),
}


def sector(color, cx, cy, inner, outer, start, end):
    """Portion d'anneau, angles en degrés (0 à droite, sens inverse des aiguilles)."""
    def hit(x, y):
        a = math.degrees(math.atan2(cy - y, x - cx)) % 360
        return inner <= math.hypot(x - cx, y - cy) <= outer and start <= a <= end
    return color, hit


# Logos des entreprises, d'après leurs sites officiels ; affichés en haut à gauche de chaque poste
COMPANIES = {
    "abbeal": ("Abbeal", [
        rect("#0E5050", 0, 0, 100, 100),
        rect(WHITE, 31.25, 16.67, 12.5, 12.5), rect(WHITE, 56.25, 16.67, 12.5, 12.5),
        rect(WHITE, 25, 37.5, 50, 8.34), rect(WHITE, 25, 54.17, 50, 8.34), rect(WHITE, 25, 70.83, 50, 8.34),
    ]),
    "societe-generale": ("Société Générale", [
        # liseré blanc de la version officielle « fond noir » ; invisible sur fond clair
        rect(WHITE, 0, 0, 100, 100), rect("#E60028", 2.08, 4.17, 95.84, 45.83), rect("#000000", 2.08, 50, 95.84, 45.83),
        rect(WHITE, 16.67, 45.8, 66.66, 8.4),
    ]),
    "placeloop": ("Placeloop", [
        sector("#00ABA8", 42, 40, 14.5, 25, 92, 358),
        poly("#00ABA8", (19.5, 49), (42, 99), (64.5, 49), (54, 57), (42, 62), (30, 57)),
        sector("#9BA1A5", 42, 40, 14.5, 25, 2, 82), sector("#9BA1A5", 42, 40, 32, 42, 2, 82),
        oval("#9BA1A5", 42, 40, 8.5, 8.5),
    ]),
    "crealytics": ("Crealytics", [
        oval("#2274A5", 10, 54.2, 8, 8), oval("#2BA6AD", 42, 50, 12, 12), oval("#FAA700", 81.8, 45.8, 16.5, 16.5),
        stroke(WHITE, 7, (79, 37.5), (87, 45.8), (79, 54.1)),
    ]),
}


def color_at(shapes, x, y):
    for color, hit in reversed(shapes):
        if hit(x, y):
            return color
    return None


def dot(shapes, col, row):
    """Couleur majoritaire d'un point (quart de case), sur 9 échantillons."""
    samples = [color_at(shapes, (col + (i + .5) / 3) * 100 / (COLS * 2), (row + (j + .5) / 3) * 100 / (ROWS * 2))
               for i in range(3) for j in range(3)]
    return max(dict.fromkeys(samples), key=samples.count)


def render(shapes):
    keys, art, fg, bg = {}, [], [], []
    for row in range(ROWS):
        line, ink, paper = "", "", ""
        for col in range(COLS):
            dots = [dot(shapes, col * 2 + dx, row * 2 + dy) for dy in (0, 1) for dx in (0, 1)]
            # Deux teintes au plus par case : celle du caractère et celle du fond
            tones = sorted(dict.fromkeys(dots), key=lambda c: (c is not None, dots.count(c)), reverse=True)
            front = tones[0]
            back = next((c for c in tones[1:]), None)
            mask = sum(1 << i for i, c in enumerate(dots) if front and c != back)
            line += QUADRANTS[mask]
            ink += keys.setdefault(front, "abcdefg"[len(keys)]) if front else " "
            paper += keys.setdefault(back, "abcdefg"[len(keys)]) if back else " "
        art.append(line), fg.append(ink), bg.append(paper)
    return {k: c for c, k in keys.items()}, art, fg, bg


def main():
    out = ["// Généré par tools/gen_logos.py : ne pas modifier à la main.",
           "// Logos en blocs colorés, affichés à côté de chaque expérience (décoratifs : le texte cite déjà les technologies).",
           "(function (global) {", '  "use strict";', "  global.LOGOS = {"]
    every = {**LOGOS, **COMPANIES}
    for key, (name, shapes) in every.items():
        colors, art, fg, bg = render(shapes)
        if key in COMPANIES:  # sans les rangées vides : le logo se pose juste au-dessus du titre
            used = [i for i, line in enumerate(art) if line.strip() or bg[i].strip()]
            art, fg, bg = (rows[used[0]:used[-1] + 1] for rows in (art, fg, bg))
        quote = lambda rows: "[" + ", ".join(f'"{r}"' for r in rows) + "]"
        out += [f"    \"{key}\": {{ name: \"{name}\",",
                "      colors: { " + ", ".join(f'{k}: "{c}"' for k, c in colors.items()) + " },",
                f"      art: {quote(art)},", f"      fg: {quote(fg)},", f"      bg: {quote(bg)} }},"]
    out += ["  };", "})(globalThis);", ""]
    root = pathlib.Path(__file__).resolve().parent.parent
    (root / "assets/js/logos.js").write_text("\n".join(out), encoding="utf-8")
    # La CSP interdit les styles en ligne : une classe par couleur, entre deux repères de la feuille
    css = root / "assets/css/style.css"
    head, rest = css.read_text(encoding="utf-8").split("/* logos:debut */")
    hexes = sorted({color for _, shapes in every.values() for color, _ in shapes if color})
    rules = "".join(f".c-{h[1:]} {{ color: {h}; }}\n.b-{h[1:]} {{ background-color: {h}; }}\n" for h in hexes)
    css.write_text(f"{head}/* logos:debut */\n{rules}/* logos:fin */{rest.split('/* logos:fin */')[1]}", encoding="utf-8")


if __name__ == "__main__":
    main()
