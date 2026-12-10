"""Blasons animés de Cépet pour la signature mail : flocons, cigogne, feu, papillon, reflet.
Usage : python3 blasons.py logo.png dossier_sortie [nom ...]
Images en 2x (210 x 150), à afficher en 105 x 75. 1re image = blason propre (Outlook classique
n'affiche que la première image), trois passages puis arrêt."""
import math, random, sys, os
from PIL import Image, ImageDraw, ImageChops

SRC, DOSSIER = sys.argv[1], sys.argv[2]
QUOI = sys.argv[3:] or ["flocons", "cigogne", "feu", "papillon", "reflet"]
W, H, S = 210, 150, 4
FOND = (255, 255, 255)
BLEU, ROUGE, OR = (14, 105, 189), (198, 13, 13), (230, 180, 0)

logo0 = Image.open(SRC).convert("RGBA")
lh = 128
lw = round(logo0.width * lh / logo0.height)
logo = logo0.resize((lw * S, lh * S), Image.LANCZOS)
LX, LY = (W - lw) // 2, H - lh - 6
K = lh / logo0.height                                   # échelle logo source -> image
CROIX = (LX + 50 * K, LY + 103 * K)                     # centre de la croix occitane

def toile():
    return Image.new("RGB", (W * S, H * S), FOND)

def image(avant=None, apres=None):
    im = toile()
    d = ImageDraw.Draw(im)
    if avant: avant(d)
    im.paste(logo, (LX * S, LY * S), logo)
    if apres: apres(d, im)
    return im.resize((W, H), Image.LANCZOS)

def outil(d, x0, y0, flip=1, rot=0.0, e=1.0, ey=None):
    ca, sa = math.cos(rot), math.sin(rot)
    ey = e if ey is None else ey
    def T(p):
        px, py = p[0] * flip * e, p[1] * ey
        return ((x0 + px * ca - py * sa) * S, (y0 + px * sa + py * ca) * S)
    def poly(pts, c, contour=None, w=1):
        d.polygon([T(p) for p in pts], fill=c, outline=contour, width=w * S // 2 if contour else 0)
    def ell(cx, cy, rx, ry, c, contour=None, n=28):
        poly([(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)], c, contour)
    def ligne(a, b, c, w=1.0):
        d.line((*T(a), *T(b)), fill=c, width=max(1, round(w * S)))
    return poly, ell, ligne

def melange(c, a):
    return tuple(round(FOND[j] + (c[j] - FOND[j]) * a) for j in range(3))

def sauver(nom, frames, durees, couleurs=128, cles=()):
    planche = Image.new("RGB", (W, H * (len(frames) + 1)), FOND)
    for i, f in enumerate(frames): planche.paste(f, (0, H * i))
    for i, c in enumerate(cles):          # couleurs imposées à la palette (petites surfaces)
        planche.paste(c, (i * 30, H * len(frames), i * 30 + 30, H * len(frames) + H))
    pal = planche.quantize(colors=couleurs, method=Image.Quantize.MEDIANCUT)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    out = os.path.join(DOSSIER, "logo-" + nom + ".gif")
    q[0].save(out, save_all=True, append_images=q[1:], duration=durees, loop=2, optimize=True, disposal=1)
    print(out, len(frames), "images", os.path.getsize(out) // 1024, "Ko")

# ---------------------------------------------------------------- flocons
def flocons():
    random.seed(7)
    N, F = 18, 30
    fl = [(random.uniform(0, W), random.uniform(0, H), random.uniform(2.2, 4.2), random.uniform(0, 6.28),
           random.choice([1, 1, 2])) for _ in range(N)]
    CF = (150, 190, 230)
    def flocon(d, x, y, r, a):
        for k in range(3):
            t = a + k * math.pi / 3
            dx, dy = math.cos(t) * r, math.sin(t) * r
            d.line(((x - dx) * S, (y - dy) * S, (x + dx) * S, (y + dy) * S), fill=CF, width=int(0.9 * S))
        d.ellipse(((x - .8) * S, (y - .8) * S, (x + .8) * S, (y + .8) * S), fill=CF)
    def dessin(f):
        def apres(d, im):
            for (x0, y0, r, a, v) in fl:
                y = (y0 + f / F * H * v) % (H + 10) - 5          # boucle parfaite
                x = x0 + 3 * math.sin(f / F * 2 * math.pi * v + a)
                flocon(d, x, y, r, a + f * 0.05)
            # petit chapeau de neige sur le bandeau CÉPET
            pts = [(LX + 2 + i * (lw - 4) / 24, LY + 1 - (2.2 + 1.6 * math.sin(i * 1.7)) * (1 if 0 < i < 24 else 0)) for i in range(25)]
            pts += [(LX + lw - 2, LY + 2.5), (LX + 2, LY + 2.5)]
            d.polygon([(x * S, y * S) for x, y in pts], fill=(250, 252, 255), outline=(160, 190, 220), width=S // 2)
        return apres
    frames = [image(apres=dessin(f)) for f in range(F)]
    sauver("flocons", frames, [100] * F, 48)

# ---------------------------------------------------------------- cigogne
def cigogne():
    BLANC, GRIS, NOIR, BEC = (250, 250, 250), (120, 120, 120), (30, 30, 30), (220, 70, 40)
    LINGE = (245, 170, 190)
    def oiseau(d, x, y, aile, rot):
        poly, ell, ligne = outil(d, x, y, 1, rot, e=1.0)
        ligne((-8, 1), (-19, 3), BEC, 0.9)                         # pattes tendues derrière
        ligne((-8, 1.5), (-19, 4.5), BEC, 0.9)
        if aile > 0:
            poly([(-3, -2), (6, -2), (2, -15), (-6, -14)], BLANC, GRIS)
            poly([(2, -15), (-6, -14), (-9, -19), (-1, -20)], NOIR)
        poly([(-11, -1), (-8, 1), (-11, 2)], NOIR)                 # queue
        ell(-1, 0, 10, 3.6, BLANC, GRIS)                           # corps
        poly([(7, -1.5), (14, -2.5), (14, -0.6), (8, 1.5)], BLANC, GRIS)  # cou
        ell(15.5, -2, 2.4, 2, BLANC, GRIS)                         # tête
        ell(16, -2.5, 0.5, 0.5, NOIR)
        poly([(17.4, -2.8), (25, -1.4), (17.4, -0.8)], BEC)        # bec
        if aile <= 0:
            poly([(-3, 1), (6, 1), (4, 8), (-5, 7.5)], BLANC, GRIS)
            poly([(4, 8), (-5, 7.5), (-8, 10), (0, 10.5)], NOIR)
        # balluchon pendu au bec
        ligne((23, -1.6), (23, 4), GRIS, 0.5)
        poly([(20, 4), (26, 4), (27.5, 10), (23, 12), (18.5, 10)], LINGE, (200, 110, 140))
        poly([(21.5, 3), (23, 5), (24.5, 3)], LINGE, (200, 110, 140))
    frames, durees = [image()], [2600]
    N = 34
    for i in range(N + 1):
        t = i / N
        x = -40 + t * (W + 80)
        y = 12 + 2 * math.sin(t * 2 * math.pi)
        aile = 1 if (i // 2) % 2 == 0 else -1
        frames.append(image(apres=lambda d, im, x=x, y=y, aile=aile: oiseau(d, x, y, aile, 0.04)))
        durees.append(60)
    frames.append(image()); durees.append(400)
    sauver("cigogne", frames, durees, cles=[LINGE, (200, 110, 140), BEC, NOIR, GRIS])

# ---------------------------------------------------------------- feu d'artifice
def feu():
    bouquets = [  # (x, y, couleur, départ en images, rayon)
        (28, 38, BLEU, 0, 24), (182, 34, ROUGE, 7, 24), (105, 12, OR, 14, 20),
        (30, 96, OR, 20, 20), (180, 92, BLEU, 25, 21)]
    MONTE, ECLAT = 6, 14
    def dessin(f):
        def apres(d, im):
            for (bx, by, c, t0, R) in bouquets:
                k = f - t0
                if 0 <= k < MONTE:                                  # fusée qui monte
                    y = H - (H - by) * (k + 1) / MONTE
                    d.ellipse(((bx - 1.2) * S, (y - 1.2) * S, (bx + 1.2) * S, (y + 1.2) * S), fill=melange(c, .9))
                    d.line((bx * S, y * S, bx * S, (y + 7) * S), fill=melange(c, .35), width=S)
                elif MONTE <= k < MONTE + ECLAT:                    # gerbe
                    u = (k - MONTE + 1) / ECLAT
                    r = R * (1 - (1 - u) ** 2)
                    a = 1 - u ** 2.2
                    for j in range(16):
                        t = j * 2 * math.pi / 16
                        x, y = bx + r * math.cos(t), by + r * math.sin(t) + 6 * u * u
                        x2, y2 = bx + r * .7 * math.cos(t), by + r * .7 * math.sin(t) + 6 * u * u
                        d.line((x2 * S, y2 * S, x * S, y * S), fill=melange(c, a * .75), width=int(1.4 * S))
                        rr = 1.8 * (1 - u * .4)
                        d.ellipse(((x - rr) * S, (y - rr) * S, (x + rr) * S, (y + rr) * S), fill=melange(c, a))
        return apres
    total = 25 + MONTE + ECLAT
    frames, durees = [image()], [2400]
    for f in range(total):
        frames.append(image(apres=dessin(f))); durees.append(65)
    frames.append(image()); durees.append(500)
    sauver("feu", frames, durees)

# ---------------------------------------------------------------- papillon
def papillon():
    AILE, AILE2, POINT, CORPS = (60, 140, 230), (25, 85, 175), (255, 255, 255), (35, 35, 35)
    def pap(d, x, y, ouv, rot=0.0, e=1.0):
        # vu de dessus, ouv = 1 ailes ouvertes, ~0.15 refermées
        for cote in (1, -1):
            poly, ell, ligne = outil(d, x, y, cote, rot, e=e * max(ouv, .12), ey=e)
            ell(5.5, -3.5, 6, 5, AILE, AILE2)
            ell(4, 4, 4.2, 3.6, AILE2, AILE2)
            ell(7, -4.5, 1.3, 1.3, POINT)
        poly, ell, ligne = outil(d, x, y, 1, rot, e=e)
        ell(0, 0.5, 1, 6, CORPS)
        ligne((0, -5), (-2.5, -9.5), CORPS, .4); ligne((0, -5), (2.5, -9.5), CORPS, .4)
    cx, cy = CROIX
    frames, durees = [image()], [2600]
    # arrivée en voletant depuis la gauche
    N = 22
    for i in range(N):
        t = i / N
        x = -12 + (cx + 12) * t
        y = 30 + (cy - 30) * t - 14 * math.sin(t * math.pi) + 4 * math.sin(t * 10 * math.pi)
        ouv = abs(math.cos(i * 1.3))
        frames.append(image(apres=lambda d, im, x=x, y=y, o=ouv: pap(d, x, y, o, 0.5, 1.4))); durees.append(55)
    # posé : ailes qui s'ouvrent et se ferment lentement
    for i in range(16):
        ouv = .55 + .45 * math.cos(i / 16 * 3 * 2 * math.pi)
        frames.append(image(apres=lambda d, im, o=ouv: pap(d, cx, cy, o, 0, 1.4))); durees.append(110)
    # départ vers le haut à droite
    for i in range(1, 19):
        t = i / 18
        x = cx + (W + 14 - cx) * t
        y = cy - (cy + 10) * t + 4 * math.sin(t * 10 * math.pi)
        frames.append(image(apres=lambda d, im, x=x, y=y, o=abs(math.cos(i * 1.3)): pap(d, x, y, o, 0.6, 1.4))); durees.append(55)
    frames.append(image()); durees.append(400)
    sauver("papillon", frames, durees, cles=[AILE, AILE2, CORPS])

# ---------------------------------------------------------------- reflet
def reflet():
    masque = logo.split()[3]
    def dessin(t):
        def apres(d, im):
            bande = Image.new("L", im.size, 0)
            db = ImageDraw.Draw(bande)
            x = (LX - 30 + (lw + 60) * t) * S
            for k, a in ((0, 70), (6, 150), (10, 70)):              # bande douce
                w = (16 - k) * S
                db.polygon([(x - w, LY * S), (x + w, LY * S), (x + w - 50 * S, (LY + lh) * S), (x - w - 50 * S, (LY + lh) * S)], fill=a)
            m = Image.new("L", im.size, 0); m.paste(masque, (LX * S, LY * S))
            m = ImageChops.multiply(m, bande)
            im.paste((255, 255, 255), (0, 0), m)
        return apres
    frames, durees = [image()], [2600]
    N = 20
    for i in range(N + 1):
        frames.append(image(apres=dessin(i / N))); durees.append(45)
    frames.append(image()); durees.append(400)
    sauver("reflet", frames, durees)

for q in QUOI: globals()[q]()
