"""La Penderie de Maam (exposition « La Cour Royale de Maam »), modélisée par script pour Blender 5.3.

Même langage que les six pavillons (pavillons.py, dont ce script reprend les outils) : socle rond
bordé d'or, matières mates, or brillant, ombre au sol sur fond transparent. Une grande armoire en
arche couleur bordeaux, couronnée, ouverte sur des boubous suspendus ; devant, un mannequin en grand
boubou brodé et une pile d'étoffes pliées.

Rendu : frontend/public/images/cour-royale/penderie.webp (carré, fond transparent), affiché à côté
du texte de la Cour Royale (accueil et programme). La scène est aussi enregistrée dans
design/blender/penderie.blend.

Lancement, depuis la racine du projet :
  blender -b -P design/blender/penderie.py
puis : python frontend/scripts/variantes.py
Options, après « -- » : --samples 32, --size 600, --out <dossier>, --no-render (comme pavillons.py).
"""

import math
import os
import random
import sys
import time

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index('-P') + 1]))
sys.path.insert(0, HERE)
import pavillons as P  # noqa: E402  (les outils : matériaux, primitives, socle, scène, caméra)

from pavillons import B, arch_points, box, cylinder, frame_points, material, prism, sphere, torus, tube  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))


def attach(child, parent):
    P.attach(child, parent)


# --- Les pièces -------------------------------------------------------------------------------

def garment(name, color, S, scale=1.0, plain=False):
    """Un boubou sur son cintre doré, à plat, construit à l'origine : col en haut (z = 0),
    largeur sur X, épaisseur sur Y. Renvoie l'objet parent (le vêtement) avec cintre et broderies."""
    cloth = material(f'tissu-{name}', color, rough=0.85)
    s = scale
    poly = [
        (-0.09, 0.0), (0.09, 0.0), (0.56, -0.13), (0.66, -0.78), (0.44, -0.84), (0.47, -1.86),
        (-0.47, -1.86), (-0.44, -0.84), (-0.66, -0.78), (-0.56, -0.13),
    ]
    poly = [(x * s, z * s) for x, z in reversed(poly)]
    body = prism(name, poly, 0.05, (0, -0.025, 0), cloth, bevel=0.012)

    # Broderie dorée : col en V et bande au bas, sur les deux faces
    for y in (-0.032, 0.032):
        neck = [(-0.2 * s, y, -0.03 * s), (0, y, -0.42 * s), (0.2 * s, y, -0.03 * s)]
        attach(tube('broderie-col', neck, 0.014, S.gold), body)
        if not plain:
            plastron = [(-0.14 * s, y, -0.5 * s), (0.14 * s, y, -0.5 * s), (0.1 * s, y, -0.95 * s),
                        (0, y, -1.08 * s), (-0.1 * s, y, -0.95 * s)]
            attach(tube('broderie-plastron', plastron, 0.011, S.gold, closed=True), body)
        hem = [(-0.46 * s, y, -1.72 * s), (0.46 * s, y, -1.72 * s)]
        attach(tube('broderie-bas', hem, 0.016, S.gold), body)

    # Cintre : triangle doré et crochet qui monte jusqu'à la tringle (z = 0.17)
    hanger = [(-0.5 * s, 0, -0.1 * s), (0, 0, 0.05), (0.5 * s, 0, -0.1 * s)]
    attach(tube('cintre', hanger, 0.016, S.gold), body)
    hook = [(0, 0, 0.05), (0, 0, 0.13), (0.04, 0, 0.2), (0.09, 0, 0.17)]
    attach(tube('crochet', hook, 0.012, S.gold), body)
    return body


def crown(S, z, scale=1.0):
    """Couronne d'or posée en haut de l'armoire."""
    s = scale
    velours = material('couronne-velours', '#5c1410', rough=0.9)
    sphere('couronne-velours', (0, 0.3, z + 0.17 * s), 0.3 * s, velours, scale=(1, 1, 0.75))
    cylinder('couronne-bandeau', (0, 0.3, z + 0.1 * s), 0.36 * s, 0.2 * s, S.gold)
    torus('couronne-jonc', (0, 0.3, z + 0.0), 0.37 * s, 0.03 * s, S.gold)
    n = 8
    for i in range(n):
        a = 2 * math.pi * i / n
        x, y = 0.34 * s * math.cos(a), 0.3 + 0.34 * s * math.sin(a)
        cylinder('couronne-fleuron', (x, y, z + 0.33 * s), 0.07 * s, 0.32 * s, S.gold, r2=0.012, verts=24)
        sphere('couronne-perle', (x, y, z + 0.51 * s), 0.045 * s, S.gold)
    sphere('couronne-sommet', (0, 0.3, z + 0.48 * s), 0.07 * s, S.gold)


def armoire(S):
    """La penderie : une armoire en arche, ouverte, ses battants rabattus de part et d'autre."""
    bordeaux = material('penderie-bordeaux', '#7a1f1a', rough=0.5)
    sombre = material('penderie-sombre', '#561310', rough=0.55)
    fond = material('penderie-fond', '#f3dcb0', rough=0.9, emit='#ffdca0', strength=0.55)
    miroir = material('penderie-miroir', '#e9e3d8', rough=0.04, metallic=1.0)

    W, H, w, h, D = 2.7, 3.55, 2.22, 3.2, 1.35
    y_front = -0.4
    base = B + 0.2
    box('penderie-base', (0, y_front + D / 2, B + 0.1), (W + 0.16, D + 0.16, 0.2), sombre, bevel=0.03)
    prism('penderie-corps', frame_points(W, H, w, h), D, (0, y_front, base), bordeaux, bevel=0.025)
    prism('penderie-cadre', frame_points(w + 0.14, h + 0.07, w, h), 0.05, (0, y_front - 0.03, base), S.gold)
    prism('penderie-fond', arch_points(w + 0.02, h + 0.02), 0.06, (0, y_front + D - 0.07, base), fond)
    box('penderie-plancher', (0, y_front + D / 2, base + 0.03), (w, D - 0.02, 0.06), sombre, bevel=0.01)
    crown(S, base + H + 0.02)

    # Tringle et boubous, vus de biais (largeur dans la profondeur de l'armoire)
    rail_z = base + 2.42
    yc = y_front + D / 2
    half = math.sqrt((w / 2) ** 2 - (2.42 - (h - w / 2)) ** 2)
    tube('tringle', [(-half, yc, rail_z), (half, yc, rail_z)], 0.026, S.gold)
    colors = [('indigo', '#26315f'), ('safran', '#d38a2a'), ('ivoire', '#efe2c4'), ('vert', '#2e5a44'),
              ('grenat', '#a7342b')]
    xs = [-0.78, -0.39, 0.0, 0.39, 0.78]
    rng = random.Random(7)
    for (name, color), x in zip(colors, xs):
        g = garment(name, color, S, scale=0.92, plain=name == 'ivoire')
        g.location = (x, yc, rail_z - 0.17)
        g.rotation_euler = (0, 0, math.radians(90 + rng.uniform(-9, 9)))

    # Battants ouverts vers l'avant, miroir en arche sur leur face intérieure
    r = w / 2
    zc = h - r
    n = 16
    arc = [(r * math.cos(math.pi / 2 + math.pi / 2 * i / n), zc + r * math.sin(math.pi / 2 + math.pi / 2 * i / n))
           for i in range(n + 1)]
    half_arch = [(0.0, 0.0)] + arc + [(-r, 0.0)]
    for side in (-1, 1):
        # Repère du battant : charnière à l'origine, le battant s'étend vers le centre de la porte
        def shape(margin_x, margin_z):
            pts = [(-side * (margin_x + (px + r) * (r - 2 * margin_x) / r), margin_z + pz * (h - 2 * margin_z) / h)
                   for px, pz in half_arch]
            return pts if side == -1 else pts[::-1]

        ox, oy, oz = side * r, y_front - 0.06, base
        leaf = prism('battant', shape(0, 0), 0.06, (ox, oy, oz), bordeaux, bevel=0.01)
        # Face intérieure (+Y), celle qu'on voit une fois la porte ouverte : miroir en arche et moulure
        attach(prism('miroir', shape(0.13, 0.17), 0.012, (ox, oy + 0.062, oz), miroir), leaf)
        trim = [(ox + x, oy + 0.075, oz + z) for x, z in shape(0.07, 0.09)]
        attach(tube('moulure', trim, 0.014, S.gold, closed=True), leaf)
        hx = ox - side * (r - 0.1)
        attach(tube('poignée', [(hx, oy - 0.02, oz + h * 0.42), (hx, oy - 0.02, oz + h * 0.56)], 0.018, S.gold), leaf)
        # Gauche ouvert à 105°, droit rabattu à 150° : les deux miroirs font face à la caméra
        leaf.rotation_euler.z = math.radians(-105 if side == -1 else 150)
    return base


def mannequin(S, x, y):
    """Un mannequin de couture vêtu d'un grand boubou indigo brodé d'or, avec son foulard noué."""
    indigo = material('grand-boubou', '#1f2a57', rough=0.85)
    bois = material('mannequin-bois', '#3b1d0c', rough=0.5)
    cylinder('pied', (x, y, B + 0.02), 0.32, 0.04, S.gold)
    tube('tige', [(x, y, B + 0.04), (x, y, B + 0.5)], 0.03, bois)
    # Le boubou : une robe évasée et de larges ailes aux épaules
    cylinder('boubou', (x, y, B + 1.18), 0.68, 1.42, indigo, r2=0.24)
    sphere('boubou-ailes', (x, y, B + 1.72), 0.5, indigo, scale=(1.6, 0.55, 0.52))
    torus('boubou-ourlet', (x, y, B + 0.48), 0.68, 0.022, S.gold)
    torus('boubou-ourlet-2', (x, y, B + 0.58), 0.655, 0.012, S.gold)
    torus('boubou-col', (x, y, B + 1.92), 0.2, 0.024, S.gold)
    # Broderie du plastron, côté caméra
    yf = y - 0.27
    tube('boubou-plastron', [(x - 0.17, yf, B + 1.86), (x, yf - 0.03, B + 1.4), (x + 0.17, yf, B + 1.86)], 0.016, S.gold)
    cylinder('cou', (x, y, B + 2.02), 0.09, 0.2, bois)
    sphere('tête', (x, y, B + 2.3), 0.19, bois, scale=(0.9, 0.95, 1.1))
    foulard = material('foulard', '#d38a2a', rough=0.8)
    sphere('foulard', (x, y + 0.02, B + 2.42), 0.23, foulard, scale=(1.0, 1.05, 0.72))
    torus('foulard-noeud', (x, y + 0.02, B + 2.33), 0.2, 0.045, foulard)


def etoffes(S, x, y):
    """Une pile d'étoffes pliées, nouée d'un ruban doré, et un panier tressé."""
    rng = random.Random(3)
    colors = ['#a7342b', '#efe2c4', '#26315f', '#d38a2a', '#2e5a44']
    z = B
    for i, color in enumerate(colors):
        t = 0.13 - 0.01 * (i % 2)
        obj = box('étoffe', (x + rng.uniform(-0.04, 0.04), y + rng.uniform(-0.04, 0.04), z + t / 2),
                  (0.82 - i * 0.03, 0.58 - i * 0.02, t), material(f'étoffe-{i}', color, rough=0.9), bevel=0.04)
        obj.rotation_euler.z = math.radians(rng.uniform(-8, 8))
        z += t
    tube('ruban', [(x - 0.06, y - 0.32, B), (x - 0.06, y - 0.32, z + 0.01), (x - 0.06, y + 0.32, z + 0.01),
                   (x - 0.06, y + 0.32, B)], 0.012, S.gold)
    paille = material('panier', '#c9974c', rough=1.0)
    cylinder('panier', (x + 0.75, y - 0.05, B + 0.22), 0.3, 0.44, paille, r2=0.36)
    for k in range(4):
        torus('panier-tresse', (x + 0.75, y - 0.05, B + 0.06 + k * 0.11), 0.31 + k * 0.014, 0.014, S.gold_matte)


def main():
    opts = P.parse_args()
    opts['out'] = os.path.join(ROOT, 'frontend', 'public', 'images', 'cour-royale') if '--out' not in sys.argv else opts['out']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene, camera = P.setup_scene(opts)
    S = P.Shared()
    P.use_collection('penderie')
    P.plinth(S)
    armoire(S)
    mannequin(S, -2.2, -1.5)
    etoffes(S, 1.5, -1.9)

    position = Vector((7.4, -10.4, 4.9))
    target = Vector((-0.1, 0, 1.75))
    camera.location = position
    camera.rotation_euler = (target - position).to_track_quat('-Z', 'Y').to_euler()

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'penderie.blend'))
    if not opts['render']:
        return
    os.makedirs(opts['out'], exist_ok=True)
    scene.render.filepath = os.path.join(opts['out'], 'penderie.webp')
    start = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'penderie : rendu en {time.time() - start:.0f} s -> {scene.render.filepath}')


main()
