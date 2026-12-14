"""Les six pavillons d'ÉBËNA, modélisés par script pour Blender (testé avec la 5.3).

Chaque pavillon est un petit bâtiment posé sur un socle rond, avec le même porche en arche (le motif
des portes du site), son numéro en or et une porte à deux battants, et un élément propre à son thème.
Rendus : une vue de trois quarts par pavillon, WebP carré sur fond transparent (avec l'ombre au sol),
dans frontend/public/images/pavillons/<slug>.webp, affichés à côté du texte des pavillons (accueil et
programme). La scène est aussi enregistrée dans design/blender/pavillons.blend (une collection par
pavillon) pour la retoucher à la main.

Lancement, depuis la racine du projet :
  blender -b -P design/blender/pavillons.py
puis, pour les versions 600 px servies aux écrans qui n'ont pas besoin de plus :
  python frontend/scripts/variantes.py
Options, après « -- » :
  --only memoire,musique   ne rendre que ces pavillons
  --samples 32             échantillons Cycles (128 par défaut)
  --size 600               côté de l'image en pixels (1000 par défaut)
  --out <dossier>          dossier des rendus
  --no-render              construire et enregistrer le .blend sans rendre
"""

import math
import os
import random
import sys
import time

import bmesh
import bpy
from mathutils import Vector

try:
    HERE = os.path.dirname(os.path.abspath(__file__))
except NameError:
    HERE = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index('-P') + 1]))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    opts = {
        'only': None,
        'samples': 128,
        'size': 1000,
        'out': os.path.join(ROOT, 'frontend', 'public', 'images', 'pavillons'),
        'render': True,
    }
    i = 0
    while i < len(argv):
        arg = argv[i]
        if arg == '--only':
            opts['only'] = argv[i + 1].split(',')
            i += 1
        elif arg in ('--samples', '--size'):
            opts[arg[2:]] = int(argv[i + 1])
            i += 1
        elif arg == '--out':
            opts['out'] = os.path.abspath(argv[i + 1])
            i += 1
        elif arg == '--no-render':
            opts['render'] = False
        i += 1
    return opts


# --- Outils ------------------------------------------------------------------------------------

B = 0.25  # hauteur du socle : tout bâtiment commence à z = B
COL = None  # collection en cours de remplissage
DOOR = {}  # porte du pavillon en cours : numéro, couleur, dimensions (pour le couloir et la caméra)
FONT = None


def srgb(hex_color):
    """Couleur CSS (sRGB) vers la couleur linéaire attendue par Blender."""
    h = hex_color.lstrip('#')
    channels = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return (*linear, 1.0)


def material(name, color, rough=0.6, metallic=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = srgb(color)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metallic
    if emit:
        bsdf.inputs['Emission Color'].default_value = srgb(emit)
        bsdf.inputs['Emission Strength'].default_value = strength
    return m


def use_collection(name):
    global COL
    COL = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(COL)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[name]
    return COL


def activate(obj):
    for other in bpy.context.selected_objects:
        other.select_set(False)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def smooth(obj, angle=35):
    activate(obj)
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    except (AttributeError, RuntimeError):
        bpy.ops.object.shade_smooth()


def finish(obj, mat, bevel=0.0):
    if mat:
        obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('arrondi', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = 'ANGLE'
    return obj


def box(name, loc, size, mat, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel)


def cylinder(name, loc, radius, depth, mat, r2=None, verts=96, rot=(0, 0, 0)):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(
            vertices=verts, radius1=radius, radius2=r2, depth=depth, location=loc, rotation=rot
        )
    obj = bpy.context.active_object
    obj.name = name
    finish(obj, mat)
    if verts > 8:
        smooth(obj)
    return obj


def sphere(name, loc, radius, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, mat)
    smooth(obj, 80)
    return obj


def torus(name, loc, major, minor, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major, minor_radius=minor, major_segments=128, minor_segments=12, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    finish(obj, mat)
    smooth(obj, 80)
    return obj


def tube(name, points, radius, mat, closed=False):
    """Tube qui suit une ligne brisée : nervures, cordes, antennes."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for point, co in zip(spline.points, points):
        point.co = (co[0], co[1], co[2], 1.0)
    spline.use_cyclic_u = closed
    curve.materials.append(mat)
    obj = bpy.data.objects.new(name, curve)
    COL.objects.link(obj)
    return obj


def tube_around(name, angled_points, radius, mat, skip_deg=28):
    """Tube qui fait le tour d'un bâtiment, interrompu devant le porche (face à -Y)."""
    run = []
    for angle, co in angled_points:
        offset = math.atan2(math.sin(angle + math.pi / 2), math.cos(angle + math.pi / 2))
        if abs(offset) < math.radians(skip_deg):
            if len(run) > 1:
                tube(name, run, radius, mat)
            run = []
        else:
            run.append(co)
    if len(run) > 1:
        tube(name, run, radius, mat)


def label(text, loc, size, mat):
    """Texte doré en relief, face à la caméra (vers -Y)."""
    global FONT
    if FONT is None:
        FONT = False
        for path in ('C:/Windows/Fonts/segoeuisb.ttf', 'C:/Windows/Fonts/segoeui.ttf'):
            if os.path.exists(path):
                FONT = bpy.data.fonts.load(path)
                break
    curve = bpy.data.curves.new('numéro', 'FONT')
    curve.body = text
    curve.size = size
    curve.extrude = 0.012
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    if FONT:
        curve.font = FONT
    curve.materials.append(mat)
    obj = bpy.data.objects.new('numéro', curve)
    COL.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (math.radians(90), 0, 0)
    return obj


def arch_points(width, height, n=32):
    """Contour d'une arche (plan XZ) : du bas à droite, par le haut, jusqu'au bas à gauche."""
    r = width / 2
    zc = height - r
    pts = [(r, 0.0), (r, zc)]
    pts += [(r * math.cos(math.pi * i / n), zc + r * math.sin(math.pi * i / n)) for i in range(1, n)]
    pts += [(-r, zc), (-r, 0.0)]
    return pts


def frame_points(outer_w, outer_h, inner_w, inner_h):
    """Arche percée d'une arche plus petite, ouverte en bas (forme de U renversé)."""
    return arch_points(outer_w, outer_h) + arch_points(inner_w, inner_h)[::-1]


def prism(name, poly, depth, loc, mat, bevel=0.0):
    """Extrude un contour du plan XZ vers +Y, sur `depth`."""
    bm = bmesh.new()
    front = [bm.verts.new((x, 0.0, z)) for x, z in poly]
    back = [bm.verts.new((x, depth, z)) for x, z in poly]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    COL.objects.link(obj)
    obj.location = loc
    return finish(obj, mat, bevel)


def attach(child, parent):
    """Rattache un objet à un battant, sans le déplacer."""
    bpy.context.view_layer.update()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()


# --- Éléments communs ----------------------------------------------------------------------------


class Shared:
    """Matériaux communs à tous les pavillons."""

    def __init__(self):
        self.gold = material('or', '#e2ab4a', rough=0.28, metallic=1.0)
        self.gold_matte = material('or-mat', '#c99236', rough=0.5, metallic=1.0)
        self.glow = material('lumiere', '#ffe2a6', rough=1.0, emit='#ffd27e', strength=7.0)
        self.socle = material('socle', '#f4e9d3', rough=0.8)


def plinth(S):
    cylinder('socle', (0, 0, B / 2), 3.4, B, S.socle, verts=128)
    torus('socle-liseré', (0, 0, B), 3.4, 0.022, S.gold)


def portal(S, body, y_face, W, H, w, h, D, inset=0.0, x=0.0):
    """Le porche en arche : bloc percé, cadre doré, numéro du pavillon et seuil. La porte et le couloir
    éclairé sont posés ensuite (door_and_corridor), une fois tout le bâtiment construit.
    y_face : façade du bâtiment au centre du porche ; inset : de combien la façade recule aux bords
    du porche (façade courbe), pour que le porche s'y enfonce sans laisser de jour."""
    y_front = y_face - D
    prism('porche', frame_points(W, H, w, h), D + inset + 0.02, (x, y_front, B), body, bevel=0.02)
    prism('porche-cadre', frame_points(w + 0.14, h + 0.07, w, h), 0.06, (x, y_front - 0.03, B), S.gold)
    box('seuil', (x, y_front - 0.22, B + 0.04), (W + 0.3, 0.44, 0.08), S.socle, bevel=0.015)
    size = min(0.3, (H - h) * 0.62)
    label(DOOR['numero'], (x, y_front - 0.016, B + (h + 0.07 + H) / 2), size, S.gold)
    DOOR.update(x=x, y_front=y_front, y_leaf=y_face + inset + 0.03, w=w, h=h)
    return y_front


def sag(radius, half_width):
    """Recul d'une façade cylindrique de rayon `radius` à `half_width` de son axe."""
    return radius - math.sqrt(radius ** 2 - half_width ** 2)


def door_and_corridor(S):
    """Creuse le couloir derrière le porche, y pose la lumière du fond et les deux battants."""
    d = DOOR
    x, w, h, y_leaf = d['x'], d['w'], d['h'], d['y_leaf']
    r = w / 2
    y_end = y_leaf + 1.3
    d['y_end'] = y_end

    # Couloir : un volume droit (plus haut que l'arche, pour que les battants s'y rabattent) qui
    # traverse la façade ; seul le porche, posé devant, en montre l'arche
    cutter = box('couloir', (x, (d['y_front'] + y_end) / 2, B + h / 2 + 0.001), (w, y_end - d['y_front'], h), None, bevel=0)
    cutter.hide_render = True
    cutter.display_type = 'WIRE'
    bpy.context.view_layer.update()
    lo = Vector((x - r, d['y_front'], B))
    hi = Vector((x + r, y_end, B + h))
    keep = ('porche', 'seuil', 'socle', 'couloir', 'numéro')
    for obj in list(COL.objects):
        if obj.type != 'MESH' or obj.name.startswith(keep):
            continue
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        if all(min(c[i] for c in corners) < hi[i] and max(c[i] for c in corners) > lo[i] for i in range(3)):
            mod = obj.modifiers.new('couloir', 'BOOLEAN')
            mod.operation = 'DIFFERENCE'
            mod.object = cutter
            mod.solver = 'EXACT'
    box('lumière', (x, y_end, B + h / 2), (w + 0.2, 0.04, h + 0.2), S.glow, bevel=0)

    # Les deux battants, charnières aux bords du couloir ; ils s'ouvrent vers l'intérieur (+Y)
    leaf_mat = material(f"battant-{d['numero']}", d['leaf'], rough=0.42)
    zc = h - r
    n = 16
    arc = [(r * math.cos(math.pi / 2 + math.pi / 2 * i / n), zc + r * math.sin(math.pi / 2 + math.pi / 2 * i / n))
           for i in range(n + 1)]  # du haut au centre (0, h) jusqu'à (-r, zc)
    half = [(0.0, 0.0)] + arc + [(-r, 0.0)]  # moitié gauche de l'arche, dans le repère de la porte
    leaves = []
    for side in (-1, 1):
        # Repère du battant : charnière en x = 0 ; le battant s'étend vers le centre de la porte
        poly = [(-side * (px + r), pz) for px, pz in half]
        leaf = prism('battant', poly, 0.05, (x + side * r, y_leaf, B), leaf_mat, bevel=0.008)
        bpy.context.view_layer.update()
        # Moulure dorée qui suit le contour du battant (en retrait de 7 cm), et poignée, côté façade
        y = y_leaf - 0.008
        ri = r - 0.07
        a_max = math.acos(0.05 / ri)
        pts = [(x + side * ri, y, B + 0.12), (x + side * ri, y, B + zc)]
        pts += [(x + side * ri * math.cos(a_max * i / n), y, B + zc + ri * math.sin(a_max * i / n)) for i in range(1, n + 1)]
        pts += [(x + side * 0.05, y, B + 0.12)]
        trim = tube('moulure', pts, 0.012, S.gold, closed=True)
        handle = tube('poignée', [(x + side * 0.08, y_leaf - 0.03, B + h * 0.42), (x + side * 0.08, y_leaf - 0.03, B + h * 0.58)],
                      0.016, S.gold)
        attach(trim, leaf)
        attach(handle, leaf)
        leaves.append((side, leaf))
    d['leaves'] = leaves


# --- Les six pavillons -----------------------------------------------------------------------


def pav_memoire(S):
    """01 · Mémoires et histoires : un temple de bronze, ses colonnes et un obélisque."""
    bronze = material('memoire-murs', '#8f541b', rough=0.55)
    sombre = material('memoire-sombre', '#5e2c07', rough=0.5)
    pierre = material('memoire-pierre', '#ead6ad', rough=0.7)

    box('salle', (0, 0.2, B + 1.3), (4.0, 2.8, 2.6), bronze)
    box('entablement', (0, 0, B + 2.6 + 0.17), (4.5, 3.8, 0.34), sombre)
    box('corniche', (0, 0, B + 2.94 + 0.04), (4.6, 3.9, 0.08), S.gold, bevel=0.01)
    box('attique', (0, 0.1, B + 3.02 + 0.16), (3.4, 2.8, 0.32), sombre)
    for x in (-1.75, -1.2, 1.2, 1.75):
        cylinder('colonne', (x, -1.65, B + 1.3), 0.12, 2.6, pierre)
        box('chapiteau', (x, -1.65, B + 2.55), (0.34, 0.34, 0.1), S.gold, bevel=0.01)
        box('base', (x, -1.65, B + 0.05), (0.32, 0.32, 0.1), pierre, bevel=0.01)
    portal(S, sombre, y_face=-1.2, W=1.8, H=2.35, w=1.0, h=1.8, D=0.35)

    obelisk = cylinder('obélisque', (-2.45, -1.85, B + 0.85), 0.26, 1.7, sombre, r2=0.16, verts=4)
    obelisk.rotation_euler.z = math.radians(45)
    tip = cylinder('pyramidion', (-2.45, -1.85, B + 1.82), 0.16, 0.24, S.gold, r2=0.0, verts=4)
    tip.rotation_euler.z = math.radians(45)


def pav_artisanat(S):
    """02 · Artisanat, design et mode : une coupole tressée d'or et des jarres."""
    ocre = material('artisanat-tambour', '#e6b25a', rough=0.45)
    creme = material('artisanat-dome', '#f6dfa6', rough=0.5)
    terre = material('artisanat-terre', '#b4622d', rough=0.7)
    R = 2.0

    cylinder('tambour', (0, 0, B + 1.0), R, 2.0, ocre)
    Rd = R * 0.98
    sphere('coupole', (0, 0, B + 2.0), Rd, creme)
    torus('anneau-haut', (0, 0, B + 2.0), R + 0.01, 0.05, S.gold)
    torus('anneau-bas', (0, 0, B + 0.1), R + 0.01, 0.04, S.gold)
    # Nervures et parallèles de la coupole
    rib = Rd + 0.012
    for k in range(12):
        phi = 2 * math.pi * k / 12
        pts = [
            (rib * math.cos(t) * math.cos(phi), rib * math.cos(t) * math.sin(phi), B + 2.0 + rib * math.sin(t))
            for t in (math.pi / 2 * i / 24 for i in range(25))
        ]
        tube('nervure', pts, 0.022, S.gold)
    for t in (math.pi / 8, math.pi / 4, 3 * math.pi / 8):
        torus('parallèle', (0, 0, B + 2.0 + rib * math.sin(t)), rib * math.cos(t), 0.018, S.gold)
    sphere('épi', (0, 0, B + 2.0 + Rd + 0.1), 0.12, S.gold)
    cylinder('flèche', (0, 0, B + 2.0 + Rd + 0.35), 0.06, 0.35, S.gold, r2=0.0, verts=24)
    # Tressage en losanges autour du tambour (deux zigzags décalés), interrompu devant le porche
    n = 48
    for offset in (0, 1):
        pts = []
        for i in range(n + 1):
            a = 2 * math.pi * i / n
            z = B + (0.55 if (i + offset) % 2 == 0 else 1.35)
            pts.append((a, ((R + 0.012) * math.cos(a), (R + 0.012) * math.sin(a), z)))
        tube_around('tressage', pts, 0.016, S.gold_matte, skip_deg=24)
    portal(S, creme, y_face=-R, W=1.8, H=1.9, w=1.0, h=1.45, D=0.45, inset=sag(R, 0.9))

    def jar(x, y, s):
        sphere('jarre', (x, y, B + 0.34 * s), 0.32 * s, terre, scale=(1, 1, 1.12))
        cylinder('jarre-col', (x, y, B + 0.72 * s), 0.13 * s, 0.18 * s, terre)
        torus('jarre-lèvre', (x, y, B + 0.81 * s), 0.13 * s, 0.025 * s, S.gold)

    jar(1.9, -1.95, 1.0)
    jar(2.45, -1.3, 0.8)
    jar(1.45, -2.45, 0.65)


def pav_numerique(S):
    """03 · Innovation numérique : une tour sombre parcourue de circuits lumineux."""
    nuit = material('numerique-tour', '#2b1206', rough=0.3, metallic=0.2)
    nuit2 = material('numerique-toit', '#3d1b08', rough=0.4)
    led = material('numerique-led', '#f6cb74', rough=0.4, emit='#f6cb74', strength=5.0)
    rng = random.Random(7)

    box('tour', (0, 0, B + 1.6), (3.4, 2.8, 3.2), nuit, bevel=0.06)
    box('toit', (0, 0, B + 3.28), (3.6, 3.0, 0.16), nuit2)
    box('liseré-toit', (0, 0, B + 3.2), (3.62, 3.02, 0.04), S.gold, bevel=0)

    def circuits(face):
        """Pistes lumineuses sur une façade : `face` place (u, z) sur le mur."""
        rows = [0.55, 1.05, 1.55, 2.05, 2.55, 2.95]
        cols = [-1.2, -0.75, -0.3, 0.3, 0.75, 1.2]
        for z in rows:
            a, b = sorted(rng.sample(range(len(cols)), 2))
            u0, u1 = cols[a], cols[b]
            face('piste', (u0 + u1) / 2, B + z, u1 - u0, 0.035)
            face('nœud', u0, B + z, 0.09, 0.09)
            face('nœud', u1, B + z, 0.09, 0.09)
            if z < rows[-1] and rng.random() < 0.6:
                u = rng.choice((u0, u1))
                face('piste', u, B + z + 0.25, 0.035, 0.5)

    def front(name, u, z, du, dz):
        box(name, (u, -1.406, z), (du, 0.014, dz), led, bevel=0)

    def side(name, u, z, du, dz):
        box(name, (1.706, u, z), (0.014, du, dz), led, bevel=0)

    circuits(front)
    circuits(side)
    portal(S, nuit2, y_face=-1.4, W=1.8, H=2.4, w=1.0, h=1.85, D=0.4)

    top = B + 3.36
    tube('antenne', [(0.9, 0.6, top), (0.9, 0.6, top + 1.3)], 0.03, S.gold)
    sphere('antenne-feu', (0.9, 0.6, top + 1.36), 0.07, led)
    tube('antenne-2', [(-1.0, 0.4, top), (-1.0, 0.4, top + 0.7)], 0.025, S.gold)
    for (x, y, z, s, rz) in ((-0.3, -0.2, top + 0.75, 0.26, 20), (0.25, 0.3, top + 1.15, 0.18, 55),
                             (-0.55, 0.5, top + 1.45, 0.13, 10)):
        cube = box('pixel', (x, y, z), (s, s, s), S.gold, bevel=0.01)
        cube.rotation_euler = (math.radians(25), math.radians(15), math.radians(rz))


def pav_musique(S):
    """04 · Marché de la musique : une rotonde en forme de djembé, ses cordes et ses tambours."""
    rouge = material('musique-fut', '#7a2018', rough=0.5)
    rouge2 = material('musique-evasement', '#93291f', rough=0.45)
    peau = material('musique-peau', '#f2e4c6', rough=0.85)
    R = 1.9

    cylinder('fût', (0, 0, B + 1.0), R, 2.0, rouge)
    cylinder('évasement', (0, 0, B + 2.35), R, 0.7, rouge2, r2=2.3)
    cylinder('peau', (0, 0, B + 2.75), 2.32, 0.1, peau)
    torus('cerclage-haut', (0, 0, B + 2.76), 2.32, 0.05, S.gold)
    torus('cerclage-taille', (0, 0, B + 2.0), R + 0.01, 0.045, S.gold)
    torus('cerclage-bas', (0, 0, B + 1.15), R + 0.02, 0.04, S.gold)
    torus('cerclage-pied', (0, 0, B + 0.1), R + 0.01, 0.04, S.gold)
    # Cordage en zigzag, interrompu au-dessus du porche
    n = 40
    pts = []
    for i in range(n + 1):
        a = 2 * math.pi * i / n
        r, z = (2.33, B + 2.7) if i % 2 == 0 else (R + 0.03, B + 1.15)
        pts.append((a, (r * math.cos(a), r * math.sin(a), z)))
    tube_around('cordage', pts, 0.022, S.gold_matte)
    portal(S, rouge2, y_face=-R, W=1.6, H=1.85, w=0.95, h=1.4, D=0.45, inset=sag(R, 0.8))

    def drum(x, y, s):
        cylinder('djembé', (x, y, B + 0.35 * s), 0.13 * s, 0.7 * s, rouge2, r2=0.26 * s)
        cylinder('djembé-peau', (x, y, B + 0.72 * s), 0.27 * s, 0.05 * s, peau)
        torus('djembé-cercle', (x, y, B + 0.72 * s), 0.27 * s, 0.018 * s, S.gold)

    drum(2.15, -1.75, 1.0)
    drum(2.6, -1.05, 0.8)
    drum(1.55, -2.4, 0.7)


def pav_agroalimentaire(S):
    """05 · Agroalimentaire : un grenier au toit de chaume, des greniers plus petits et des gerbes."""
    terre = material('agro-terre', '#d9b98a', rough=0.95)
    bande = material('agro-bande', '#b98d55', rough=0.9)
    paille = material('agro-paille', '#c4923f', rough=1.0)
    paille2 = material('agro-paille-claire', '#d8aa55', rough=1.0)
    creme = material('agro-porche', '#efe0bf', rough=0.8)
    R = 1.9
    rng = random.Random(5)

    cylinder('grenier', (0, 0, B + 0.85), R, 1.7, terre)
    cylinder('bande', (0, 0, B + 1.25), R + 0.01, 0.14, bande)
    cylinder('toit-1', (0, 0, B + 1.92), 2.65, 0.75, paille, r2=1.6)
    cylinder('toit-2', (0, 0, B + 2.55), 1.95, 0.8, paille2, r2=0.9)
    cylinder('toit-3', (0, 0, B + 3.3), 1.15, 1.0, paille, r2=0.0)
    tube('faîte', [(0, 0, B + 3.7), (0, 0, B + 4.15)], 0.03, S.gold)
    sphere('faîte-boule', (0, 0, B + 4.18), 0.08, S.gold)
    portal(S, creme, y_face=-R, W=1.7, H=1.5, w=0.9, h=1.15, D=0.4, inset=sag(R, 0.85))

    def granary(x, y, s):
        cylinder('petit-grenier', (x, y, B + 0.275 * s), 0.45 * s, 0.55 * s, terre)
        cylinder('petit-toit', (x, y, B + 0.8 * s), 0.62 * s, 0.6 * s, paille, r2=0.0)

    granary(-2.7, -0.9, 0.8)
    granary(-1.75, -2.35, 0.7)

    def sheaf(x, y):
        for _ in range(16):
            a = rng.uniform(0, 2 * math.pi)
            lean = rng.uniform(0.05, 0.22)
            height = rng.uniform(0.95, 1.2)
            top = (x + lean * math.cos(a), y + lean * math.sin(a), B + height)
            tube('tige', [(x, y, B), (x + 0.02 * math.cos(a), y + 0.02 * math.sin(a), B + 0.35), top], 0.008, paille2)
            sphere('épi', (top[0], top[1], top[2] + 0.06), 0.032, S.gold_matte, scale=(1, 1, 2.6))
        torus('lien', (x, y, B + 0.4), 0.055, 0.016, S.gold)

    sheaf(2.15, -1.7)
    sheaf(2.6, -0.95)


def pav_business(S):
    """06 · Africa Business Meeting : deux tours reliées par une passerelle d'or."""
    brun = material('business-base', '#8a5412', rough=0.45)
    clair = material('business-tour', '#d59b40', rough=0.4, metallic=0.1)
    ocre = material('business-tour-2', '#b97a2a', rough=0.45)

    box('base', (0, 0, B + 0.8), (4.2, 2.6, 1.6), brun)
    towers = ((-1.05, 2.6, clair), (1.05, 1.6, ocre))
    for x, height, mat in towers:
        box('tour', (x, 0.1, B + 1.6 + height / 2), (1.5, 1.8, height), mat)
        box('tour-toit', (x, 0.1, B + 1.6 + height + 0.03), (1.56, 1.86, 0.06), S.gold, bevel=0.01)
        for dx in (-0.45, -0.15, 0.15, 0.45):
            box('fenêtre', (x + dx, 0.1 - 0.906, B + 1.6 + height / 2), (0.06, 0.014, height - 0.35), S.gold, bevel=0)
        for dy in (-0.5, -0.17, 0.17, 0.5):
            box('fenêtre', (x + 0.756, 0.1 + dy, B + 1.6 + height / 2), (0.014, 0.06, height - 0.35), S.gold, bevel=0)
    box('passerelle', (0, 0.1, B + 2.75), (0.8, 1.0, 0.35), S.gold, bevel=0.02)
    portal(S, clair, y_face=-1.3, W=1.5, H=1.45, w=0.85, h=1.05, D=0.35)

    # Deux anneaux entrelacés : la rencontre
    cylinder('stèle', (2.3, -1.75, B + 0.15), 0.22, 0.3, brun)
    for angle in (30, -30):
        torus('anneau', (2.3, -1.75, B + 0.66), 0.3, 0.035, S.gold, rot=(math.radians(90), 0, math.radians(angle)))


# slug, numéro, couleur des battants (celle des portes du site, --panel dans PavillonDoor.css), modèle
PAVILLONS = [
    ('memoire', '01', '#804b14', pav_memoire),
    ('artisanat', '02', '#e6b25a', pav_artisanat),
    ('numerique', '03', '#3a1904', pav_numerique),
    ('musique', '04', '#761f18', pav_musique),
    ('agroalimentaire', '05', '#e9cf9f', pav_agroalimentaire),
    ('business', '06', '#b07827', pav_business),
]


# --- Scène, lumière, caméra ------------------------------------------------------------------


def setup_scene(opts):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = opts['samples']
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x = opts['size']
    scene.render.resolution_y = opts['size']
    scene.render.resolution_percentage = 100
    scene.render.use_persistent_data = True
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 86
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = -0.2
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass

    # Carte graphique si possible, processeur sinon
    scene.cycles.device = 'CPU'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
            try:
                prefs.compute_device_type = kind
            except TypeError:
                continue
            prefs.refresh_devices()
            devices = [d for d in prefs.devices if d.type == kind]
            if devices:
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = 'GPU'
                print(f'Rendu sur la carte graphique ({kind})')
                break
    except Exception as error:  # pas de carte compatible : on reste sur le processeur
        print('Carte graphique indisponible :', error)

    world = bpy.data.worlds.new('monde')
    world.use_nodes = True
    background = world.node_tree.nodes['Background']
    background.inputs['Color'].default_value = srgb('#f3e2c4')
    background.inputs['Strength'].default_value = 0.35
    scene.world = world

    common = use_collection('commun')
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    ground = bpy.context.active_object
    ground.name = 'ombre-au-sol'
    ground.is_shadow_catcher = True

    sun_data = bpy.data.lights.new('soleil', 'SUN')
    sun_data.energy = 4.0
    sun_data.angle = math.radians(6)
    sun_data.color = srgb('#fff0d6')[:3]
    sun = bpy.data.objects.new('soleil', sun_data)
    sun.rotation_euler = (math.radians(34), 0, math.radians(-38))
    common.objects.link(sun)

    light_target = bpy.data.objects.new('visée-lumière', None)
    light_target.location = (0, 0, 1.6)
    common.objects.link(light_target)
    fill_data = bpy.data.lights.new('appoint', 'AREA')
    fill_data.energy = 500
    fill_data.size = 5
    fill_data.color = srgb('#ffe6c2')[:3]
    fill = bpy.data.objects.new('appoint', fill_data)
    fill.location = (7, -3, 5)
    common.objects.link(fill)
    aim = fill.constraints.new('TRACK_TO')
    aim.target = light_target

    cam_data = bpy.data.cameras.new('caméra')
    cam_data.lens = 50
    cam_data.clip_start = 0.02
    camera = bpy.data.objects.new('caméra', cam_data)
    common.objects.link(camera)
    scene.camera = camera
    return scene, camera


def place_camera(camera):
    """Vue de trois quarts : la maison entière, porte fermée, centrée dans une image carrée."""
    position = Vector((7.1, -10.0, 4.6))
    target = Vector((0, 0, 1.5))
    camera.location = position
    camera.rotation_euler = (target - position).to_track_quat('-Z', 'Y').to_euler()


def main():
    opts = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene, camera = setup_scene(opts)
    S = Shared()

    doors = {}
    for slug, numero, leaf, build in PAVILLONS:
        if opts['only'] and slug not in opts['only']:
            continue
        use_collection(slug)
        DOOR.clear()
        DOOR.update(numero=numero, leaf=leaf)
        plinth(S)
        build(S)
        door_and_corridor(S)
        doors[slug] = dict(DOOR)

    # Le .blend garde tous les pavillons ; seul le premier est affiché à l'ouverture
    layers = bpy.context.view_layer.layer_collection.children
    for slug in list(doors)[1:]:
        layers[slug].hide_viewport = True
    place_camera(camera)
    if not opts['only']:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'pavillons.blend'))

    if not opts['render']:
        return
    os.makedirs(opts['out'], exist_ok=True)
    for slug in doors:
        for other in doors:
            bpy.data.collections[other].hide_render = other != slug
        scene.render.filepath = os.path.join(opts['out'], f'{slug}.webp')
        start = time.time()
        bpy.ops.render.render(write_still=True)
        print(f'{slug} : rendu en {time.time() - start:.0f} s -> {scene.render.filepath}')

# Importable sans rien construire (design/blender/penderie.py reprend ses outils)
if __name__ == '__main__':
    main()
