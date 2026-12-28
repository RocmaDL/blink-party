"""Une scène entière en trois maillages : le sol sans contour, les objets, et les plantes que le vent balance. Cinq dessins.

Tout ce que Godot calculerait au chargement est écrit dans le fichier :
- les normales lissées du contour (`contour.gdshader` les lit dans CUSTOM0) : troisième et quatrième jeux de coordonnées ;
- le pied et l’amplitude du balancement (`vent.gdshaderinc`, `vent_par_sommet`) : premier et deuxième jeux, plantes seules ;
- les creux, calculés avec toute la scène : un arbre assombrit l’herbe à son pied.

Une scène filmée d’un seul point perd aussi les faces que ni la caméra, ni le contour, ni le soleil ne voient (`cadrer`).
"""
import math
import os

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from allegement import alleger, ecrire, lire
from atelier import Modele, _hemisphere, encoder

SOL, OBJET = 0, 1
CHAMP = (1.1 * math.tan(math.radians(15.0)) * 16 / 9, 1.1 * math.tan(math.radians(15.0)))    # `CHAMP_CAMERA`, avec 10 % de marge


class SceneFondue(Modele):
    """`Modele` qui en reçoit d’autres. Les positions de `poser` sont celles de Godot : x à droite, y en haut, z vers la caméra."""

    def __init__(self, nom):
        super().__init__(nom, sol=False)
        self.teintes = {}     # sommet -> couleur, quand elle varie d’un point à l’autre (le sol)
        self.vue = None       # (caméra, vers le soleil, débord du trait) : voir `cadrer`
        self.groupes = []     # par modèle posé : (premier sommet, fin, première face, fin, pied, amplitude, matière, bas, défauts)

    def poser(self, autre, position=(0, 0, 0), tourner=0.0, echelle=1.0, vent=0.0, matiere=OBJET, bas=0.80, controle=True, ciel=False):
        """Ajoute un modèle fini. `tourner` : degrés autour de la verticale. `vent` : amplitude du balancement.
        `ciel` : au loin, donc au sol (sans contour), sans dégradé, sans sillons et sans contrôle."""
        if ciel:
            matiere, bas, controle = SOL, 1.0, False
        x, y, z = position
        m = Matrix.Translation(Vector((x, -z, y))) @ Matrix.Rotation(math.radians(tourner), 4, "Z") @ Matrix.Diagonal((echelle, echelle, echelle, 1.0))
        s0, f0 = len(self.sommets), len(self.faces)
        self.sommets.extend(m @ v for v in autre.sommets)
        self.faces.extend([s0 + i for i in f] for f in autre.faces)
        self.couleurs.extend([(*c[:3], 0.0) for c in autre.couleurs] if ciel else autre.couleurs)
        self.aplats.extend((f0 + a, f0 + b) for a, b in autre.aplats)
        self.teintes.update((s0 + i, c) for i, c in getattr(autre, "teintes", {}).items())
        for nom, p in autre.ancres.items():
            self.ancres[nom] = tuple(m @ Vector(p))
        defauts = [f"{autre.nom} : {d}" for d in autre.controler()] if controle else []
        self.groupes.append((s0, len(self.sommets), f0, len(self.faces), (x, y, z), vent, matiere, bas, defauts))

    def controler(self):
        return [d for g in self.groupes for d in g[-1]]

    def cadrer(self, camera, soleil, debord=0.03):
        """La scène n’est filmée que d’ici : `camera` et `soleil` (direction vers lui) en repère de Godot, `debord` = largeur du
        trait en mètres. Déplacer la caméra ou le soleil dans Godot oblige à refabriquer le modèle."""
        self.vue = (Vector((camera[0], -camera[2], camera[1])), Vector((soleil[0], -soleil[2], soleil[1])).normalized(), debord)

    def _cadre(self, p):
        """Vrai si le point tombe dans l’écran : au loin, une moitié de planète peut être hors champ."""
        d = p - self.vue[0]
        axe = Vector((0.0, math.cos(math.radians(28.0)), -math.sin(math.radians(28.0))))    # `PLONGEE_CAMERA`
        haut = Vector((0.0, -axe.z, axe.y))
        z = d.dot(axe)
        return z > 0.0 and abs(d.x) < z * CHAMP[0] and abs(d.dot(haut)) < z * CHAMP[1]

    def _utile(self, f, n, arbre, lisses, matiere, ciel):
        """Vrai si un point de la face se voit, dépasse en trait de contour, ou arrête le soleil."""
        camera, soleil, debord = self.vue
        if ciel and not any(self._cadre(self.sommets[i]) for i in f):
            return False
        coins = [self.sommets[i] for i in f]
        centre = sum(coins, Vector()) / len(coins)
        lisse = sum((lisses[i] for i in f), Vector()) / len(f)
        cotes = max(2, min(12, math.ceil(max((p - centre).length for p in coins) / 0.10)))
        for i, p in enumerate(coins):
            q = coins[(i + 1) % len(coins)]
            for a in range(cotes + 1):
                bord = p.lerp(q, a / cotes)
                for b in range(cotes + 1):
                    ici = centre.lerp(bord, 0.99 * b / cotes)
                    vers = camera - ici
                    if n.dot(vers) > 0.0:
                        if arbre.ray_cast(ici + n * 0.004, vers.normalized(), vers.length)[0] is None:
                            return True
                    elif matiere == OBJET:
                        for d in (debord, debord * 2.0):
                            o = ici + lisse * d
                            if arbre.ray_cast(o, (camera - o).normalized(), vers.length)[0] is None:
                                return True
                    if not ciel and n.dot(soleil) > 0.0 and arbre.ray_cast(ici + n * 0.004, soleil, 40.0)[0] is None:
                        return True
        return False

    def fabriquer(self, occlusion=0.55, portee=0.9, rayons=32):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        me = bpy.data.meshes.new(self.nom)
        me.from_pydata([tuple(v) for v in self.sommets], [], self.faces)
        me.update()
        arbre = BVHTree.FromPolygons(self.sommets, self.faces)
        directions = _hemisphere(rayons)
        lisses = _normales_lissees(self.sommets, self.faces)
        n_coins = len(me.loops)
        couleurs = [1.0] * (n_coins * 4)
        jeux = [[0.0] * (n_coins * 2) for _ in range(4)]
        plats = [False] * len(self.faces)
        for a, b in self.aplats:
            for i in range(a, b):
                plats[i] = True
        matieres = [OBJET] * len(self.faces)
        balance = [False] * len(self.faces)
        garde = [True] * len(self.faces)
        for s0, s1, f0, f1, pied, vent, matiere, bas, _ in self.groupes:
            zs = [self.sommets[i].z for i in range(s0, s1)]
            z0, haut = min(zs), max(max(zs) - min(zs), 1e-6)
            for fi in range(f0, f1):
                f = me.polygons[fi]
                n = Vector(f.normal)
                matieres[fi] = matiere
                balance[fi] = vent > 0.0
                if self.vue is not None and not self._utile(self.faces[fi], n, arbre, lisses, matiere, bas >= 1.0 and pied[2] < -15.0):
                    garde[fi] = False
                    continue
                repere = n.to_track_quat("Z", "Y").to_matrix()
                dirs = [repere @ d for d in directions]
                for li in f.loop_indices:
                    si = me.loops[li].vertex_index
                    p = self.sommets[si]
                    o = p.lerp(Vector(f.center), 0.12) + n * 0.012
                    touches = 0.0
                    if not plats[fi]:
                        for d in dirs:
                            dist = arbre.ray_cast(o, d, portee)[3]
                            if dist is not None:
                                touches += 1.0 - dist / portee
                    ao = 1.0 - occlusion * min(touches / len(dirs) * 1.35, 1.0)
                    k = ao * (bas + (1.0 - bas) * min((p.z - z0) / haut * 1.4, 1.0))
                    c = self.teintes.get(si, self.couleurs[fi])
                    couleurs[li * 4] = encoder(c[0] * k)
                    couleurs[li * 4 + 1] = encoder(c[1] * (k * 0.97 + 0.03 * k * k))
                    couleurs[li * 4 + 2] = encoder(c[2] * (k * 0.85 + 0.15))
                    # objets : 0, pas de trait de contour ; sol : force des sillons
                    couleurs[li * 4 + 3] = 0.0 if plats[fi] else c[3]
                    # le glTF retourne la seconde coordonnée : on l’écrit déjà retournée
                    ln = lisses[si]
                    gx, gy, gz = ln.x, ln.z, -ln.y    # repère de Godot
                    for jeu, (u, v) in enumerate(((pied[0], pied[2]), (pied[1], vent), (gx, gy), (gz, 0.0))):
                        jeux[jeu][li * 2] = u
                        jeux[jeu][li * 2 + 1] = 1.0 - v
        for f in me.polygons:
            f.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(35.0))
        normales = [tuple(c.vector) for c in me.corner_normals]
        objets = []
        for nom, matiere, vent, emporte in (("sol", SOL, False, []), ("objet", OBJET, False, jeux[2:]), ("plante", OBJET, True, jeux)):
            faces = [i for i in range(len(self.faces)) if garde[i] and matieres[i] == matiere and balance[i] == vent]
            if self.vue is not None:    # le plus proche d’abord : la carte graphique ne colorie pas ce qui sera recouvert
                faces.sort(key=lambda i: int((me.polygons[i].center - self.vue[0]).length / 0.25))
            if faces:
                objets.append(self._partie(nom, me, faces, couleurs, emporte, normales))
        for nom, pos in self.ancres.items():
            vide = bpy.data.objects.new(nom, None)
            vide.location = pos
            bpy.context.scene.collection.objects.link(vide)
        tri = [sum(len(f) - 2 for f, k, g in zip(self.faces, matieres, garde) if k == mat and g) for mat in (SOL, OBJET)]
        print("[atelier] %s : %d triangles au sol, %d avec contour, %d modèles fondus, %d faces jamais vues retirées" % (
            self.nom, tri[0], tri[1], len(self.groupes), garde.count(False)))
        for g in sorted(self.groupes, key=lambda g: g[2] - g[3])[:12]:
            print("[atelier]    %5d faces en %s" % (g[3] - g[2], tuple(round(c, 1) for c in g[4])))
        return objets[0]

    @staticmethod
    def _partie(nom, me, faces, couleurs, jeux, normales):
        """Un maillage par matière : le sol n’emporte pas les normales du contour, qu’il n’a pas."""
        coins = [li for fi in faces for li in me.polygons[fi].loop_indices]
        numero, sommets = {}, []
        for li in coins:
            si = me.loops[li].vertex_index
            if si not in numero:
                numero[si] = len(sommets)
                sommets.append(tuple(me.vertices[si].co))
        partie = bpy.data.meshes.new(nom)
        partie.from_pydata(sommets, [], [[numero[i] for i in me.polygons[fi].vertices] for fi in faces])
        partie.update()
        attribut = partie.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="CORNER")
        attribut.data.foreach_set("color", [couleurs[li * 4 + k] for li in coins for k in range(4)])
        partie.color_attributes.active_color = attribut
        for i, jeu in enumerate(jeux):
            partie.uv_layers.new(name="Jeu%d" % i).data.foreach_set("uv", [jeu[li * 2 + k] for li in coins for k in range(2)])
        for f in partie.polygons:
            f.use_smooth = True
        partie.normals_split_custom_set([normales[li] for li in coins])
        mat = bpy.data.materials.new(nom)
        mat.use_nodes = True
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        partie.materials.append(mat)
        obj = bpy.data.objects.new(nom, partie)
        bpy.context.scene.collection.objects.link(obj)
        return obj

    def exporter(self, chemin):
        complet = os.path.join(bpy.app.tempdir, self.nom + ".glb")
        bpy.ops.export_scene.gltf(
            filepath=complet, export_format="GLB", export_yup=True, export_apply=True, export_texcoords=True,
            export_vertex_color="ACTIVE", export_animations=False, export_cameras=False, export_lights=False)
        _ranger_jeux(complet)
        alleger(complet, chemin, False, enfouis=False)


def _ranger_jeux(chemin):
    """Range chaque jeu de coordonnées à sa place : Blender les numérote à la suite, et sans le vent, les normales lissées
    tomberaient dans les jeux du vent."""
    g, blocs = lire(chemin)
    for maillage in g["meshes"]:
        if maillage["name"] == "objet":
            for p in maillage["primitives"]:
                a = p["attributes"]
                a["TEXCOORD_2"], a["TEXCOORD_3"] = a.pop("TEXCOORD_0"), a.pop("TEXCOORD_1")
    ecrire(chemin, g, blocs)


def _normales_lissees(sommets, faces):
    """Une normale par point, somme des faces qui s’y touchent (points soudés au millimètre), comme `OutilsMesh._lisser`."""
    numero, point = {}, []
    for v in sommets:
        cle = (round(v.x * 1000), round(v.y * 1000), round(v.z * 1000))
        point.append(numero.setdefault(cle, len(numero)))
    somme = [Vector((0, 0, 0)) for _ in numero]
    for f in faces:
        a = sommets[f[0]]
        n = Vector((0, 0, 0))
        for i in range(1, len(f) - 1):
            n += (sommets[f[i]] - a).cross(sommets[f[i + 1]] - a)
        for i in f:
            somme[point[i]] += n
    return [somme[i].normalized() if somme[i].length > 1e-12 else Vector((0, 0, 1)) for i in point]
