"""Bandeaux de fêtes pour la signature mail d'Élu'minati : « Joyeuses fêtes » et « Meilleurs vœux ANNÉE ».
Usage : python3 bandeaux-fetes.py dossier_sortie [annee]
Images en 2x (440 x 170), à afficher en 220 x 85. 1re image = dessin complet (Outlook classique
n'affiche que la première image), animation en boucle trois fois puis arrêt.
Polices : AlexBrush (OFL) et Barlow Condensed (OFL), dans ce dossier."""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFont

DOSSIER = sys.argv[1]
ANNEE = sys.argv[2] if len(sys.argv) > 2 else "2027"
ICI = os.path.dirname(os.path.abspath(__file__))
W, H, S = 440, 170, 2
BLANC, OR, ROUGE = (255, 255, 255), (226, 194, 27), (196, 22, 28)
NF = 36  # images par boucle


def police(nom, t):
    return ImageFont.truetype(os.path.join(ICI, nom), t * S)


def degrade(haut, bas):
    im = Image.new("RGB", (W * S, H * S))
    d = ImageDraw.Draw(im)
    for y in range(H * S):
        k = y / (H * S - 1)
        d.line((0, y, W * S, y), fill=tuple(round(haut[j] + (bas[j] - haut[j]) * k) for j in range(3)))
    return im


def P(pts):
    return [(x * S, y * S) for x, y in pts]


def rond(d, x, y, r, c):
    d.ellipse(((x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S), fill=c)


def etoile(d, x, y, r, c, branches=5, creux=0.45, rot=-math.pi / 2):
    pts = []
    for i in range(branches * 2):
        rr = r if i % 2 == 0 else r * creux
        a = rot + i * math.pi / branches
        pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    d.polygon(P(pts), fill=c)


def scintille(d, x, y, r, c):
    etoile(d, x, y, r, c, branches=4, creux=0.18, rot=0)


def collines(d, c, base, amp, phase, pas=4):
    pts = [(0, H)] + [(x, base - amp * math.sin(x / 70 + phase) - amp * 0.5 * math.sin(x / 31 + phase * 2))
                      for x in range(0, W + pas, pas)] + [(W, H)]
    d.polygon(P(pts), fill=c)


def sapin_neige(d, x, y, h, c=BLANC):
    """Petit sapin blanc stylisé (3 étages)."""
    l = h * 0.55
    for k in range(3):
        yy = y - h + k * h * 0.28
        ll = l * (0.55 + 0.25 * k)
        d.polygon(P([(x, yy), (x - ll / 2, yy + h * 0.42), (x + ll / 2, yy + h * 0.42)]), fill=c)
    d.rectangle(((x - h * 0.05) * S, (y - h * 0.06) * S, (x + h * 0.05) * S, y * S), fill=c)


def texte(d, xy, t, f, c, ancre="la", ombre=None):
    if ombre:
        d.text(((xy[0] + 1) * S, (xy[1] + 1.5) * S), t, font=f, fill=ombre, anchor=ancre)
    d.text((xy[0] * S, xy[1] * S), t, font=f, fill=c, anchor=ancre)


class Neige:
    def __init__(self, n, graine, rmin=1.2, rmax=2.8):
        r = random.Random(graine)
        self.f = [(r.uniform(0, W), r.uniform(0, H), r.uniform(rmin, rmax), r.choice([1, 2]), r.uniform(0, 6.3))
                  for _ in range(n)]

    def dessine(self, d, i, c=BLANC):
        for x0, y0, r, v, ph in self.f:
            y = (y0 + i * H * v / NF) % (H + 8) - 4          # boucle parfaite : v tours en NF images
            x = x0 + 4 * math.sin(2 * math.pi * i / NF + ph)
            rond(d, x, y, r, c)


def sauver(nom, frames, duree=90):
    small = [f.resize((W, H), Image.LANCZOS) for f in frames]
    planche = Image.new("RGB", (W, H * len(small)))
    for i, f in enumerate(small): planche.paste(f, (0, H * i))
    pal = planche.quantize(colors=192, method=Image.Quantize.MEDIANCUT)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in small]
    out = os.path.join(DOSSIER, nom + ".gif")
    q[0].save(out, save_all=True, append_images=q[1:], duration=[1400] + [duree] * (len(q) - 1),
              loop=2, optimize=True, disposal=1)
    small[0].save(os.path.join(DOSSIER, nom + ".png"))
    print(out, len(q), "images", os.path.getsize(out) // 1024, "Ko")


# ------------------------------------------------------------ Joyeuses fêtes
def fetes():
    fond = degrade((9, 44, 98), (21, 101, 192))
    d = ImageDraw.Draw(fond)
    r = random.Random(3)
    for _ in range(40):                                    # étoiles du ciel, fixes
        rond(d, r.uniform(0, W), r.uniform(0, 90), r.uniform(.4, .9), (190, 210, 240))
    collines(d, (205, 225, 245), 140, 6, 1.0)
    collines(d, BLANC, 150, 5, 2.4)
    # sapin décoré
    X, B = 78, 152
    d.rectangle(((X - 6) * S, (B - 12) * S, (X + 6) * S, (B + 2) * S), fill=(110, 70, 40))
    verts = [(20, 110, 60), (28, 130, 72), (36, 150, 84)]
    etages = [(B - 10, 46, 40), (B - 38, 38, 36), (B - 62, 28, 32)]
    for k, (yb, demi, h) in enumerate(etages):
        d.polygon(P([(X, yb - h), (X - demi, yb), (X + demi, yb)]), fill=verts[k])
        d.polygon(P([(X, yb - h), (X - demi, yb), (X - demi * .2, yb)]), fill=(16, 92, 50))
    # guirlandes dorées
    for (y1, l1), (y2, l2) in (((B - 74, 10), (B - 56, 22)), ((B - 50, 16), (B - 30, 32)), ((B - 26, 22), (B - 12, 40))):
        d.line(P([(X - l1, y1), (X + l2, y2)]), fill=OR, width=2 * S)
    # cadeaux
    for (gx, gw, gh, c, ruban) in ((X + 30, 20, 16, ROUGE, OR), (X + 52, 14, 12, OR, ROUGE), (X - 48, 16, 13, (240, 240, 245), ROUGE)):
        d.rectangle(((gx - gw / 2) * S, (B - gh) * S, (gx + gw / 2) * S, B * S), fill=c)
        d.rectangle(((gx - 1.5) * S, (B - gh) * S, (gx + 1.5) * S, B * S), fill=ruban)
        d.rectangle(((gx - gw / 2) * S, (B - gh / 2 - 1.5) * S, (gx + gw / 2) * S, (B - gh / 2 + 1.5) * S), fill=ruban)
        d.ellipse(((gx - 6) * S, (B - gh - 4) * S, (gx) * S, (B - gh + 1) * S), outline=ruban, width=S * 2)
        d.ellipse(((gx) * S, (B - gh - 4) * S, (gx + 6) * S, (B - gh + 1) * S), outline=ruban, width=S * 2)
    # texte
    texte(d, (282, 80), "Joyeuses", police("AlexBrush-Regular.ttf", 50), BLANC, "ms", ombre=(5, 30, 70))
    texte(d, (318, 126), "fêtes", police("AlexBrush-Regular.ttf", 62), OR, "ms", ombre=(5, 30, 70))

    boules = [(X - 20, B - 16), (X + 14, B - 22), (X - 8, B - 44), (X + 18, B - 46), (X - 4, B - 66), (X + 26, B - 14), (X - 32, B - 20)]
    couls = [ROUGE, OR, (240, 240, 245), ROUGE, OR, (230, 90, 140), (240, 240, 245)]
    neige = Neige(34, 11)
    frames = []
    for i in range(NF):
        im = fond.copy()
        dd = ImageDraw.Draw(im)
        for j, ((bx, by), c) in enumerate(zip(boules, couls)):
            allume = i == 0 or (i // 4 + j) % 3 != 0                 # clignote doucement
            rond(dd, bx, by, 3.4, c if allume else tuple(v // 2 for v in c))
            rond(dd, bx - 1, by - 1, 1, BLANC)
        k = 1 if i == 0 else 0.85 + 0.25 * math.sin(2 * math.pi * i / NF * 3)
        etoile(dd, X, B - 104, 9 * k, OR)
        rond(dd, X, B - 104, 2.2, (255, 245, 190))
        neige.dessine(dd, i)
        frames.append(im)
    sauver("bandeau-fetes", frames)


# ------------------------------------------------------------ Meilleurs vœux
def voeux():
    fond = degrade((24, 112, 170), (110, 190, 225))
    d = ImageDraw.Draw(fond)
    collines(d, (214, 236, 248), 132, 7, 0.3)
    for (x, y, h) in ((24, 140, 44), (52, 146, 60), (84, 138, 40), (112, 146, 34), (380, 142, 40), (408, 148, 58), (432, 140, 30)):
        sapin_neige(d, x, y, h, (235, 246, 252))
    collines(d, BLANC, 152, 4, 1.7)
    texte(d, (246, 70), "Meilleurs vœux", police("AlexBrush-Regular.ttf", 48), BLANC, "ms", ombre=(10, 70, 120))
    texte(d, (246, 134), ANNEE, police("BarlowCondensed-Bold.ttf", 62), OR, "ms", ombre=(10, 70, 120))

    r = random.Random(5)
    eclats = [(r.uniform(150, 345), r.uniform(12, 125), r.uniform(4, 8), r.randrange(NF)) for _ in range(14)]
    neige = Neige(26, 21, 1, 2.2)
    frames = []
    for i in range(NF):
        im = fond.copy()
        dd = ImageDraw.Draw(im)
        for (x, y, t, p) in eclats:
            ph = ((i - p) % NF) / NF                                  # chaque éclat brille à son tour
            k = max(0.0, math.sin(ph * math.pi * 2)) if i else 0.7
            if k > 0.05:
                scintille(dd, x, y, t * k, (255, 250, 215))
        neige.dessine(dd, i)
        frames.append(im)
    sauver("bandeau-voeux", frames)


os.makedirs(DOSSIER, exist_ok=True)
fetes()
voeux()
