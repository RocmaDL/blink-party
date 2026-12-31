"""Atelier de modèles du plateau : formes low-poly biseautées, colorées par sommet, exportées en GLB.

Chaque modèle est un script de `modeles/` qui définit `construire() -> Modele`.
Tout se fait en mètres, dans le repère de Blender (Z vers le haut) ; l’export passe en Y vers le haut pour Godot :
x reste x, z devient y, et −y devient z (l’avant vu par la caméra).

La finition vient de trois choses, toutes écrites dans les couleurs de sommet, donc gratuites à l’affichage :
des arêtes biseautées, un dégradé du bas vers le haut, et une occlusion ambiante calculée par lancer de rayons.
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from allegement import alleger

# Couleurs de DESIGN.md. « blink » (#FFD23F) est réservé au Blink et à sa case, jamais au décor.
PALETTE = {
    "nuit": "0E1652", "releve": "1C2A86", "trait": "6D78C8", "lampe": "FFF3D6", "brume": "B9C2F0",
    "argent": "DCE3FF", "bleue": "3F86FF", "store": "FF6B4A", "boutique": "33D69F", "chaos": "FF6FD8",
    "lilas": "9670FF", "ciel": "7AB4FF", "feuille": "2FBF8C", "feuille_claire": "8CEBC2", "feuille_sombre": "1F9E78", "blink": "FFD23F", "violet": "9670FF", "ambre": "E9A35C", "terre": "C96F45", "braise": "B8563A",
    "petrole": "0C2B2E", "brume_port": "BFD8CF", "bois": "8A5A3C", "cuivre": "C9743A",    # Port-Brume
}


# Couleur du joueur : la pièce est blanche, et son opacité de sommet dit à Godot quelle teinte y mettre
# (`Astres.peindre`). Les autres pièces gardent leur couleur et une opacité de 1.
JOUEUR = {"joueur": 0.5, "joueur_clair": 0.25, "joueur_fonce": 0.75}


def lineaire(couleur):
    """Nom de la palette ou code hexadécimal, vers des composantes linéaires et un code de teinte (voir `JOUEUR`)."""
    if couleur in JOUEUR:
        return (1.0, 1.0, 1.0, JOUEUR[couleur])
    h = PALETTE.get(couleur, couleur)
    res = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        res.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*res, 1.0)


def encoder(v):
    """Linéaire vers sRGB. Le rendu Compatibility de Godot décode déjà les couleurs de sommet : sans cet
    encodage, elles seraient décodées deux fois, donc trop sombres et trop saturées (mesuré le 22/12/2026)."""
    v = min(max(v, 0.0), 1.0)
    return v * 12.92 if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055


class Modele:
    """Accumule des pièces (sommets, faces, couleur par face), puis fabrique un seul maillage."""

    def __init__(self, nom, sol=True):
        self.nom = nom
        self.sol = sol            # le sol compte dans l’occlusion (objet posé)
        self.pose = sol and not nom.startswith("pion_")    # posé pour de bon : rien ne se regarde par-dessous
        self.sommets = []
        self.faces = []
        self.couleurs = []
        self.pieces = []          # (premier sommet, fin, première face, fin) : une entrée par pièce
        self.aplats = []
        self.ancres = {}

    # ------------------------------------------------------------ formes

    def _ajouter(self, bm, couleur, m, biseau=0.0, segments=1, angle_min=25.0):
        if biseau > 0.0:
            bm.normal_update()  # sans quoi une face neuve n’a pas de normale, et aucune arête n’est trouvée
            aretes = [e for e in bm.edges if len(e.link_faces) == 2 and math.degrees(e.calc_face_angle(0.0)) > angle_min]
            bmesh.ops.bevel(bm, geom=aretes, offset=biseau, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        base, face0 = len(self.sommets), len(self.faces)
        bm.verts.index_update()
        for v in bm.verts:
            self.sommets.append(m @ v.co)
        inverse = m.determinant() < 0.0
        for f in bm.faces:
            idx = [base + v.index for v in f.verts]
            self.faces.append(idx[::-1] if inverse else idx)
            c = couleur(f.calc_center_median(), f.normal) if callable(couleur) else couleur
            self.couleurs.append(lineaire(c))
        self.pieces.append((base, len(self.sommets), face0, len(self.faces)))
        bm.free()

    def boite(self, taille, couleur, position=(0, 0, 0), rotation=(0, 0, 0), biseau=0.04, segments=1):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(taille), verts=bm.verts)
        self._ajouter(bm, couleur, _matrice(position, rotation), biseau, segments)

    def revolution(self, profil, couleur, position=(0, 0, 0), rotation=(0, 0, 0), cotes=20, biseau=0.0, segments=1, deformer=None):
        """Tourne un profil [(rayon, hauteur)…] autour de Z. Un rayon nul ferme la forme.
        `deformer` : fonction Vector -> Vector appliquée avant le placement (pour courber une tôle, par exemple)."""
        bm = bmesh.new()
        anneaux = []
        for r, z in profil:
            if r <= 1e-6:
                anneaux.append([bm.verts.new((0, 0, z))])
            else:
                anneaux.append([bm.verts.new((r * math.cos(math.tau * i / cotes), r * math.sin(math.tau * i / cotes), z)) for i in range(cotes)])
        for a, b in zip(anneaux, anneaux[1:]):
            for i in range(cotes):
                j = (i + 1) % cotes
                coins = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
                uniques = list(dict.fromkeys(coins))
                if len(uniques) >= 3:
                    bm.faces.new(uniques)
        if deformer is not None:
            for v in bm.verts:
                v.co = deformer(v.co)
        self._ajouter(bm, couleur, _matrice(position, rotation), biseau, segments)

    def tube(self, points, rayons, couleur, cotes=10):
        """Tube qui suit une ligne brisée ; `rayons` : un nombre, ou un par point."""
        pts = [Vector(p) for p in points]
        rs = [rayons] * len(pts) if isinstance(rayons, (int, float)) else list(rayons)
        bm = bmesh.new()
        anneaux = []
        normale = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if normale is None:
                normale = t.orthogonal().normalized()
            else:
                normale = (normale - t * normale.dot(t)).normalized()
            cote = t.cross(normale)
            anneaux.append([bm.verts.new(p + (normale * math.cos(math.tau * k / cotes) + cote * math.sin(math.tau * k / cotes)) * rs[i]) for k in range(cotes)])
        for a, b in zip(anneaux, anneaux[1:]):
            for k in range(cotes):
                bm.faces.new((a[k], a[(k + 1) % cotes], b[(k + 1) % cotes], b[k]))
        bm.faces.new(anneaux[0][::-1])
        bm.faces.new(anneaux[-1])
        self._ajouter(bm, couleur, Matrix.Identity(4))

    def plaque(self, contour, epaisseur, couleur, position=(0, 0, 0), rotation=(0, 0, 0), biseau=0.03, segments=1, echelle=(1, 1, 1)):
        """Contour fermé [(x, y)…] extrudé selon Z, centré sur son épaisseur."""
        bm = bmesh.new()
        bas = [bm.verts.new((x, y, -epaisseur / 2)) for x, y in contour]
        haut = [bm.verts.new((x, y, epaisseur / 2)) for x, y in contour]
        bm.faces.new(bas[::-1])
        bm.faces.new(haut)
        for i in range(len(contour)):
            j = (i + 1) % len(contour)
            bm.faces.new((bas[i], bas[j], haut[j], haut[i]))
        self._ajouter(bm, couleur, _matrice(position, rotation) @ Matrix.Diagonal((*echelle, 1.0)), biseau, segments)

    def texte(self, mot, hauteur, epaisseur, couleur, position=(0, 0, 0), rotation=(90, 0, 0), espace=1.0):
        """Lettres en relief, police du jeu, centrées sur `position`. Par défaut debout, face à la caméra."""
        police = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "polices", "Unbounded-800.ttf"), check_existing=True)
        courbe = bpy.data.curves.new("texte", "FONT")
        courbe.body, courbe.font, courbe.size = mot, police, 1.0
        courbe.align_x, courbe.align_y = "CENTER", "CENTER"
        courbe.resolution_u, courbe.extrude = 3, 0.5
        courbe.space_character = espace
        obj = bpy.data.objects.new("texte", courbe)
        bpy.context.scene.collection.objects.link(obj)
        me = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        ys = [v.co.y for v in bm.verts]
        k = hauteur / (max(ys) - min(ys))
        milieu = (max(ys) + min(ys)) / 2
        for v in bm.verts:
            v.co = Vector((v.co.x * k, (v.co.y - milieu) * k, v.co.z * epaisseur))
        bpy.data.objects.remove(obj)
        self._ajouter(bm, couleur, _matrice(position, rotation))
        self.aplats.append(self.pieces[-1][2:4])  # longs triangles fins : les creux peints y feraient des taches

    def nappe(self, grille, epaisseur, couleur):
        """Tôle ou tissu : `grille[i][j]` donne les points d’une surface courbe, épaissie selon sa normale."""
        ni, nj = len(grille), len(grille[0])
        g = [[Vector(p) for p in ligne] for ligne in grille]
        bm = bmesh.new()
        dessus, dessous = [], []
        for i in range(ni):
            la, lb = [], []
            for j in range(nj):
                du = g[min(i + 1, ni - 1)][j] - g[max(i - 1, 0)][j]
                dv = g[i][min(j + 1, nj - 1)] - g[i][max(j - 1, 0)]
                n = du.cross(dv)
                n = n.normalized() if n.length > 1e-9 else Vector((0, 0, 1))
                la.append(bm.verts.new(g[i][j] + n * epaisseur / 2))
                lb.append(bm.verts.new(g[i][j] - n * epaisseur / 2))
            dessus.append(la)
            dessous.append(lb)
        for i in range(ni - 1):
            for j in range(nj - 1):
                bm.faces.new((dessus[i][j], dessus[i + 1][j], dessus[i + 1][j + 1], dessus[i][j + 1]))
                bm.faces.new((dessous[i][j], dessous[i][j + 1], dessous[i + 1][j + 1], dessous[i + 1][j]))
        bord = [(i, 0) for i in range(ni)] + [(ni - 1, j) for j in range(1, nj)] + [(i, nj - 1) for i in range(ni - 2, -1, -1)] + [(0, j) for j in range(nj - 2, 0, -1)]
        for (a, b), (c, d) in zip(bord, bord[1:] + bord[:1]):
            bm.faces.new((dessus[a][b], dessous[a][b], dessous[c][d], dessus[c][d]))
        self._ajouter(bm, couleur, Matrix.Identity(4))

    def feuille(self, azimut, longueur, largeur, montee, retombee, couleur, base=(0, 0, 0), epaisseur=0.05, pli=0.30, n=5):
        """Feuille courbe : part de `base` vers `azimut` (degrés), monte de `montee` degrés puis retombe de `retombee`."""
        a = math.radians(azimut)
        r, z = 0.0, 0.0
        grille = []
        for i in range(n + 1):
            t = i / n
            w = largeur * math.sin(math.pi * (0.10 + 0.88 * t) ** 0.85)
            ligne = []
            for j in range(5):
                y = w * (j / 2 - 1)
                h = z + pli * abs(y)
                ligne.append((base[0] + r * math.cos(a) - y * math.sin(a), base[1] + r * math.sin(a) + y * math.cos(a), base[2] + h))
            grille.append(ligne)
            e = math.radians(montee - retombee * (t + 0.5 / n))
            r += longueur / n * math.cos(e)
            z += longueur / n * math.sin(e)
        self.nappe(grille, epaisseur, couleur)

    def boule(self, rayon, couleur, position, graine, bosses=0.10, cotes=11, etages=7, echelle=(1, 1, 1)):
        """Masse de feuillage ou rocher : sphère bosselée, toujours la même pour une même graine."""
        alea = random.Random(graine)
        ondes = [(Vector((alea.uniform(-1, 1), alea.uniform(-1, 1), alea.uniform(-1, 1))) * 3.2 / rayon, alea.uniform(0, math.tau)) for _ in range(4)]
        e = Vector(echelle)

        def bosseler(v):
            k = 1.0 + bosses * sum(math.sin(v.dot(d) + ph) for d, ph in ondes) / 2.0
            return Vector((v.x * e.x * k, v.y * e.y * k, v.z * e.z * k))

        profil = [(rayon * math.sin(math.pi * i / etages) if 0 < i < etages else 0.0, -rayon * math.cos(math.pi * i / etages)) for i in range(etages + 1)]
        self.revolution(profil, couleur, position, cotes=cotes, deformer=bosseler)

    def sphere(self, rayon, couleur, position=(0, 0, 0), cotes=14, etages=8, echelle=(1, 1, 1)):
        profil = [(rayon * math.sin(math.pi * i / etages) if 0 < i < etages else 0.0, -rayon * math.cos(math.pi * i / etages)) for i in range(etages + 1)]
        e = Vector(echelle)
        self.revolution(profil, couleur, position, cotes=cotes, deformer=lambda v: Vector((v.x * e.x, v.y * e.y, v.z * e.z)))

    def anneau(self, rayon, epaisseur, couleur, position=(0, 0, 0), rotation=(0, 0, 0), cotes=20, section=8):
        """Tore : anneau de rayon `rayon`, de section ronde de rayon `epaisseur`."""
        profil = [(rayon + epaisseur * math.cos(math.tau * i / section), epaisseur * math.sin(math.tau * i / section)) for i in range(section + 1)]
        self.revolution(profil, couleur, position, rotation, cotes=cotes)

    def pieds(self, n=3, rayon=1.0, haut=0.40, depart=0.72, couleur="trait", decalage=math.pi / 3):
        """Train d’atterrissage commun aux trois navettes."""
        for i in range(n):
            a = math.tau * i / n + decalage
            x, y = math.cos(a), math.sin(a)
            self.tube([(depart * x, depart * y, haut), (rayon * 0.98 * x, rayon * 0.98 * y, 0.06)], [0.09, 0.07], couleur, cotes=8)
            self.revolution([(0, 0), (0.15, 0), (0.17, 0.03), (0.13, 0.08), (0, 0.09)], couleur, position=(rayon * x, rayon * y, 0), cotes=10)

    def ancre(self, nom, position):
        """Point repère (nœud vide) que Godot retrouve par son nom."""
        self.ancres[nom] = position

    # ------------------------------------------------------------ finition et export

    def controler(self):
        """Défauts mécaniques : pièce flottante, retournée ou trouée, faces confondues entre deux pièces."""
        defauts = []
        arbres, boites, ouvertures = [], [], []
        for d, f, fd, ff in self.pieces:
            pts = self.sommets[d:f]
            faces = [[i - d for i in face] for face in self.faces[fd:ff]]
            arbres.append(BVHTree.FromPolygons(pts, faces, epsilon=0.004))
            boites.append(([min(p[k] for p in pts) for k in range(3)], [max(p[k] for p in pts) for k in range(3)]))
            bords = {}
            volume = 0.0
            for face in faces:
                for i, a in enumerate(face):
                    b = face[(i + 1) % len(face)]
                    bords[(min(a, b), max(a, b))] = bords.get((min(a, b), max(a, b)), 0) + 1
                for i in range(1, len(face) - 1):
                    volume += pts[face[0]].dot(pts[face[i]].cross(pts[face[i + 1]])) / 6.0
            libres = [(pts[a] + pts[b]) / 2 for (a, b), v in bords.items() if v != 2]
            ouvertures.append(libres)
            if not libres and volume < 0:
                defauts.append(f"pièce {len(arbres) - 1} retournée")
        n = len(arbres)
        for i, libres in enumerate(ouvertures):
            # un bord ouvert caché contre une autre pièce ne se voit pas : on ne garde que les vrais trous
            trous = [c for c in libres if all(j == i or arbres[j].find_nearest(c, 0.03)[0] is None for j in range(n))]
            if len(trous) > len(libres) * 0.25:
                defauts.append(f"pièce {i} ouverte vers {[round(k, 2) for k in trous[0]]}")
        liens = {i: set() for i in range(n)}
        z0 = min(b[0][2] for b in boites)
        for i in range(n):
            for j in range(i + 1, n):
                (a0, a1), (b0, b1) = boites[i], boites[j]
                if any(a0[k] > b1[k] + 0.004 or b0[k] > a1[k] + 0.004 for k in range(3)):
                    continue
                dedans = all(b0[k] <= a0[k] and a1[k] <= b1[k] for k in range(3)) or all(a0[k] <= b0[k] and b1[k] <= a1[k] for k in range(3))
                accole = any(arbres[b].find_nearest(c, 0.03)[0] is not None for a, b in ((i, j), (j, i)) for c in ouvertures[a])
                if dedans or accole or arbres[i].overlap(arbres[j]):
                    liens[i].add(j)
                    liens[j].add(i)
        vus = {i for i in range(n) if self.sol and boites[i][0][2] < z0 + 0.02} or {0}
        pile = list(vus)
        while pile:
            for j in liens[pile.pop()] - vus:
                vus.add(j)
                pile.append(j)
        for i in sorted(set(range(n)) - vus):
            c = [round((boites[i][0][k] + boites[i][1][k]) / 2, 2) for k in range(3)]
            defauts.append(f"pièce {i} flottante vers {c}")
        for i in range(n):
            d, f, fd, ff = self.pieces[i]
            for face in self.faces[fd:ff]:
                pts = [self.sommets[k] for k in face]
                c = sum(pts, Vector()) / len(pts)
                nf = (pts[1] - pts[0]).cross(pts[2] - pts[0])
                if nf.length < 1e-9:
                    continue
                confondues = [j for j in liens[i] if j > i and (r := arbres[j].find_nearest(c, 0.0015))[0] is not None and r[1].dot(nf.normalized()) > 0.999]
                if confondues:
                    defauts.append(f"pièces {i} et {confondues[0]} : faces confondues")
                    break
        return defauts

    def fabriquer(self, bas=0.72, occlusion=0.6, portee=0.9, rayons=40):
        """Fabrique l’objet Blender. `bas` : assombrissement au pied ; `occlusion` : force des creux."""
        bpy.ops.wm.read_factory_settings(use_empty=True)
        me = bpy.data.meshes.new(self.nom)
        me.from_pydata([tuple(v) for v in self.sommets], [], self.faces)
        me.update()
        arbre = BVHTree.FromPolygons(self.sommets, self.faces)
        zs = [v.z for v in self.sommets]
        z0, z1 = min(zs), max(zs)
        directions = _hemisphere(rayons)
        attribut = me.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="CORNER")
        valeurs = [1.0] * (len(me.loops) * 4)
        for f in me.polygons:
            n = Vector(f.normal)
            lisse = any(a <= f.index < b for a, b in self.aplats)
            repere = n.to_track_quat("Z", "Y").to_matrix()
            dirs = [repere @ d for d in directions]
            for li in f.loop_indices:
                p = self.sommets[me.loops[li].vertex_index]
                o = p.lerp(Vector(f.center), 0.12) + n * 0.012
                touches = 0.0
                for d in dirs:
                    _, _, _, dist = arbre.ray_cast(o, d, portee)
                    if dist is None and self.sol and d.z < -1e-4 and (z0 - o.z) / d.z < portee:
                        dist = (z0 - o.z) / d.z
                    if dist is not None:
                        touches += 1.0 - dist / portee
                ao = 1.0 if lisse else 1.0 - occlusion * min(touches / len(dirs) * 1.35, 1.0)
                t = (p.z - z0) / max(z1 - z0, 1e-6)
                k = ao * (bas + (1.0 - bas) * min(t * 1.4, 1.0))
                c = self.couleurs[f.index]
                # les creux tirent vers le bleu nuit plutôt que vers le gris
                valeurs[li * 4] = encoder(c[0] * k)
                valeurs[li * 4 + 1] = encoder(c[1] * (k * 0.97 + 0.03 * k * k))
                valeurs[li * 4 + 2] = encoder(c[2] * (k * 0.85 + 0.15))
                valeurs[li * 4 + 3] = 0.0 if lisse else c[3]  # 0 : pas de trait de contour (`contour.gdshader`)
        attribut.data.foreach_set("color", valeurs)
        me.color_attributes.active_color = attribut
        # arêtes vives au-delà de 35°, surfaces courbes lissées : l’ombrage toon tombe en bandes nettes
        for f in me.polygons:
            f.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(35.0))
        # base blanche : la couleur vient des sommets (le gris par défaut de Blender assombrirait tout)
        mat = bpy.data.materials.new("sommet")
        mat.use_nodes = True
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        me.materials.append(mat)
        obj = bpy.data.objects.new(self.nom, me)
        bpy.context.scene.collection.objects.link(obj)
        for nom, pos in self.ancres.items():
            vide = bpy.data.objects.new(nom, None)
            vide.location = pos
            bpy.context.scene.collection.objects.link(vide)
        self.hauteur = z1 - z0
        return obj

    def exporter(self, chemin):
        """Le modèle complet part d’abord dans un fichier de passage ; seul un allègement contrôlé est écrit (voir `allegement.py`)."""
        complet = os.path.join(bpy.app.tempdir, self.nom + ".glb")
        bpy.ops.export_scene.gltf(
            filepath=complet, export_format="GLB", export_yup=True, export_apply=True, export_texcoords=False,
            export_vertex_color="ACTIVE", export_animations=False, export_cameras=False, export_lights=False)
        triangles, retires = alleger(complet, chemin, self.pose)
        print("[atelier] %s : %d triangles (%d enfouis retirés), hauteur %.2f m" % (self.nom, triangles, retires, self.hauteur))


def _matrice(position, rotation):
    x, y, z = (math.radians(a) for a in rotation)
    return Matrix.Translation(Vector(position)) @ Matrix.Rotation(z, 4, "Z") @ Matrix.Rotation(y, 4, "Y") @ Matrix.Rotation(x, 4, "X")


def _hemisphere(n):
    """Directions réparties autour de +Z (spirale de Fibonacci), plus denses vers la normale."""
    res = []
    for i in range(n):
        z = math.sqrt(1.0 - (i + 0.5) / n)
        r = math.sqrt(1.0 - z * z)
        a = i * math.pi * (3.0 - math.sqrt(5.0))
        res.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    return res


def hasard(graine):
    """Générateur à graine fixe : un même script redonne toujours le même modèle."""
    return random.Random(graine)
