"""Blasons animés de Cépet pour la signature mail : flocons, cigogne, feu, papillon, reflet.
Usage : python3 blasons.py logo.png dossier_sortie [nom ...]
Images en 2x (210 x 150), à afficher en 105 x 75. 1re image = blason propre (Outlook classique
n'affiche que la première image), trois passages puis arrêt."""
import math, random, sys, os
from PIL import Image, ImageDraw, ImageChops

SRC, DOSSIER = sys.argv[1], sys.argv[2]
QUOI = sys.argv[3:] or ["flocons", "cigogne", "feu", "papillon", "reflet", "noel", "ete", "automne", "cargo", "rugby"]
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
    pv = pal.getpalette()                      # blanc presque pur -> blanc pur (pas de cadre gris)
    for i in range(0, len(pv), 3):
        if min(pv[i:i + 3]) >= 244: pv[i:i + 3] = [255, 255, 255]
    pal.putpalette(pv)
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

# ---------------------------------------------------------------- contour du blason (pour la guirlande)
def contour(ecart=4.0, pas=10.0):
    m = logo0.split()[3].resize((lw, lh))
    g, d_ = [], []
    for y in range(4, lh - 1):
        xs = [x for x in range(lw) if m.getpixel((x, y)) > 128]
        if xs: g.append((LX + xs[0] - ecart, LY + y)); d_.append((LX + xs[-1] + ecart, LY + y))
    bas = (LX + lw / 2, LY + lh + ecart)
    pts = [(g[0][0], LY - ecart + 2)] + g + [bas] + d_[::-1] + [(d_[0][0], LY - ecart + 2)]
    pts.append(pts[0])
    out, reste = [pts[0]], 0.0                      # rééchantillonnage régulier
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        L = math.hypot(x2 - x1, y2 - y1); t = pas - reste
        while t <= L:
            out.append((x1 + (x2 - x1) * t / L, y1 + (y2 - y1) * t / L)); t += pas
        reste = L - (t - pas)
    return pts, out

# ---------------------------------------------------------------- Noël
def noel():
    FIL = (30, 90, 40)
    COUL = [(230, 30, 30), (250, 190, 0), (40, 160, 60), (30, 110, 230)]
    fil, ampoules = contour()
    def bonhomme(d):
        poly, ell, ligne = outil(d, 182, 0)
        NEIGE, BORD = (255, 255, 255), (165, 190, 215)
        d.ellipse((150 * S, 138 * S, 214 * S, 152 * S), fill=(235, 243, 252))        # tapis de neige
        ell(0, 130, 13, 12, NEIGE, BORD); ell(0, 110, 9.5, 9, NEIGE, BORD); ell(0, 94, 7, 7, NEIGE, BORD)
        poly([(-8, 100.5), (8, 100.5), (8, 103.5), (-8, 103.5)], (200, 30, 30))      # écharpe
        poly([(4, 102), (8, 102), (9, 111), (5, 111)], (200, 30, 30))
        poly([(-8, 88.5), (8, 88.5), (8, 90.5), (-8, 90.5)], (25, 25, 25))           # chapeau
        poly([(-5, 80), (5, 80), (5, 89), (-5, 89)], (25, 25, 25))
        poly([(-5, 86), (5, 86), (5, 87.5), (-5, 87.5)], (200, 30, 30))
        for ex in (-2.6, 2.6): ell(ex, 92.5, 0.9, 0.9, (25, 25, 25))
        poly([(-0.3, 94.2), (0.6, 95.6), (-6.5, 96)], (240, 120, 20))               # carotte
        for by in (107, 112, 124, 131): ell(0, by, 1, 1, (25, 25, 25))
        ligne((-9, 108), (-19, 101), (110, 75, 40), .8); ligne((-16, 103), (-19, 106), (110, 75, 40), .6)
        ligne((9, 108), (19, 100), (110, 75, 40), .8); ligne((16, 102), (20, 104), (110, 75, 40), .6)
    def dessin(f):
        def apres(d, im):
            bonhomme(d)
            d.line([(x * S, y * S) for x, y in fil], fill=FIL, width=int(1.1 * S), joint="curve")
            for i, (x, y) in enumerate(ampoules):
                c = COUL[i % 4]
                allume = f == 0 or ((i + f) % 3 != 0 if f % 8 < 4 else (i % 2 == f % 2))
                if allume:
                    d.ellipse(((x - 5) * S, (y - 5) * S, (x + 5) * S, (y + 5) * S), fill=melange(c, .25))
                    d.ellipse(((x - 2.8) * S, (y - 2.8) * S, (x + 2.8) * S, (y + 2.8) * S), fill=c)
                    d.ellipse(((x - 1.8) * S, (y - 1.9) * S, (x - .4) * S, (y - .6) * S), fill=melange(c, .35))
                else:
                    d.ellipse(((x - 2.4) * S, (y - 2.4) * S, (x + 2.4) * S, (y + 2.4) * S), fill=tuple(v // 2 + 40 for v in c))
        return apres
    F = 16
    frames = [image(apres=dessin(f)) for f in range(F)]
    sauver("noel", frames, [1200] + [260] * (F - 1), 128, cles=COUL + [FIL, (200, 30, 30), (240, 120, 20), (165, 190, 215)])

# ---------------------------------------------------------------- été
def ete():
    SABLE, SABLE_F = (232, 205, 140), (200, 165, 95)
    CRABE, CRABE_F = (230, 85, 45), (180, 55, 30)
    SEAU, SEAU_F = (40, 130, 225), (25, 85, 170)
    SOL = 140
    def decor(d):
        d.ellipse((-10 * S, 136 * S, 66 * S, 156 * S), fill=SABLE)
        d.ellipse((146 * S, 137 * S, 222 * S, 156 * S), fill=SABLE)
        poly, ell, ligne = outil(d, 0, 0)
        # château de sable à gauche
        poly([(6, SOL), (48, SOL), (48, 118), (6, 118)], SABLE, SABLE_F)
        for x0 in (6, 37):                                     # tours
            poly([(x0, 118), (x0 + 11, 118), (x0 + 11, 100), (x0, 100)], SABLE, SABLE_F)
            for k in range(3): poly([(x0 + k * 4, 100), (x0 + k * 4 + 3, 100), (x0 + k * 4 + 3, 96.5), (x0 + k * 4, 96.5)], SABLE, SABLE_F)
        poly([(17, 118), (37, 118), (37, 108), (17, 108)], SABLE, SABLE_F)
        for k in range(5): poly([(17 + k * 4, 108), (17 + k * 4 + 2.6, 108), (17 + k * 4 + 2.6, 104.5), (17 + k * 4, 104.5)], SABLE, SABLE_F)
        poly([(23.5, SOL), (30.5, SOL), (30.5, 128), (27, 124.5), (23.5, 128)], SABLE_F)   # porte
        ligne((11.5, 96.5), (11.5, 84), (90, 70, 50), .6)                                   # drapeau
        poly([(11.5, 84), (20, 86.5), (11.5, 89)], (220, 40, 40))
        for (x, y) in ((14, 124), (42, 125), (26, 112)): ell(x, y, 1, 1, SABLE_F)
    def seau(d, x, y):
        poly, ell, ligne = outil(d, x, y)
        poly([(-8, -13), (8, -13), (6, 0), (-6, 0)], SEAU, SEAU_F)
        poly([(-8.5, -14.5), (8.5, -14.5), (8.5, -12.5), (-8.5, -12.5)], SEAU_F)
        d.arc(((x - 7) * S, (y - 22) * S, (x + 7) * S, (y - 8) * S), 180, 360, fill=(90, 90, 90), width=int(.7 * S))
    def crabe(d, x, y, k, pinces_haut):
        poly, ell, ligne = outil(d, x, y)
        for c in (-1, 1):                                       # pattes qui trottinent
            for j in range(3):
                a = 0.5 * math.sin(k * 1.6 + j * 2 + (c > 0) * 1)
                bx, by = c * (5 + j * 2.4), -1.5
                ligne((bx, by), (bx + c * 4.5, by + 2.5 + a), CRABE_F, .8)
                ligne((bx + c * 4.5, by + 2.5 + a), (bx + c * 6, by + 6.5 + a * .5), CRABE_F, .7)
        for c in (-1, 1):                                       # bras et pinces
            if pinces_haut:
                ligne((c * 6, -5), (c * 9, -13), CRABE_F, 1.1)
                ell(c * 9, -16, 3.2, 4, CRABE, CRABE_F)
                poly([(c * 8, -19.5), (c * 10.5, -21), (c * 9.5, -17)], FOND)
            else:
                ligne((c * 6, -4), (c * 12, -7), CRABE_F, 1.1)
                ell(c * 13.5, -9.5, 3.4, 3, CRABE, CRABE_F)
                poly([(c * 14, -12.6), (c * 17.5, -12.2), (c * 15, -10)], FOND)
        ell(0, -4, 9, 5.5, CRABE, CRABE_F)
        for c in (-1, 1):
            ligne((c * 2.5, -8.5), (c * 3.5, -12), CRABE_F, .7)
            ell(c * 3.5, -12.8, 1.4, 1.4, FOND, CRABE_F); ell(c * 3.7, -12.8, .6, .6, (20, 20, 20))
        ell(0, -2.5, 3, 1, CRABE_F)
    SX = 182
    frames, durees = [], []
    def ajout(fn, ms): frames.append(image(apres=fn)); durees.append(ms)
    ajout(lambda d, im: (decor(d), seau(d, SX, SOL + 1)), 2400)
    for i in range(14):                                          # arrive par la droite
        x = W + 20 - (W + 20 - SX) * (i + 1) / 14
        ajout(lambda d, im, x=x, i=i: (decor(d), seau(d, SX, SOL + 1), crabe(d, x, SOL + 4, i, False)), 70)
    ajout(lambda d, im: (decor(d), seau(d, SX, SOL + 1), crabe(d, SX, SOL + 4, 0, True)), 300)
    for h in (4, 9, 14, 16):                                     # soulève le seau
        ajout(lambda d, im, h=h: (decor(d), crabe(d, SX, SOL + 4, 0, True), seau(d, SX, SOL + 1 - h)), 90)
    ajout(lambda d, im: (decor(d), crabe(d, SX, SOL + 4, 0, True), seau(d, SX, SOL - 15)), 400)
    for i in range(14):                                          # et s'en va avec
        x = SX + (W + 30 - SX) * (i + 1) / 14
        ajout(lambda d, im, x=x, i=i: (decor(d), crabe(d, x, SOL + 4, i, True), seau(d, x, SOL - 15 + (i % 2))), 70)
    ajout(lambda d, im: decor(d), 900)
    ajout(lambda d, im: (decor(d), seau(d, SX, SOL + 1)), 200)   # le seau revient pour la boucle
    sauver("ete", frames, durees, 128, cles=[SABLE, SABLE_F, CRABE, CRABE_F, SEAU, SEAU_F, (220, 40, 40)])

# ---------------------------------------------------------------- automne
def automne():
    random.seed(4)
    COUL = [(214, 92, 20), (190, 40, 25), (230, 160, 20), (140, 85, 35), (200, 120, 30)]
    def feuille(d, x, y, r, rot, tourne, c):
        ca, sa = math.cos(rot), math.sin(rot)
        pts = []
        for i in range(24):
            t = i / 24 * 2 * math.pi
            px = math.cos(t) * r
            py = math.sin(t) * r * .55 * (1 - .35 * math.cos(t)) * tourne
            pts.append(((x + px * ca - py * sa) * S, (y + px * sa + py * ca) * S))
        d.polygon(pts, fill=c)
        vx, vy = r * 1.25 * ca, r * 1.25 * sa
        d.line(((x - vx) * S, (y - vy) * S, (x + vx * .8) * S, (y + vy * .8) * S), fill=tuple(int(v * .6) for v in c), width=int(.6 * S))
    tas = [(random.uniform(4, 52) if i % 2 else random.uniform(156, 206), random.uniform(138, 146), random.uniform(5, 7), random.uniform(0, 3), random.choice(COUL)) for i in range(14)]
    def sol(d):
        for (x, y, r, a, c) in tas: feuille(d, x, y, r, a, 1, c)
    N = 10
    chute = []
    for i in range(N):
        x0 = random.uniform(5, 205); x1 = random.choice([random.uniform(6, 50), random.uniform(158, 204)])
        chute.append((x0, x1, random.uniform(5.5, 8), random.uniform(0, 6), random.choice(COUL), random.uniform(0, .35)))
    F = 44
    def dessin(f):
        def apres(d, im):
            sol(d)
            for (x0, x1, r, ph, c, dep) in chute:
                t = (f / F - dep) / .6
                if t < 0: continue
                if t <= 1:
                    y = -8 + (144 - -8) * t
                    x = x0 + (x1 - x0) * t + 9 * math.sin(t * 7 + ph)
                    feuille(d, x, y, r, ph + t * 5, math.cos(t * 9 + ph), c)
                else:
                    feuille(d, x1, 144, r, ph + 5, 1, c)
        return apres
    frames = [image(apres=dessin(0))] + [image(apres=dessin(f)) for f in range(1, F)]
    sauver("automne", frames, [2200] + [80] * (F - 1), 128, cles=COUL)

# ---------------------------------------------------------------- avion cargo à 4 hélices (type A400M, sans marque)
def cargo():
    GRIS, GRIS_F, VITRE, HEL = (128, 138, 146), (84, 94, 102), (40, 50, 62), (175, 182, 188)
    TOILE = [(198, 13, 13), (240, 190, 0)]
    def avion(d, x, y, f):
        poly, ell, ligne = outil(d, x, y, e=1.05)
        poly([(-27, -6), (-20, -6), (-25, -18), (-29, -18)], GRIS)                 # dérive
        poly([(-33, -18.5), (-21, -18.5), (-21, -16.8), (-33, -16.8)], GRIS_F)     # empennage en T
        poly([(-27, -6), (18, -6), (23, -4.3), (25.5, -1.5), (24.5, 1.8), (20, 4), (-8, 4), (-17, 1), (-27, -3.5)], GRIS)
        ell(2, 4.2, 7, 1.7, GRIS_F)                                               # carénage du train
        poly([(19.5, -4.3), (23, -3.2), (23.5, -1.8), (19.5, -2)], VITRE)          # cockpit
        poly([(-7, -7.5), (11, -7.5), (10, -5.6), (-8, -5.6)], GRIS_F)            # aile haute
        for nx in (-1, 6.5):                                                       # moteurs et hélices
            ell(nx, -4.6, 4.6, 1.6, GRIS_F)
            if f % 2: ell(nx + 5, -4.6, 0.9, 6.5, HEL)
            else: ligne((nx + 5, -10), (nx + 5, 0.8), HEL, .7)
        for k in range(6): ell(-14 + k * 5, -2.6, .7, .7, VITRE)                   # hublots
    def para(d, x, y, ouv):
        poly, ell, ligne = outil(d, x, y)
        if ouv > 0:
            n = 6
            for j in range(n):
                a0, a1 = math.pi + j * math.pi / n, math.pi + (j + 1) * math.pi / n
                pts = [(0, 0)] + [(9 * ouv * math.cos(a0 + (a1 - a0) * u / 4), -14 + 6 * math.sin(a0 + (a1 - a0) * u / 4)) for u in range(5)]
                poly(pts[1:] + [(9 * ouv * math.cos(a1) * .9, -14), (9 * ouv * math.cos(a0) * .9, -14)], TOILE[j % 2])
            for c in (-1, 0, 1): ligne((c * 8.5 * ouv, -14), (0, -1), (110, 110, 110), .35)
        poly([(-3, -1), (3, -1), (3, 4), (-3, 4)], (150, 105, 55), (100, 70, 35))  # caisse
    frames, durees = [image()], [2600]
    N, LACHER = 36, 25
    px0, py = -40, 13
    for i in range(N + 14):
        def a(d, im, i=i):
            if i <= N:
                t = i / N
                avion(d, px0 + t * (W + 80), py + 1.5 * math.sin(t * 6), i)
            if i >= LACHER:
                k = i - LACHER
                x0 = px0 + LACHER / N * (W + 80) - 26
                x = x0 + min(k, 22) * 0.9
                y = min(py + 4 + k * 4.6, 140) if k < 3 else min(py + 4 + 3 * 4.6 + (k - 3) * 3.2, 136)
                para(d, x, y, min(1, k / 3) if y < 136 else max(0, 1 - (k - 30) / 4))
        frames.append(image(apres=a)); durees.append(60)
    frames.append(image(apres=lambda d, im: para(d, px0 + LACHER / N * (W + 80) - 26 + 19.8, 136, 0))); durees.append(700)
    frames.append(image()); durees.append(300)
    sauver("cargo", frames, durees, 128, cles=[GRIS, GRIS_F, VITRE, HEL] + TOILE)

# ---------------------------------------------------------------- rugby : drop entre les poteaux
def rugby():
    POTEAU, POT_F, BALLON, LACET = (250, 250, 250), (130, 140, 155), (160, 85, 40), (255, 255, 255)
    HERBE = (120, 180, 80)
    def decor(d):
        d.ellipse((150 * S, 139 * S, 218 * S, 156 * S), fill=HERBE)
        d.ellipse((-12 * S, 139 * S, 48 * S, 156 * S), fill=HERBE)
        poly, ell, ligne = outil(d, 0, 0)
        for x in (167, 201):
            poly([(x - 1.6, 22), (x + 1.6, 22), (x + 1.6, 144), (x - 1.6, 144)], POTEAU, POT_F)
            poly([(x - 4, 126), (x + 4, 126), (x + 4, 144), (x - 4, 144)], BLEU)       # protections bleu Cépet
        poly([(167, 104), (201, 104), (201, 107), (167, 107)], POTEAU, POT_F)
    def ballon(d, x, y, rot):
        poly, ell, ligne = outil(d, x, y, rot=rot)
        ell(0, 0, 7, 4.2, BALLON, (110, 55, 25))
        ligne((-5, 0), (5, 0), (110, 55, 25), .4)
        for k in range(4): ligne((-2.5 + k * 1.7, -1.3), (-2.5 + k * 1.7, 1.3), LACET, .45)
    def traj(t):
        x = 20 + t * (218 - 20)
        return x, 6 + 0.01288 * (x - 122) ** 2 * (134 / (0.01288 * 102 ** 2))
    frames, durees = [image(avant=None, apres=lambda d, im: (decor(d), ballon(d, 20, 136, 0)))], [2600]
    N = 30
    for i in range(1, N + 1):
        t = i / N
        x, y = traj(t)
        frames.append(image(apres=lambda d, im, x=x, y=y, i=i: (decor(d), ballon(d, x, y, i * .55)))); durees.append(55)
    # petites étoiles : la transformation est réussie
    for k in range(6):
        def et(d, im, k=k):
            decor(d)
            for (ex, ey) in ((184, 70), (174, 84), (194, 84), (184, 94)):
                r = 1.5 + 2.2 * math.sin((k + 1) / 7 * math.pi)
                c = melange(OR, 1 - k / 7)
                d.line(((ex - r) * S, ey * S, (ex + r) * S, ey * S), fill=c, width=int(.8 * S))
                d.line((ex * S, (ey - r) * S, ex * S, (ey + r) * S), fill=c, width=int(.8 * S))
        frames.append(image(apres=et)); durees.append(90)
    frames.append(image(apres=lambda d, im: (decor(d), ballon(d, 20, 136, 0)))); durees.append(400)
    sauver("rugby", frames, durees, 128, cles=[POT_F, BALLON, HERBE, (110, 55, 25)])

for q in QUOI: globals()[q]()
