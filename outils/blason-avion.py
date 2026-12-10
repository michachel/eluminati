"""Blason de Cépet survolé par un petit avion : GIF animé pour signature mail.
Usage : python3 avion.py logo.png sortie.gif [largeur_affichee]
Image produite en 2x (nette sur écrans haute densité), à afficher à la moitié."""
import math, sys
from PIL import Image, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]
W, H = 210, 150          # taille réelle (affichée 105 x 75)
S = 4                    # sur-échantillonnage pour lisser
BLEU = (14, 105, 189)
TRAIT = (150, 185, 225)
FOND = (255, 255, 255)

logo = Image.open(SRC).convert("RGBA")
lh = 128
lw = round(logo.width * lh / logo.height)
logo = logo.resize((lw * S, lh * S), Image.LANCZOS)
LX, LY = (W - lw) // 2, H - lh - 6

def chemin(t):
    """Arc au-dessus du blason, de gauche à droite (t de 0 à 1)."""
    x = -24 + t * (W + 48)
    u = (x - W / 2) / (W / 2 + 24)
    y = 11 + 58 * u * u
    return x, y

def avion(d, x, y, ang, k=S):
    """Petit avion de ligne vu de côté, nez vers la droite, tourné de ang."""
    pts_corps = [(-15, -1.5), (9, -2.5), (13, -1.2), (15, 0.3), (13, 2), (-12, 2.4), (-15, 1)]
    aile = [(-1, 0.5), (4, 0.5), (-5, 7.5), (-8, 7.5)]
    aile_h = [(-1, -1), (3, -1), (-4, -6), (-7, -6)]
    derive = [(-15, -1.5), (-10, -1.5), (-14, -8.5), (-16.5, -8.5)]
    ca, sa = math.cos(ang), math.sin(ang)
    def tr(p):
        px, py = p[0] * 1.15, p[1] * 1.15
        return ((x + px * ca - py * sa) * k, (y + px * sa + py * ca) * k)
    for forme in (aile_h, derive, pts_corps, aile):
        d.polygon([tr(p) for p in forme], fill=BLEU)
    # hublots
    for i in range(5):
        cx, cy = tr((-6 + i * 3.2, -0.4))
        r = 0.55 * k
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=FOND)

def image(t=None, trace_jusqua=None, opacite=1.0):
    im = Image.new("RGB", (W * S, H * S), FOND)
    d = ImageDraw.Draw(im)
    if trace_jusqua is not None and opacite > 0:
        n = int(trace_jusqua * 120)
        for i in range(0, n, 4):  # pointillés
            a, b = chemin(i / 120), chemin(min(i + 2, n) / 120)
            c = tuple(round(FOND[j] + (TRAIT[j] - FOND[j]) * opacite) for j in range(3))
            d.line((a[0] * S, a[1] * S + 2 * S, b[0] * S, b[1] * S + 2 * S), fill=c, width=int(1.6 * S))
    im.paste(logo, (LX * S, LY * S), logo)
    if t is not None:
        x, y = chemin(t)
        x2, y2 = chemin(min(t + 0.01, 1))
        x1, y1 = chemin(max(t - 0.01, 0))
        ang = math.atan2(y2 - y1, x2 - x1)
        avion(d, x, y, ang)
    return im.resize((W, H), Image.LANCZOS)

frames, durees = [], []
frames.append(image()); durees.append(2600)          # 1re image : blason seul (Outlook n'affiche qu'elle)
N = 34
for i in range(N + 1):
    t = i / N
    frames.append(image(t, trace_jusqua=t)); durees.append(50)
for k in range(1, 9):
    frames.append(image(None, trace_jusqua=1, opacite=1 - k / 8)); durees.append(70)
frames.append(image()); durees.append(400)            # finit sur le blason seul

pal = frames[1].quantize(colors=64, method=Image.Quantize.MEDIANCUT)
pv = pal.getpalette()                      # blanc presque pur -> blanc pur (pas de cadre gris)
for i in range(0, len(pv), 3):
    if min(pv[i:i + 3]) >= 244: pv[i:i + 3] = [255, 255, 255]
pal.putpalette(pv)
q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
q[0].save(OUT, save_all=True, append_images=q[1:], duration=durees, loop=2, optimize=True, disposal=1)
print(OUT, len(frames), "images")
