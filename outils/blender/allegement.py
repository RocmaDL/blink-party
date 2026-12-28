"""Allège un GLB, puis contrôle que rien ne manque : un modèle abîmé n’est pas écrit, et la fabrication s’arrête.

- Couleurs à un octet par composante, comme Godot les garde : Blender en écrit deux.
- Triangles enfouis dans une autre pièce ou plaqués au sol : retirés. Dans le doute, un triangle reste.
- Points soudés : même place, même normale, même contour, et une teinte que l’œil ne distingue pas. L’atelier calcule les creux
  face par face, donc chaque facette d’une surface lisse avait ses propres points.
- Contrôle : vingt vues, que le tri n’a pas utilisées (treize pour un objet posé), comparent rayon par rayon le modèle complet et le
  modèle allégé : silhouette, surface, teinte. Une facette manquante est remise et le contrôle reprend sous d’autres vues.
"""
import array
import json
import math
import os
import struct

from mathutils import Vector
from mathutils.bvhtree import BVHTree

ECART = 5           # sur 255 : écart de teinte toléré entre deux points soudés
ECART_VU = 12       # sur 255 : écart de teinte toléré au contrôle, là où les points soudés se mélangent
TOURS = 6           # contrôles au plus, chacun sous d’autres vues
SOUS_HORIZON = -0.34    # un objet posé ne se regarde pas de plus bas que 20° sous l’horizon
# Modèles dont on ne retire aucune facette, seulement soudés. Rien n’y manquait, mais une facette enfouie porte encore une ombre ou un
# trait de contour quand elle est tout près de la surface : l’image changeait de quelques pixels (relevé du 22/12/2026, douze angles).
ENTIERS = frozenset("""
    arrosoir blink case_blink case_boutique case_cadeau case_chaos case_citerne case_lunette case_serre
    case_vol_blink citerne conserve de lunette_tube navet objet_ancre objet_cle_navette objet_de_choisi objet_de_double
    objet_main_baladeuse paquet pie piece pion_anneau pion_caillou pion_comete pion_fusee pion_satellite pion_soleil pomme_vereuse
    pousse quai semis serre station tournesol tournesol_tete
""".split())
TAILLES = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}
NOMBRES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def lire(chemin):
    with open(chemin, "rb") as f:
        brut = f.read()
    n = struct.unpack_from("<I", brut, 12)[0]
    g, donnees = json.loads(brut[20:20 + n]), brut[28 + n:]
    return g, [donnees[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]] for v in g["bufferViews"]]


def ecrire(chemin, g, blocs):
    corps = bytearray()
    for vue, bloc in zip(g["bufferViews"], blocs):
        vue["byteOffset"], vue["byteLength"] = len(corps), len(bloc)
        corps += bloc + b"\0" * (-len(bloc) % 4)
    g["buffers"][0]["byteLength"] = len(corps)
    tete = json.dumps(g, separators=(",", ":"), ensure_ascii=False).encode()
    tete += b" " * (-len(tete) % 4)
    with open(chemin, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(tete) + len(corps)))
        f.write(struct.pack("<I4s", len(tete), b"JSON") + tete + struct.pack("<I4s", len(corps), b"BIN\0") + corps)


def couleurs_sur_un_octet(g, blocs):
    for maillage in g["meshes"]:
        for p in maillage["primitives"]:
            teinte = g["accessors"][p["attributes"]["COLOR_0"]]
            if teinte["componentType"] == 5123:
                blocs[teinte["bufferView"]] = bytes((m + 128) // 257 for m in array.array("H", blocs[teinte["bufferView"]]))
                teinte["componentType"] = 5121


def souder(g, blocs):
    """Chaque attribut doit avoir son bloc à lui, ce que Blender fait toujours."""
    avant = apres = 0
    for maillage in g["meshes"]:
        for p in maillage["primitives"]:
            acces = {k: g["accessors"][i] for k, i in p["attributes"].items()}
            champs = {}
            for k, a in acces.items():
                champs[k] = array.array(TAILLES[a["componentType"]], blocs[a["bufferView"]][a.get("byteOffset", 0):])
            total = acces["POSITION"]["count"]
            pos, nor, tei = champs["POSITION"], champs["NORMAL"], champs["COLOR_0"]
            autres = [(champs[k], NOMBRES[acces[k]["type"]]) for k in sorted(champs) if k.startswith("TEXCOORD")]
            groupes, nouveau, gardes = {}, [0] * total, []
            for i in range(total):
                cle = (tuple(round(v, 4) for v in pos[i * 3:i * 3 + 3]), tuple(round(v * 50) for v in nor[i * 3:i * 3 + 3]), tei[i * 4 + 3],
                       tuple(round(v, 3) for t, n in autres for v in t[i * n:i * n + n]))
                rgb = tei[i * 4:i * 4 + 3]
                for j in groupes.setdefault(cle, []):
                    if all(abs(rgb[k] - tei[gardes[j] * 4 + k]) <= ECART for k in range(3)):
                        nouveau[i] = j
                        break
                else:
                    nouveau[i] = len(gardes)
                    groupes[cle].append(len(gardes))
                    gardes.append(i)
            avant, apres = avant + total, apres + len(gardes)
            if len(gardes) == total:
                continue
            # la teinte d’un point soudé est la moyenne des siens : aucune facette ne prend le dessus
            somme, compte = [0] * (len(gardes) * 3), [0] * len(gardes)
            for i, j in enumerate(nouveau):
                compte[j] += 1
                for k in range(3):
                    somme[j * 3 + k] += tei[i * 4 + k]
            for k, a in acces.items():
                n, c = NOMBRES[a["type"]], champs[k]
                neuf = array.array(c.typecode, [v for i in gardes for v in c[i * n:i * n + n]])
                if k == "COLOR_0":
                    for j in range(len(gardes)):
                        for q in range(3):
                            neuf[j * 4 + q] = round(somme[j * 3 + q] / compte[j])
                blocs[a["bufferView"]] = neuf.tobytes()
                a["count"] = len(gardes)
            index = g["accessors"][p["indices"]]
            anciens = array.array(TAILLES[index["componentType"]], blocs[index["bufferView"]])
            blocs[index["bufferView"]] = array.array(anciens.typecode, [nouveau[i] for i in anciens]).tobytes()
    return avant, apres


class Relief:
    """Les triangles d’un GLB, prêts pour des rayons : `pose` si l’objet reste posé au sol (Godot : y vers le haut)."""

    def __init__(self, g, blocs, pose):
        self.pose = pose
        self.places, self.teintes, self.triangles, self.origine = [], [], [], []
        for m, maillage in enumerate(g["meshes"]):
            for n, p in enumerate(maillage["primitives"]):
                debut = len(self.places)
                a, t = (g["accessors"][p["attributes"][k]] for k in ("POSITION", "COLOR_0"))
                xyz = array.array("f", blocs[a["bufferView"]])
                self.places += [Vector(xyz[i * 3:i * 3 + 3]) for i in range(a["count"])]
                rgb = array.array(TAILLES[t["componentType"]], blocs[t["bufferView"]])
                k = 1 if t["componentType"] == 5121 else 257
                self.teintes += [[c / k for c in rgb[i * 4:i * 4 + 4]] for i in range(t["count"])]
                index = _index(g, blocs, p)
                for i in range(0, len(index), 3):
                    self.triangles.append(tuple(debut + j for j in index[i:i + 3]))
                    self.origine.append((m, n, i // 3))
        self.arbre = BVHTree.FromPolygons(self.places, self.triangles)
        self.centre = sum(self.places, Vector()) / len(self.places)
        self.rayon = max((v - self.centre).length for v in self.places) * 1.01
        self.bas = min(v.y for v in self.places)

    def directions(self, nombre, phase=0.0):
        """Réparties sur la sphère, moins celles d’où personne ne regarde."""
        res = []
        for i in range(nombre):
            y = 1.0 - 2.0 * (i + 0.5) / nombre
            if y > SOUS_HORIZON or not self.pose:
                r, a = math.sqrt(1.0 - y * y), phase + i * math.pi * (3.0 - math.sqrt(5.0))
                res.append(Vector((r * math.cos(a), y, r * math.sin(a))))
        return res

    def nappe(self, d, finesse):
        """Rayons parallèles, serrés, qui regardent tout l’objet depuis la direction `d`."""
        u = d.orthogonal().normalized()
        v = d.cross(u)
        pas = self.rayon / finesse
        for a in range(-finesse, finesse + 1):
            for b in range(-finesse, finesse + 1):
                if a * a + b * b <= finesse * finesse:
                    yield self.centre + d * self.rayon * 2 + u * (a * pas) + v * (b * pas)

    def teinte(self, t, point):
        a, b, c = (self.places[i] for i in self.triangles[t])
        ab, ac, ap = b - a, c - a, point - a
        d00, d01, d11, d20, d21 = ab.dot(ab), ab.dot(ac), ac.dot(ac), ap.dot(ab), ap.dot(ac)
        aire = d00 * d11 - d01 * d01
        if aire < 1e-14:
            return None
        y, z = (d11 * d20 - d01 * d21) / aire, (d00 * d21 - d01 * d20) / aire
        q = [self.teintes[i] for i in self.triangles[t]]
        return [q[0][k] * (1 - y - z) + q[1][k] * y + q[2][k] * z for k in range(3)]


def _index(g, blocs, p):
    a = g["accessors"][p["indices"]]
    return array.array(TAILLES[a["componentType"]], blocs[a["bufferView"]])


def visibles(relief):
    """Triangles que l’on peut voir. Deux regards, et un triangle vu par un seul des deux reste :
    - du dehors, des nappes de rayons balaient l’objet, et le premier triangle touché est visible ;
    - du dedans, un rayon part de points semés serré sur le triangle, bords compris : visible si un seul s’échappe."""
    vus = set()
    for d in relief.directions(48):
        for o in relief.nappe(d, 60):
            t = relief.arbre.ray_cast(o, -d)[2]
            if t is not None:
                vus.add(t)
    directions = relief.directions(160)
    pas = min(0.04, relief.rayon / 40)
    for t, (i, j, k) in enumerate(relief.triangles):
        if t in vus:
            continue
        p, u, v = relief.places[i], relief.places[j] - relief.places[i], relief.places[k] - relief.places[i]
        n = u.cross(v)
        if n.length < 1e-10:
            continue    # triangle écrasé par un biseau : rien à dessiner
        n.normalize()
        utiles = [d for d in directions if d.dot(n) > 0.02]
        parts = min(max(math.ceil(max(u.length, v.length, (u - v).length) / pas), 3), 40)
        # les bords d’abord : une pièce qui dépasse à peine ne montre que le bord de ses facettes
        grille = sorted(((a, b) for a in range(parts + 1) for b in range(parts + 1 - a)), key=lambda c: min(c[0], c[1], parts - c[0] - c[1]))
        for a, b in grille:
            o = p + u * (0.004 + 0.988 * a / parts) + v * (0.004 + 0.988 * b / parts) + n * 0.001
            au_sol = relief.pose and o.y < relief.bas + 0.01
            if any(not (au_sol and d.y < 0.0) and relief.arbre.ray_cast(o, d)[0] is None for d in utiles):
                vus.add(t)
                break
    return vus


def garder(g, blocs, relief, vus):
    """Ne laisse que les triangles `vus`, et les points dont ils se servent."""
    gardes = {}
    for t in sorted(vus):
        m, n, i = relief.origine[t]
        gardes.setdefault((m, n), []).append(i)
    for m, maillage in enumerate(g["meshes"]):
        for n, p in enumerate(maillage["primitives"]):
            index, a = _index(g, blocs, p), g["accessors"][p["indices"]]
            neuf = [j for i in gardes[(m, n)] for j in index[i * 3:i * 3 + 3]]
            utiles = sorted(set(neuf))
            place = {j: k for k, j in enumerate(utiles)}
            blocs[a["bufferView"]], a["count"] = array.array(index.typecode, [place[j] for j in neuf]).tobytes(), len(neuf)
            for q in (g["accessors"][i] for i in p["attributes"].values()):
                c, k = array.array(TAILLES[q["componentType"]], blocs[q["bufferView"]]), NOMBRES[q["type"]]
                blocs[q["bufferView"]] = array.array(c.typecode, [v for j in utiles for v in c[j * k:j * k + k]]).tobytes()
                q["count"] = len(utiles)
            a = g["accessors"][p["attributes"]["POSITION"]]
            xyz = array.array("f", blocs[a["bufferView"]])
            a["min"], a["max"] = [min(xyz[k::3]) for k in range(3)], [max(xyz[k::3]) for k in range(3)]


def _autre_surface(p, q):
    return (p is None) != (q is None) or (p is not None and (p - q).length > 0.002)


def controler(complet, leger, tour):
    """Compare les deux modèles rayon par rayon, sous des vues propres à chaque tour. Rend les triangles du modèle complet que le
    léger ne montre plus, le nombre de rayons en défaut (silhouette ou surface), ceux qui ont changé de teinte, et le total."""
    manquants, trous, teintes, rayons = set(), 0, 0, 0
    for d in complet.directions(20, 1.0 + tour * 0.7):
        u = d.orthogonal().normalized() * complet.rayon * 0.0004
        v = d.cross(u)
        for o in complet.nappe(d, 90 + tour * 7):
            p, _, t, _ = complet.arbre.ray_cast(o, -d)
            q, _, s, _ = leger.arbre.ray_cast(o, -d)
            if p is None and q is None:
                continue
            rayons += 1
            if _autre_surface(p, q):
                # un rayon pile sur une arête peut tomber d’un côté ou de l’autre : ses voisins, à moins d’un pixel, tranchent
                for e in (u, -u, v, -v):
                    p2, _, t2, _ = complet.arbre.ray_cast(o + e, -d)
                    if _autre_surface(p2, leger.arbre.ray_cast(o + e, -d)[0]):
                        trous += 1
                        manquants |= {i for i in (t, t2) if i is not None}
                        break
                continue
            a, b = complet.teinte(t, p), leger.teinte(s, q)
            teintes += a is not None and b is not None and max(abs(x - y) for x, y in zip(a, b)) > ECART_VU
    return manquants, trous, teintes, rayons


def alleger(source, chemin, pose, enfouis=True):
    """Écrit dans `chemin` le modèle `source` allégé. Rend (triangles, triangles retirés) ; s’arrête si le modèle est abîmé.
    Une facette qui manque au contrôle est remise, puis tout est contrôlé de nouveau sous d’autres vues : il faut un tour sans défaut."""
    g, blocs = lire(source)
    complet = Relief(g, blocs, pose)
    enfouis = enfouis and os.path.splitext(os.path.basename(chemin))[0] not in ENTIERS
    vus = visibles(complet) if enfouis else set(range(len(complet.triangles)))
    for tour in range(TOURS):
        g, blocs = lire(source)
        couleurs_sur_un_octet(g, blocs)
        garder(g, blocs, complet, vus)
        souder(g, blocs)
        manquants, trous, teintes, rayons = controler(complet, Relief(g, blocs, pose), tour)
        if trous == 0:
            break
        vus |= manquants
    if trous or teintes > rayons * 0.0005:
        raise SystemExit("[contrôle] %s ABÎMÉ par l’allègement : %d rayons sans la même surface, %d sans la même teinte, sur %d. Rien n’est écrit."
                         % (chemin, trous, teintes, rayons))
    ecrire(chemin, g, blocs)
    return len(vus), len(complet.triangles) - len(vus)
