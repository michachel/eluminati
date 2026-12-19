"""Blasons animés de Cépet pour la signature mail : flocons, cigogne, feu, papillon, reflet.
Usage : python3 blasons.py logo.png dossier_sortie [nom ...]
Images en 2x (210 x 150), à afficher en 105 x 75. 1re image = blason propre (Outlook classique
n'affiche que la première image), trois passages puis arrêt."""
import math, random, sys, os
from PIL import Image, ImageDraw, ImageChops, ImageFont

SRC, DOSSIER = sys.argv[1], sys.argv[2]
QUOI = sys.argv[3:] or ["flocons", "cigogne", "feu", "papillon", "reflet", "noel", "ete", "automne", "cargo", "rugby", "jackpot", "tirelire", "piece", "coffre"]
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
    """19/12/2026 (Micha) : plus de guirlande autour du blason ; on garde le bonhomme de neige
    et le père Noël passe dans le ciel avec son traîneau et deux rennes, au-dessus du blason."""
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
    ROUGE_N, BLANC_N, PEAU, BRUN, OR_N = (205, 25, 30), (255, 255, 255), (240, 195, 160), (135, 85, 45), (225, 180, 20)
    def renne(d, x, y, rot, e, f, nez):
        poly, ell, ligne = outil(d, x, y, rot=rot, e=e)
        g = 1 if f % 2 else -1                                                        # pattes au galop
        ligne((-5, 2), (-8 - 2 * g, 7), BRUN, .9); ligne((-3, 2), (-5 + 2 * g, 7), BRUN, .9)
        ligne((4, 2), (7 + 2 * g, 6.5), BRUN, .9); ligne((5.5, 1.5), (9 - 2 * g, 6), BRUN, .9)
        ell(0, 0, 8, 3.8, BRUN)
        poly([(5, -1), (9, -7), (11.5, -6), (8, 1)], BRUN)                            # cou
        ell(11.5, -7.5, 3.4, 2.4, BRUN)
        ell(14.6, -7, 1.3 if nez else 1, 1.3 if nez else 1, (235, 20, 20) if nez else (60, 35, 20))
        ligne((10.5, -9.5), (9, -14), (110, 70, 35), .7); ligne((9.6, -12), (7.5, -13), (110, 70, 35), .6)
        ligne((12, -9.5), (12.5, -14), (110, 70, 35), .7); ligne((12.3, -12), (14.3, -13.2), (110, 70, 35), .6)
        ligne((-8, -1), (-10.5, -2.5), BRUN, .8)                                       # queue
    def traineau(d, x, y, rot, e):
        poly, ell, ligne = outil(d, x, y, rot=rot, e=e)
        ell(-6, -7, 6, 6, (40, 120, 60))                                              # hotte de cadeaux
        poly([(-8, -12), (-4, -12), (-6, -15)], OR_N)
        ell(2, -7, 4.6, 5, ROUGE_N)                                                   # père Noël
        ell(2, -2.5, 4.8, 1.2, BLANC_N)
        ell(4, -13, 2.7, 2.7, PEAU)
        poly([(1.3, -12.5), (6.8, -12.5), (5.5, -8.5), (3, -8)], BLANC_N)             # barbe
        poly([(1.2, -14.5), (6.8, -14.5), (2, -19.5)], ROUGE_N)                       # bonnet
        poly([(1, -15.2), (7, -15.2), (7, -14), (1, -14)], BLANC_N)
        ell(1.6, -19.8, 1.1, 1.1, BLANC_N)
        poly([(-11, -6), (10, -6), (13, -10), (15, -9), (12, -1), (-9, -1), (-12, -4)], ROUGE_N)   # caisse
        ligne((-10, -3.5), (11, -3.5), OR_N, .7)
        ligne((-11, 2.5), (13, 2.5), OR_N, 1.1); ligne((13, 2.5), (16, 0), OR_N, 1.1)  # patin
        ligne((-6, -1), (-6, 2.5), OR_N, .8); ligne((7, -1), (7, 2.5), OR_N, .8)
    F, Z = 40, 1.35
    def pos(t):                                                                       # t de 0 à 1 : traversée gauche -> droite
        x = -80 + 360 * t
        y = 72 - 34 * math.sin(math.pi * min(1, max(0, t)))
        dy = -34 * math.pi * math.cos(math.pi * t) / 360
        return x, y, math.atan(dy)
    def dessin(f):
        def apres(d, im):
            bonhomme(d)
            if f == 0: return                                                         # 1re image : blason + bonhomme
            t = (f - 1) / (F - 2)
            for k in range(1, 9):                                                     # traînée d'étoiles dorées
                xs, ys, _ = pos(t - k * .022)
                r = (2.2 - k * .2) * Z
                if r > .3:
                    a = 1 - k / 10
                    c = melange(OR_N, a)
                    d.ellipse(((xs - 13 * Z - r) * S, (ys + 2 * Z - r) * S, (xs - 13 * Z + r) * S, (ys + 2 * Z + r) * S), fill=c)
            x, y, rot = pos(t)
            ca, sa = math.cos(rot), math.sin(rot)
            P = lambda u, v: (x + Z * (u * ca - v * sa), y + Z * (u * sa + v * ca))
            for (u, v) in ((15, -6), (33, -7)):                                       # rênes
                x1, y1 = P(13, -9); x2, y2 = P(u + 10, v - 1)
                d.line((x1 * S, y1 * S, x2 * S, y2 * S), fill=(110, 70, 35), width=int(.6 * S))
            n = int((t - .12) / .14) + 1                                              # « Ho ho ho ! » s'écrit mot à mot, très léger
            if 0 < n and t < .9:
                mots = ["Ho", "ho", "ho !"][:min(3, n)]
                fh = ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), "BarlowCondensed-Bold.ttf"), int(13 * S))
                tx, ty = P(-16, -17)
                a = .55 if t < .82 else .55 * (.9 - t) / .08
                d.text((tx * S, ty * S), " ".join(mots), font=fh, fill=melange(ROUGE_N, a), anchor="ls")
            traineau(d, x, y, rot, Z)
            rx, ry = P(26, -4); renne(d, rx, ry, rot, .95 * Z, f, False)
            rx, ry = P(44, -6); renne(d, rx, ry, rot, .95 * Z, f + 1, True)
        return apres
    frames = [image(apres=dessin(f)) for f in range(F)]
    sauver("noel", frames, [1200] + [70] * (F - 1), 128, cles=[ROUGE_N, BRUN, OR_N, PEAU, (40, 120, 60), (235, 20, 20), (165, 190, 215), (240, 120, 20)])
    vign = frames[F // 2].resize((168, 120), Image.LANCZOS)
    vign.save(os.path.join(DOSSIER, "mini-noel.png"))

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

# ---------------------------------------------------------------- A400M : roule de droite à gauche puis décolle
POLICE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "BarlowCondensed-Bold.ttf")
def cargo():
    from PIL import ImageFont
    GRIS, GRIS_F, GRIS_C, VITRE = (126, 136, 144), (86, 96, 104), (196, 202, 207), (35, 45, 58)
    PNEU, BLEU_FR, ROUGE_FR, TEXTE = (30, 30, 30), (0, 35, 149), (237, 41, 57), (20, 50, 110)
    E = 1.4
    LW, LH = 110, 70                       # calque de l'avion, origine = roues du train principal
    OX, OY = 60, 52
    police = ImageFont.truetype(POLICE, int(8.5 * E * S))
    def calque(f, train):
        lay = Image.new("RGBA", (LW * S, LH * S), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        poly, ell, ligne = outil(d, OX, OY - 10.9 * E, -1, 0, e=E)   # nez vers la gauche
        poly([(-31, -7), (-22, -7), (-27.5, -26), (-32.5, -26)], GRIS)
        poly([(-30.6, -21), (-29.4, -21), (-31, -15), (-32.2, -15)], BLEU_FR)
        poly([(-29.4, -21), (-28.2, -21), (-29.8, -15), (-31, -15)], (255, 255, 255))
        poly([(-28.2, -21), (-27, -21), (-28.6, -15), (-29.8, -15)], ROUGE_FR)
        poly([(-38, -26.8), (-23, -26.8), (-23, -24.6), (-38, -24.6)], GRIS_F)
        if train:
            for wx in (-3, 2, 7): ell(wx, 8.6, 2.3, 2.3, PNEU)
            ligne((23, 4.5), (23, 8), GRIS_F, .8); ell(23, 8.8, 2, 2, PNEU)
        poly([(-31, -7), (20, -7), (26, -5.6), (29, -3.2), (30.6, 0), (29.6, 2.6), (26, 4.6), (20, 5.6),
              (-8, 5.6), (-18, 3), (-30, -3.4)], GRIS)
        ligne((-18, 3), (-29.5, -3.2), GRIS_F, .45)
        ell(2, 5.9, 9.5, 2.3, GRIS_F)
        poly([(22, -4.9), (27, -3.7), (28.2, -1.9), (22.6, -2.5)], VITRE)
        ligne((24.6, -4.4), (25, -2.3), GRIS, .35)
        ell(-24, 0, 1.9, 1.9, BLEU_FR); ell(-24, 0, 1.25, 1.25, (255, 255, 255)); ell(-24, 0, .65, .65, ROUGE_FR)
        poly([(-7, -9.2), (14, -9.2), (13, -6.6), (-8, -6.6)], GRIS_F)
        for nx in (1, 9):
            poly([(nx - 6, -6.4), (nx + 5, -6.4), (nx + 6.5, -5.2), (nx + 5, -3.4), (nx - 4, -3.8)], GRIS_F)
            ell(nx + 7, -5, 1.4, 9.5, GRIS_C)
            L1, L2 = (9, 4) if f % 2 else (5, 8.5)
            ligne((nx + 7, -5 - L1), (nx + 7, -5 + L2), GRIS_F, .45)
            ell(nx + 7.4, -5, 1.1, 1.1, GRIS_F)
        # nom peint sur le fuselage (nez à gauche : le texte se lit normalement)
        cx, cy = OX - 8 * E, OY - 10.9 * E - 0.6 * E
        d.text((cx * S, cy * S), "A400M", font=police, fill=TEXTE, anchor="mm")
        return lay
    def poser(im, x, y, pente, f, train):
        lay = calque(f, train).rotate(-math.degrees(pente), resample=Image.BICUBIC, center=(OX * S, OY * S))
        im.paste(lay, (round((x - OX) * S), round((y - OY) * S)), lay)
    SOL = 145
    frames, durees = [image()], [2600]
    X0, XR = W + 60, 178
    N = 20
    for i in range(1, N + 1):                                    # roulage qui accélère
        u = i / N
        x = X0 - (X0 - XR) * u * u
        frames.append(image(apres=lambda d, im, x=x, i=i: poser(im, x, SOL, 0, i, True))); durees.append(60)
    v = 2 * (X0 - XR) / N                                        # vitesse au moment de la rotation
    x = XR
    v = min(v, 7.0)
    for i in range(1, 6):                                        # rotation : le nez se lève, roues au sol
        x -= v
        frames.append(image(apres=lambda d, im, x=x, i=i, p=0.07 * i: poser(im, x, SOL, p, i, True))); durees.append(70)
    y = SOL
    for i in range(1, 31):                                       # montée régulière, train rentré
        a = min(0.42, 0.12 + 0.03 * i)                           # la trajectoire suit l'assiette
        x -= v * math.cos(a); y -= v * math.sin(a) * 1.15
        if x < -70 or y < -30: break
        frames.append(image(apres=lambda d, im, x=x, y=y, i=i: poser(im, x, y, 0.35 + 0.05 * min(1, i / 8), i, i < 5))); durees.append(60)
    frames.append(image()); durees.append(400)
    sauver("cargo", frames, durees, 128, cles=[GRIS, GRIS_F, GRIS_C, VITRE, PNEU, BLEU_FR, ROUGE_FR, TEXTE])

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
    ROUGE_T, NOIR_T, PEAU = (200, 16, 30), (20, 20, 20), (225, 180, 140)
    BX = 40
    def joueur(d, a, bras=0.0):
        """Buteur aux couleurs du Stade toulousain : maillot cerclé rouge et noir, short noir, chaussettes rouges et noires."""
        poly, ell, ligne = outil(d, 17, 144.5, e=1.55)
        def jambe(hx, pied, avant):
            genou = ((hx + pied[0]) / 2 + (1.2 if avant else -0.3), (-14 + pied[1]) / 2)
            ligne((hx, -14), genou, PEAU, 1.9); ligne(genou, pied, NOIR_T, 2.1)
            ligne(((genou[0] + pied[0] * 2) / 3, (genou[1] + pied[1] * 2) / 3), ((genou[0] * 2 + pied[0]) / 3, (genou[1] * 2 + pied[1]) / 3), ROUGE_T, 2.1)
            ell(pied[0] + 1, pied[1], 2.2, 1.1, NOIR_T)
        jambe(-1, (-1.5, -0.8), False)                                                  # jambe d'appui
        jambe(1, (14 * math.sin(a), -14 + 14 * math.cos(a)), True)                      # jambe de frappe
        poly([(-4.5, -19), (4.5, -19), (5, -13.5), (-5, -13.5)], NOIR_T)                # short noir
        ligne((-4, -29), (-8 - bras * 2, -21 - bras * 2), PEAU, 1.5)                    # bras
        ligne((4, -29), (8, -22 + bras * 3), PEAU, 1.5)
        for k in range(6):                                                              # maillot cerclé, larges bandes
            c = ROUGE_T if k % 2 == 0 else NOIR_T
            poly([(-4.8, -31 + k * 2), (4.8, -31 + k * 2), (4.8, -29 + k * 2), (-4.8, -29 + k * 2)], c)
        poly([(-4.8, -31), (-7.5, -29), (-7, -27), (-4.8, -28)], ROUGE_T)              # manches
        poly([(4.8, -31), (7.5, -29), (7, -27), (4.8, -28)], ROUGE_T)
        poly([(-1.8, -31.2), (1.8, -31.2), (0, -29.6)], NOIR_T)                         # col
        ell(.4, -34.5, 3, 3.2, PEAU)
        poly([(-2.6, -35.6), (3.2, -36.8), (3, -38), (-2.4, -37.6)], (60, 40, 25))
    def brennus(d, x, y, e):
        """Bouclier de Brennus stylisé : plaque d'argent ciselée sur un panneau de bois."""
        poly, ell, ligne = outil(d, x, y, e=e)
        poly([(-10, -12), (10, -12), (10, 12), (-10, 12)], (110, 62, 30), (70, 38, 18))
        poly([(-8, -10), (8, -10), (8, 7), (0, 10.5), (-8, 7)], (205, 208, 214), (130, 134, 142))
        ell(0, -1, 4.6, 4.6, (232, 234, 238), (130, 134, 142))
        ell(0, -1, 2.2, 2.2, (175, 178, 186))
        for k in range(8):
            t = k * math.pi / 4
            ligne((5.6 * math.cos(t), -1 + 5.6 * math.sin(t)), (7 * math.cos(t), -1 + 7 * math.sin(t)), (150, 154, 162), .35)
        poly([(-6, 5.5), (6, 5.5), (6, 6.6), (-6, 6.6)], (150, 154, 162))
    def traj(t):
        x = BX + t * (218 - BX)
        return x, 6 + (x - 122) ** 2 * (134 / (122 - BX) ** 2)
    frames, durees = [image(apres=lambda d, im: (decor(d), joueur(d, 0), ballon(d, BX, 140, -0.5)))], [2600]
    for a, b in ((-0.4, .5), (-0.9, 1), (-0.2, 1), (0.6, .5)):                        # élan et frappe
        frames.append(image(apres=lambda d, im, a=a, b=b: (decor(d), joueur(d, a, b), ballon(d, BX, 140, -0.5)))); durees.append(90)
    N = 30
    for i in range(1, N + 1):
        t = i / N
        x, y = traj(t)
        jb = max(0.0, 1.2 - i * 0.12)
        frames.append(image(apres=lambda d, im, x=x, y=y, i=i, jb=jb: (decor(d), joueur(d, jb), ballon(d, x, y, i * .55)))); durees.append(55)
    # transformation réussie : le Bouclier de Brennus apparaît entre les poteaux
    for k, e in enumerate((.3, .6, .9, 1.05, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)):
        def et(d, im, k=k, e=e):
            decor(d); joueur(d, 0, -1)
            brennus(d, 184, 66, e)
            if 2 <= k <= 9:
                for (ex, ey) in ((170, 50), (199, 52), (172, 84), (197, 82)):
                    r = 1.2 + 2 * math.sin((k - 1) / 9 * math.pi)
                    d.line(((ex - r) * S, ey * S, (ex + r) * S, ey * S), fill=OR, width=int(.8 * S))
                    d.line((ex * S, (ey - r) * S, ex * S, (ey + r) * S), fill=OR, width=int(.8 * S))
        frames.append(image(apres=et)); durees.append(110 if k < 4 else 160)
    frames.append(image(apres=lambda d, im: (decor(d), joueur(d, 0), ballon(d, BX, 140, -0.5)))); durees.append(400)
    sauver("rugby", frames, durees, 128, cles=[POT_F, BALLON, HERBE, (110, 55, 25), ROUGE_T, NOIR_T, PEAU, (110, 62, 30), (205, 208, 214), (232, 234, 238)])

# ---------------------------------------------------------------- argent : billets qui tombent
def _euro(d, x, y, taille, coul):
    from PIL import ImageFont
    f = ImageFont.truetype(POLICE, max(8, int(taille * S)))
    d.text((x * S, y * S), "€", font=f, fill=coul, anchor="mm")

def billets():
    random.seed(11)
    VERT, VERT_F, VERT_C = (150, 200, 135), (70, 130, 70), (205, 232, 195)
    BLEU_B, BLEU_BF = (150, 185, 225), (60, 100, 160)
    def billet(d, x, y, rot, flip, c, cf):
        lay = Image.new("RGBA", (30 * S, 20 * S), (0, 0, 0, 0))
        dl = ImageDraw.Draw(lay)
        dl.rounded_rectangle((3 * S, 4 * S, 27 * S, 16 * S), radius=S, fill=c, outline=cf, width=S // 2 + 1)
        dl.rectangle((5 * S, 6 * S, 25 * S, 14 * S), outline=melange(cf, .5), width=max(1, S // 3))
        dl.ellipse((11 * S, 6.5 * S, 19 * S, 13.5 * S), fill=melange(c, .55), outline=cf, width=max(1, S // 3))
        _euro(dl, 15, 10.2, 7, cf)
        lay = lay.resize((30 * S, max(2, int(20 * S * max(abs(flip), .12)))), Image.BICUBIC)
        lay = lay.rotate(math.degrees(rot), resample=Image.BICUBIC, expand=True)
        d._image.paste(lay, (round(x * S - lay.width / 2), round(y * S - lay.height / 2)), lay)
    N, F = 9, 26
    bl = []
    for i in range(N):
        c = (VERT, VERT_F) if i % 3 else (BLEU_B, BLEU_BF)
        bl.append((random.uniform(5, 205), random.uniform(0, H), random.uniform(0, 6.28), random.choice([1, 1, 2]), c))
    tas = [(random.uniform(8, 48) if i % 2 else random.uniform(162, 204), random.uniform(139, 145), random.uniform(-.4, .4),
            (VERT, VERT_F) if i % 3 else (BLEU_B, BLEU_BF)) for i in range(6)]
    def dessin(f):
        def apres(d, im):
            for (x, y, r, c) in tas: billet(d, x, y, r, .45, *c)
            for (x0, y0, ph, v, c) in bl:
                y = (y0 + f / F * (H + 20) * v) % (H + 20) - 10
                x = x0 + 6 * math.sin(f / F * 2 * math.pi * v + ph)
                billet(d, x, y, 0.5 * math.sin(f / F * 2 * math.pi * v + ph), math.cos(f / F * 4 * math.pi * v + ph), *c)
        return apres
    frames = [image(apres=dessin(f)) for f in range(F)]
    sauver("billets", frames, [100] * F, 64, cles=[VERT, VERT_F, VERT_C, BLEU_B, BLEU_BF])

# ---------------------------------------------------------------- argent : pièce porte-bonheur lancée dans le bocal
def tresor():
    OR1, OR2, OR3 = (245, 200, 40), (200, 150, 20), (255, 235, 150)
    VERRE, VERRE_F = (225, 240, 250), (140, 175, 205)
    JX, JY = 182, 144                       # bas du bocal
    random.seed(5)
    pieces = [(JX - 11 + (k % 5) * 5.5 + random.uniform(-1, 1), JY - 4 - (k // 5) * 3.6) for k in range(25)]
    def piece(d, x, y, r, tour=1.0, eclat=False):
        rx = r * max(abs(tour), .15)
        d.ellipse(((x - rx) * S, (y - r) * S, (x + rx) * S, (y + r) * S), fill=OR1, outline=OR2, width=max(1, S // 2))
        if abs(tour) > .5:
            d.ellipse(((x - rx * .7) * S, (y - r * .7) * S, (x + rx * .7) * S, (y + r * .7) * S), outline=OR2, width=max(1, S // 3))
            _euro(d, x, y + .3, r * 1.2, OR2)
        if eclat:
            d.ellipse(((x - rx * .55) * S, (y - r * .7) * S, (x - rx * .15) * S, (y - r * .3) * S), fill=OR3)
    def scintille(d, x, y, t):
        r = 4 * math.sin(t * math.pi)
        if r <= .3: return
        for (dx, dy) in ((1, 0), (0, 1)):
            d.polygon([((x - r * dx - .6 * dy) * S, (y - r * dy - .6 * dx) * S), ((x + .6 * dy) * S, (y + .6 * dx) * S),
                       ((x + r * dx - .6 * dy) * S, (y + r * dy - .6 * dx) * S), ((x - .6 * dy) * S, (y - .6 * dx) * S)], fill=OR3)
            d.line(((x - r * dx) * S, (y - r * dy) * S, (x + r * dx) * S, (y + r * dy) * S), fill=(255, 250, 220), width=max(1, S // 2))
    def bocal(d, n_pieces, reflet=0.0):
        poly, ell, ligne = outil(d, JX, JY)
        poly([(-16, -40), (16, -40), (16, 0), (-16, 0)], VERRE)
        for k, (x, y) in enumerate(pieces[:n_pieces]):
            d.ellipse(((x - 3.4) * S, (y - 1.9) * S, (x + 3.4) * S, (y + 1.9) * S), fill=OR1 if k % 3 else OR3, outline=OR2, width=max(1, S // 3))
        d.rounded_rectangle(((JX - 16) * S, (JY - 40) * S, (JX + 16) * S, JY * S), radius=4 * S, outline=VERRE_F, width=int(.8 * S))
        d.rounded_rectangle(((JX - 13) * S, (JY - 45) * S, (JX + 13) * S, (JY - 40) * S), radius=S, fill=VERRE, outline=VERRE_F, width=int(.7 * S))
        d.line(((JX - 11) * S, (JY - 35) * S, (JX - 11) * S, (JY - 8) * S), fill=(255, 255, 255), width=int(1.2 * S))
        if reflet: scintille(d, JX + 8, JY - 30, reflet)
    PX, PY = 26, 134                        # la pièce, posée à gauche
    frames, durees = [], []
    def ajout(fn, ms): frames.append(image(apres=fn)); durees.append(ms)
    ajout(lambda d, im: (bocal(d, 24), piece(d, PX, PY, 8, 1, True)), 1800)
    for k in range(6):                                           # la pièce brille
        ajout(lambda d, im, k=k: (bocal(d, 24), piece(d, PX, PY, 8, 1, True), scintille(d, PX + 5, PY - 6, (k + 1) / 7)), 90)
    N = 26
    for i in range(1, N + 1):                                    # lancée en tournant, par-dessus le blason
        t = i / N
        x = PX + (JX - PX) * t
        y = PY - 4 * 112 * t * (1 - t) + (JY - 46 - PY) * t * t
        ajout(lambda d, im, x=x, y=y, i=i: (bocal(d, 24), piece(d, x, y, 7, math.cos(i * .9), True)), 55)
    for k in range(7):                                           # elle tombe dans le bocal, qui scintille
        ajout(lambda d, im, k=k: (bocal(d, 25, (k + 1) / 8)), 80)
    ajout(lambda d, im: bocal(d, 25), 500)
    ajout(lambda d, im: (bocal(d, 24), piece(d, PX, PY, 8, 1, True)), 300)
    sauver("tresor", frames, durees, 128, cles=[OR1, OR2, OR3, VERRE, VERRE_F])

# ================================================================ argent, 2e série
OR1, OR2, OR3, OR4 = (245, 200, 40), (190, 140, 15), (255, 236, 150), (255, 250, 225)
def piece_or(d, x, y, r, tour=1.0, eclat=True, plat=1.0):
    """Pièce d'or ; tour = cos de la rotation (1 = de face), plat < 1 = vue couchée."""
    rx, ry = r * max(abs(tour), .14), r * plat
    d.ellipse(((x - rx) * S, (y - ry) * S, (x + rx) * S, (y + ry) * S), fill=OR1, outline=OR2, width=max(1, S // 2))
    if abs(tour) > .45 and plat > .7:
        d.ellipse(((x - rx * .72) * S, (y - ry * .72) * S, (x + rx * .72) * S, (y + ry * .72) * S), outline=OR2, width=max(1, S // 3))
        if r >= 4.5: _euro(d, x, y + .3, r * 1.15 * abs(tour) + r * .05, OR2)
    if eclat and abs(tour) > .3:
        d.ellipse(((x - rx * .55) * S, (y - ry * .65) * S, (x - rx * .2) * S, (y - ry * .3) * S), fill=OR3)

def scintille(d, x, y, t, taille=4.0):
    r = taille * math.sin(max(0, min(1, t)) * math.pi)
    if r <= .3: return
    w = r * .22
    d.polygon([((x - r) * S, y * S), ((x - w) * S, (y - w) * S), (x * S, (y - r) * S), ((x + w) * S, (y - w) * S),
               ((x + r) * S, y * S), ((x + w) * S, (y + w) * S), (x * S, (y + r) * S), ((x - w) * S, (y + w) * S)], fill=OR4, outline=OR3)

def jackpot():
    random.seed(21)
    def tas(cx):
        sl = []
        for row, n in enumerate((6, 5, 4, 3, 2, 1)):
            for j in range(n):
                sl.append((cx - (n - 1) / 2 * 8.4 + j * 8.4 + random.uniform(-.8, .8), 143 - row * 4))
        return sl
    G, D = tas(27), tas(183)
    base = G[:11] + D[:11]
    chute = []
    for k, (tx, ty) in enumerate([p for pair in zip(G[11:], D[11:]) for p in pair]):
        chute.append((tx, ty, 3 + k * 1.9, random.uniform(-14, 14), random.uniform(0, 6)))
    F = 46
    def pose(d, pts):
        for (x, y) in sorted(pts, key=lambda p: -p[1]): piece_or(d, x, y, 5, 1, False, .5)
    def dessin(f):
        def apres(d, im):
            poses = list(base); vol = []
            for (tx, ty, t0, dx, ph) in chute:
                t = f - t0
                if t < 0: continue
                y = -8 + 0.55 * t * t * 1.0 + 4 * t
                if y < ty:
                    vol.append((tx + dx * max(0, 1 - y / ty), y, math.cos(t * .9 + ph)))
                else:
                    tb = (y - ty) / 6
                    if tb < 1: vol.append((tx, ty - 4 * math.sin(tb * math.pi), .6))     # petit rebond
                    else: poses.append((tx, ty))
            pose(d, poses)
            for (x, y, tr) in vol: piece_or(d, x, y, 6, tr)
            if f > F - 12:
                for k, (sx, sy) in enumerate(((20, 124), (36, 130), (176, 123), (192, 129), (28, 136), (186, 136))):
                    scintille(d, sx, sy, ((f - (F - 12)) / 6 + k * .37) % 1, 3.5)
        return apres
    frames = [image(apres=dessin(f)) for f in range(F)]
    sauver("jackpot", frames, [1500] + [60] * (F - 2) + [1200], 128, cles=[OR1, OR2, OR3, OR4])

def tirelire():
    ROSE, ROSE_F, ROSE_C = (246, 170, 190), (205, 110, 140), (252, 205, 215)
    PX, PY = 181, 122
    def cochon(d, saut=0.0, joie=False):
        y = PY - saut
        poly, ell, ligne = outil(d, PX, y, e=1.25)
        for lx in (-10, -4, 5, 11):                                         # pattes
            poly([(lx - 2.2, 8), (lx + 2.2, 8), (lx + 2.2, 16 + saut * .3), (lx - 2.2, 16 + saut * .3)], ROSE_F)
        ell(0, 0, 18, 12.5, ROSE, ROSE_F)                                   # corps
        d.arc(((PX + 20) * S, (y - 7.5) * S, (PX + 28) * S, (y + 1) * S), 200, 520, fill=ROSE_F, width=int(.9 * S))  # queue
        ell(-17.5, 1, 4.2, 5, ROSE_C, ROSE_F)                               # groin
        ell(-18.5, -.6, .9, 1.3, ROSE_F); ell(-16.6, 2.6, .9, 1.3, ROSE_F)
        poly([(-11, -9.5), (-6, -11.5), (-10, -16.5)], ROSE, ROSE_F)         # oreille
        if joie: d.arc(((PX - 15.6) * S, (y - 8) * S, (PX - 10.6) * S, (y - 3.8) * S), 200, 340, fill=(30, 30, 30), width=int(.8 * S))
        else: ell(-10.5, -4.5, 1.3, 1.3, (30, 30, 30))
        ell(-5, 3, 2.3, 1.4, ROSE_C)                                        # joue
        poly([(-2, -12.6), (7, -12.6), (7, -11.2), (-2, -11.2)], (120, 60, 80))   # fente
    frames, durees = [image(apres=lambda d, im: cochon(d))], [2200]
    for n in range(4):                                                      # quatre pièces, une par une
        x0 = PX + 3
        for i in range(9):
            y = -10 + (PY - 16 + 10) * (i / 8) ** 1.6
            frames.append(image(apres=lambda d, im, y=y, i=i: (cochon(d), piece_or(d, x0, y, 6.5, math.cos(i * .8 + n))))); durees.append(45)
        for k, sa in enumerate((3, 5, 2, 0)):                               # le cochon sautille
            frames.append(image(apres=lambda d, im, sa=sa, k=k: (cochon(d, sa, True), scintille(d, PX - 2, PY - 22, (k + 1) / 5, 3.5)))); durees.append(70)
    for k in range(6):
        frames.append(image(apres=lambda d, im, k=k: (cochon(d, 0, True), scintille(d, PX - 14, PY - 18, (k + 1) / 7, 4), scintille(d, PX + 12, PY - 20, (k + 3) / 7 % 1, 3)))); durees.append(80)
    frames.append(image(apres=lambda d, im: cochon(d))); durees.append(400)
    sauver("tirelire", frames, durees, 128, cles=[ROSE, ROSE_F, ROSE_C, OR1, OR2, OR3])

def piece():
    from PIL import ImageFont
    R = 66; CX, CY = W / 2, 78
    face = Image.new("RGBA", (2 * R * S, 2 * R * S), (0, 0, 0, 0))
    df = ImageDraw.Draw(face)
    df.ellipse((0, 0, 2 * R * S - 1, 2 * R * S - 1), fill=OR2)
    df.ellipse((3 * S, 3 * S, (2 * R - 3) * S, (2 * R - 3) * S), fill=OR1)
    df.ellipse((7 * S, 7 * S, (2 * R - 7) * S, (2 * R - 7) * S), outline=OR2, width=S)
    for k in range(48):                                                     # crénelage du bord
        t = k * 2 * math.pi / 48
        df.line(((R + (R - 5) * math.cos(t)) * S, (R + (R - 5) * math.sin(t)) * S, (R + (R - 2) * math.cos(t)) * S, (R + (R - 2) * math.sin(t)) * S), fill=OR2, width=max(1, S // 2))
    dos = face.copy(); dd = ImageDraw.Draw(dos)
    f = ImageFont.truetype(POLICE, int(70 * S))
    dd.text((R * S, (R + 2) * S), "€", font=f, fill=OR2, anchor="mm")
    f2 = ImageFont.truetype(POLICE, int(11 * S))
    dd.text((R * S, (R + 42) * S), "CÉPET", font=f2, fill=OR2, anchor="mm")
    bl = logo.resize((int(lw * .78) * S, int(lh * .78) * S), Image.LANCZOS)
    face.paste(bl, (R * S - bl.width // 2, R * S - bl.height // 2), bl)
    def frame_piece(ang, aura=0.0, brille=None):
        im = toile(); d = ImageDraw.Draw(im)
        c = math.cos(ang)
        if aura:
            for k, a in ((14, .15), (9, .3)):
                rr = (R + k * aura)
                d.ellipse(((CX - rr) * S, (CY - rr) * S, (CX + rr) * S, (CY + rr) * S), fill=melange(OR3, a * aura))
        w = max(2, int(2 * R * S * abs(c)))
        cote = (face if c >= 0 else dos).resize((w, 2 * R * S), Image.BICUBIC)
        ep = int(5 * S * (1 - abs(c)) ** .5)                                # épaisseur de la tranche
        if ep > 1:
            d.rounded_rectangle((CX * S - w / 2 - ep / 2, (CY - R) * S, CX * S + w / 2 + ep / 2, (CY + R) * S), radius=w / 2 + ep, fill=OR2)
        im.paste(cote, (int(CX * S - w / 2), int((CY - R) * S)), cote)
        if brille is not None:                                              # reflet qui balaie la pièce
            bande = Image.new("L", im.size, 0); db = ImageDraw.Draw(bande)
            x = (CX - R - 20 + (2 * R + 40) * brille) * S
            db.polygon([(x - 8 * S, (CY - R) * S), (x + 8 * S, (CY - R) * S), (x - 22 * S, (CY + R) * S), (x - 38 * S, (CY + R) * S)], fill=150)
            m = Image.new("L", im.size, 0); mm = ImageDraw.Draw(m)
            mm.ellipse(((CX - R) * S, (CY - R) * S, (CX + R) * S, (CY + R) * S), fill=255)
            im.paste((255, 255, 255), (0, 0), ImageChops.multiply(m, bande))
        return im.resize((W, H), Image.LANCZOS)
    frames, durees = [image()], [2400]
    for k in (1, 3, 5):                                                     # le blason se pose sur une pièce
        frames.append(frame_piece(0, k / 5)); durees.append(70)
    N = 15
    for i in range(1, N + 1):                                               # deux tours, en ralentissant
        u = i / N
        frames.append(frame_piece(4 * math.pi * (1 - (1 - u) ** 2), 1)); durees.append(65)
    for k in range(7):
        frames.append(frame_piece(0, 1, k / 6)); durees.append(60)
    frames.append(frame_piece(0, 1)); durees.append(500)
    for k in (3, 1):
        frames.append(frame_piece(0, k / 5)); durees.append(70)
    frames.append(image()); durees.append(300)
    sauver("piece", frames, durees, 48, cles=[OR1, OR2, OR3])

def coffre():
    BOIS, BOIS_F, INT = (150, 92, 45), (100, 58, 25), (70, 40, 20)
    CX, BAS = 183, 144
    random.seed(8)
    def caisse(d, o):
        """o = ouverture du couvercle, de 0 à 1."""
        if o > 0:                                                           # lueur dorée
            for k, a in ((30, .18), (22, .3), (14, .5)):
                rr = k * o
                d.ellipse(((CX - rr * 1.3) * S, (BAS - 26 - rr) * S, (CX + rr * 1.3) * S, (BAS - 26 + rr * .6) * S), fill=melange(OR3, a))
        poly, ell, ligne = outil(d, CX, BAS)
        if o > 0:
            poly([(-20, -26), (20, -26), (19, -26 - 22 * o), (-19, -26 - 22 * o)], INT, BOIS_F)    # dessous du couvercle
            poly([(-20, -26 - 22 * o), (20, -26 - 22 * o), (20, -26 - 22 * o - 3), (-20, -26 - 22 * o - 3)], OR2)
            for k in range(9): piece_or(d, CX - 15 + k * 3.8, BAS - 26.5 - (2 if k % 2 else 0), 3.3, 1, False, .55)
        poly([(-22, -26), (22, -26), (22, 0), (-22, 0)], BOIS, BOIS_F)      # caisse
        for yy in (-17, -8): ligne((-22, yy), (22, yy), BOIS_F, .4)
        for bx in (-16, 16): poly([(bx - 2, -26), (bx + 2, -26), (bx + 2, 0), (bx - 2, 0)], OR1, OR2)
        if o < 1:                                                           # couvercle bombé qui se lève
            h = 14 * (1 - o)
            if h > .8:
                d.chord(((CX - 22) * S, (BAS - 26 - 2 * h) * S, (CX + 22) * S, (BAS - 26 + .1) * S), 180, 360, fill=BOIS, outline=BOIS_F, width=S // 2)
                for bx in (-16, 16): poly([(bx - 2, -26 - h * .95 * math.sqrt(max(0, 1 - (bx / 22) ** 2))), (bx + 2, -26 - h * .95 * math.sqrt(max(0, 1 - (bx / 22) ** 2))), (bx + 2, -26), (bx - 2, -26)], OR1, OR2)
        poly([(-3.5, -27), (3.5, -27), (3.5, -19), (-3.5, -19)], OR1, OR2)  # serrure
        ell(0, -23.5, 1, 1.2, INT)
    sorties = [(random.uniform(8, 48), random.uniform(138, 144), random.uniform(-6, 6)) for _ in range(9)]
    frames, durees = [image(apres=lambda d, im: caisse(d, 0))], [2200]
    for k, o in enumerate((.1, .05, .15, .1)):                              # le couvercle tressaute
        frames.append(image(apres=lambda d, im, o=o: caisse(d, o))); durees.append(80)
    for k in range(1, 6):
        frames.append(image(apres=lambda d, im, k=k: caisse(d, k / 5))); durees.append(60)
    N = 30
    for i in range(N):                                                      # les pièces jaillissent
        def a(d, im, i=i):
            caisse(d, 1)
            for j, (tx, ty, dx) in enumerate(sorties):
                t = (i - j * 2.2) / 14
                if t <= 0: continue
                if t >= 1: piece_or(d, tx, ty, 3.6, 1, False, .5); continue
                x = CX + (tx - CX) * t
                y = (BAS - 30) + (ty - BAS + 30) * t - 4 * 118 * t * (1 - t) * .9
                piece_or(d, x, y, 4.6, math.cos(i * .9 + j))
            scintille(d, CX - 10, BAS - 52, (i / 8) % 1, 3.5); scintille(d, CX + 12, BAS - 46, (i / 8 + .5) % 1, 3)
        frames.append(image(apres=a)); durees.append(55)
    def fin(d, im):
        caisse(d, 1)
        for (tx, ty, dx) in sorties: piece_or(d, tx, ty, 3.6, 1, False, .5)
    frames.append(image(apres=fin)); durees.append(1200)
    sauver("coffre", frames, durees, 128, cles=[BOIS, BOIS_F, INT, OR1, OR2, OR3])

for q in QUOI: globals()[q]()
