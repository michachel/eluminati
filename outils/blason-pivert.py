"""Blason de Cépet : un pivert arrive, se pose sur le bord, pique trois fois et repart.
Usage : python3 pivert.py logo.png sortie.gif
Image en 2x (210 x 150), à afficher en 105 x 75."""
import math, sys
from PIL import Image, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]
W, H, S = 210, 150, 4
FOND = (255, 255, 255)
VERT, VERT_F, VENTRE = (98, 145, 40), (62, 100, 28), (178, 196, 110)
ROUGE, NOIR, BEC, JAUNE, COPEAU = (205, 30, 30), (25, 25, 25), (80, 80, 80), (215, 200, 60), (150, 105, 60)

logo = Image.open(SRC).convert("RGBA")
lh = 128
lw = round(logo.width * lh / logo.height)
logo = logo.resize((lw * S, lh * S), Image.LANCZOS)
LX, LY = (W - lw) // 2, H - lh - 6
BORD = 149                      # bord droit du blason, entre y = 24 et 96
PX, PY = BORD + 12.8, 66        # position du pivert posé

def outil(d, x0, y0, flip=1, rot=0.0, e=1.0):
    ca, sa = math.cos(rot), math.sin(rot)
    def T(p):
        px, py = p[0] * flip * e, p[1] * e
        return ((x0 + px * ca - py * sa) * S, (y0 + px * sa + py * ca) * S)
    def poly(pts, c): d.polygon([T(p) for p in pts], fill=c)
    def ell(cx, cy, rx, ry, c, n=24):
        poly([(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)], c)
    return poly, ell

def pivert_pose(d, x, y, picore=0.0):
    """Accroché au tronc (ici le bord du blason), tête à gauche. picore de 0 à 1."""
    poly, ell = outil(d, x, y, e=1.45)
    poly([(1, 6), (5, 7), (1, 18), (-2, 17)], VERT_F)           # queue raide, appuyée
    ell(3, 0, 5, 9, VERT)                                       # corps
    ell(1.5, 2, 3, 6, VENTRE)                                   # ventre
    ell(5, -1, 3.2, 7, VERT_F)                                  # aile
    ell(4.5, 6.5, 2, 1.6, JAUNE)                                # croupion
    poly([(-0.5, 4.5), (-4.5, 5.5), (-4.5, 7.5), (-0.5, 7)], NOIR)          # pattes
    hx, hy = -2.6 * picore, 0.8 * picore                        # la tête avance pour piquer
    ell(1 + hx, -10 + hy, 4.4, 4.2, VERT)                       # tête
    ell(2 + hx, -13 + hy, 3.6, 2.1, ROUGE)                      # calotte rouge
    poly([(-2.5 + hx, -9 + hy), (1 + hx, -8 + hy), (-1 + hx, -6.8 + hy)], NOIR)  # moustache
    ell(-0.5 + hx, -11 + hy, 1.1, 1.1, FOND)                    # œil
    ell(-0.7 + hx, -11 + hy, 0.6, 0.6, NOIR)
    poly([(-3 + hx, -11 + hy), (-3 + hx, -9.2 + hy), (-7.6 + hx, -10.2 + hy)], BEC)  # bec

def pivert_vol(d, x, y, flip=1, aile=1, rot=0.0):
    """En vol, tête à gauche (flip=-1 : tête à droite). aile = 1 haut, -1 bas."""
    poly, ell = outil(d, x, y, flip, rot, e=1.3)
    if aile > 0: poly([(-1, -2), (6, -2), (9, -12), (1, -12)], VERT_F)
    poly([(8, -1.5), (16, 0.5), (8, 2.5)], VERT_F)
    ell(2, 0, 8.5, 4.3, VERT)
    ell(1, 1.6, 6, 2.4, VENTRE)
    ell(7, -0.5, 2, 1.8, JAUNE)
    ell(-7, -1.5, 3.9, 3.7, VERT)
    ell(-6.3, -4.2, 3.2, 1.7, ROUGE)
    ell(-8.2, -2.3, 0.9, 0.9, FOND); ell(-8.4, -2.3, 0.5, 0.5, NOIR)
    poly([(-10.3, -2.6), (-10.3, -0.9), (-15.5, -1.8)], BEC)
    if aile < 0: poly([(-1, 1), (6, 1), (8, 10), (0, 10)], VERT_F)

def image(dessin=None, copeaux=None):
    im = Image.new("RGB", (W * S, H * S), FOND)
    d = ImageDraw.Draw(im)
    im.paste(logo, (LX * S, LY * S), logo)
    if dessin: dessin(d)
    for (cx, cy, r) in (copeaux or []):
        d.ellipse(((cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S), fill=COPEAU)
    return im.resize((W, H), Image.LANCZOS)

frames, durees = [], []
def ajout(im, ms): frames.append(im); durees.append(ms)

ajout(image(), 2600)                       # 1re image : blason seul (Outlook n'affiche qu'elle)
# arrivée par la droite, vol ondulé comme un vrai pic
A, B, N = (W + 22, 18), (PX + 2, PY - 4), 14
for i in range(N):
    t = i / N
    x = A[0] + (B[0] - A[0]) * t
    y = A[1] + (B[1] - A[1]) * t - 6 * math.sin(t * math.pi * 2)
    ajout(image(lambda d, x=x, y=y, i=i: pivert_vol(d, x, y, aile=1 if i % 2 else -1, rot=-0.15)), 55)
ajout(image(lambda d: pivert_pose(d, PX, PY)), 420)
# trois coups de bec
for k in range(3):
    ajout(image(lambda d: pivert_pose(d, PX, PY, 1)), 70)
    ajout(image(lambda d: pivert_pose(d, PX, PY, 1), [(BORD + 4, PY - 19 - k, 1.1), (BORD + 6, PY - 13, 0.9)]), 60)
    ajout(image(lambda d: pivert_pose(d, PX, PY), [(BORD + 7, PY - 9 + 2 * k, 1.0)]), 130)
ajout(image(lambda d: pivert_pose(d, PX, PY)), 500)
# départ vers le haut à droite
C, N = (W + 24, -14), 12
for i in range(1, N + 1):
    t = i / N
    x = PX + (C[0] - PX) * t
    y = PY + (C[1] - PY) * t - 5 * math.sin(t * math.pi * 2)
    ajout(image(lambda d, x=x, y=y, i=i: pivert_vol(d, x, y, flip=-1, aile=1 if i % 2 else -1, rot=-0.45)), 55)
ajout(image(), 400)                        # finit sur le blason seul

planche = Image.new("RGB", (W, H * len(frames)))
for i, f in enumerate(frames): planche.paste(f, (0, H * i))
pal = planche.quantize(colors=128, method=Image.Quantize.MEDIANCUT)
pv = pal.getpalette()                      # blanc presque pur -> blanc pur (pas de cadre gris)
for i in range(0, len(pv), 3):
    if min(pv[i:i + 3]) >= 244: pv[i:i + 3] = [255, 255, 255]
pal.putpalette(pv)
q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
q[0].save(OUT, save_all=True, append_images=q[1:], duration=durees, loop=2, optimize=True, disposal=1)
print(OUT, len(frames), "images")
