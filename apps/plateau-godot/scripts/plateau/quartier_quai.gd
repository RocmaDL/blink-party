class_name QuartierQuai
extends Quartier
## Ce que les quatre quartiers de Port-Brume ont en commun : l’échoppe sur son ponton, les lanternes le long du chemin, les pieux,
## les caisses. Le port est petit et sa carte ne change pas : chaque objet a sa place, donnée depuis une case, dans le repère de sa
## caméra. Un objet qui gênerait une case, un pion ou un autre objet n’est pas posé, et son nom rejoint `refuses`, que les essais
## veulent vide.

const ECHELLE_ECHOPPE: float = 0.88
## Emprise de l’échoppe (x vers la droite de la caméra, z vers elle, rayon), à l’échelle 1.
const EMPRISE_ECHOPPE: Array = [Vector3(-1.35, 0.1, 1.15), Vector3(0.0, 0.1, 1.25), Vector3(1.25, 0.1, 1.15)]
const HAUT_ECHOPPE: float = 4.5
## La bâche couvre l’auvent, le toit et la lanterne ; l’enseigne reste dehors, exprès. Une toile assez haute pour la cheminée cacherait
## l’enseigne : la cheminée a donc son capuchon à elle. À l’échelle du plateau (voir `Attractions.BACHES`).
const BACHE_ECHOPPE: Array = [Vector3(0, 0, 0.15), Vector2(2.39, 1.68), 3.5]
const CAPUCHON: Array = [Vector3(1.11, 2.90, -0.88), Vector2(0.36, 0.33), 0.92]
## Du chemin à une lanterne, sur le bord du ponton ; aux pieux, contre lui (m).
const ECART_LANTERNE: float = 1.24
const ECART_PIEUX: float = 2.02

const BOIS: Color = Color("8A5A3C")
const BOIS_CLAIR: Color = Color("9C6A48")
const BOIS_SOMBRE: Color = Color("6A4630")
const CUIVRE: Color = Color("C9743A")
const TOILE: Color = Color("2B7A75")
const TOILE_CLAIRE: Color = Color("3A928A")
const CORDE: Color = Color("DCC19A")
const PALE: Color = Color("C7A57A")      # planches neuves des caisses
const LAMPE: Color = Color("FFF3D6")

var port: TerrainPort
var refuses: PackedStringArray = PackedStringArray()


func preparer(q: String, d: DonneesPlateau, t: Terrain, o: Occupation) -> void:
	port = t as TerrainPort
	await super.preparer(q, d, t, o)


func toile_bache() -> Color:
	return TOILE


# ---------------------------------------------------------------- lieux

## Le point à droite (x) et devant (z, vers la caméra) de la case.
func pres(cid: String, x: float, z: float) -> Vector2:
	return port.devant(cid, Vector2(x, z))


## Sur le chemin de `a` à `b`, à la fraction `part`, écarté de `ecart` mètres : positif du côté du large, négatif du côté de la caméra.
func bord(a: String, b: String, part: float, ecart: float) -> Vector2:
	var pa: Vector3 = donnees.position_case(a)
	var pb: Vector3 = donnees.position_case(b)
	var de: Vector2 = Vector2(pa.x, pa.z)
	var vers: Vector2 = Vector2(pb.x, pb.z)
	var cote: Vector2 = (vers - de).normalized().orthogonal()
	var angle: float = deg_to_rad(donnees.angle(a))
	if cote.dot(Vector2(sin(angle), cos(angle))) > 0.05:    # un chemin qui s’éloigne de la caméra : la droite de la marche, vers le large
		cote = -cote
	return de.lerp(vers, part) + cote * ecart


# ---------------------------------------------------------------- pose

## Pose `n` en `p`, tourné de `rot` degrés (repère du plateau). `emprise` : disques [x, z, rayon] dans le repère de l’objet, à
## l’échelle 1. `haut` : son sommet. `y` : son pied, sinon le sol le plus bas sous lui. Renvoie `n`, ou null s’il gêne.
func poser(nom_objet: String, n: Node3D, p: Vector2, rot: float, emprise: Array, haut: float, echelle: float = 1.0, y: float = INF) -> Node3D:
	await Tranches.ceder(self)
	var t: Basis = Basis(Vector3.UP, deg_to_rad(rot))
	var disques: Array[Vector3] = []
	var bas: float = INF
	for e: Vector3 in emprise:
		var q: Vector3 = t * Vector3(e.x, 0.0, e.y) * echelle
		var c: Vector2 = p + Vector2(q.x, q.z)
		disques.append(Vector3(c.x, c.y, e.z * echelle))
		bas = minf(bas, terrain.hauteur_sol(c.x, c.y))
	var pied: float = bas if y == INF else y
	for c: Vector3 in disques:
		var ici: Vector2 = Vector2(c.x, c.y)
		var gene: String = ""
		if y == INF and not _porte(ici):
			gene = "dans le vide"
		elif terrain.distance_chemin(ici) < c.z + 0.55 and ici == Vector2(disques[0].x, disques[0].y):
			gene = "sur le chemin"
		elif occupation.touche(ici, c.z * 0.9):
			gene = "touche un objet"
		elif haut > 0.4 and occupation.masque(ici, c.z, pied + haut * echelle):
			gene = "cache une case"
		else:
			for cid: String in donnees.ordre_ids:
				var k: Vector3 = donnees.position_case(cid)
				if Vector2(k.x, k.z).distance_to(ici) < c.z + 1.12:
					gene = "trop près de %s" % cid
		if gene != "":
			refuses.append("%s en (%.1f ; %.1f) %s" % [nom_objet, p.x, p.y, gene])
			n.free()
			return null
	n.position = Vector3(p.x, pied, p.y)
	n.rotation_degrees.y = rot
	n.scale = Vector3.ONE * echelle
	add_child(n)
	for c: Vector3 in disques:
		occupation.occuper(Vector2(c.x, c.y), c.z)
	return n


## Vrai si le sol porte en `p` et tout autour. À la jointure de deux travées, `sdf` vaut 0 : on regarde donc à côté.
func _porte(p: Vector2) -> bool:
	for d: Vector2 in [Vector2(0.11, 0.04), Vector2(-0.11, 0.04), Vector2(0.04, 0.11), Vector2(-0.04, -0.11)]:
		if terrain.sdf(p + d) > 0.0:
			return false
	return true


## Un modèle Blender du port, habillé du matériau commun : il sera fondu avec le reste.
func port_modele(fichier: String) -> Node3D:
	var m: Node3D = OutilsMesh.modele(MODELES + fichier + ".glb", true, EPAISSEUR_TRAIT)
	for mi: Node in m.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).material_override = matiere(true)
	return m


## Angle (degrés) qui tourne l’avant +X d’un modèle vers `dir`.
static func vers_x(dir: Vector2) -> float:
	return rad_to_deg(atan2(-dir.y, dir.x))


## Angle (degrés) qui tourne l’avant +Z d’un modèle vers `dir`.
static func vers_z(dir: Vector2) -> float:
	return rad_to_deg(atan2(dir.x, dir.y))


## Lanterne sur pied, le bras tendu vers `vise`, et son halo.
func lanterne(p: Vector2, vise: Vector2, echelle: float = 1.0) -> void:
	if not _porte(p):
		refuses.append("lanterne en (%.1f ; %.1f) dans le vide" % [p.x, p.y])
		return
	# seul son pied demande un sol : la lampe peut pendre au-dessus des nuages
	var n: Node3D = await poser("lanterne", port_modele("port_lanterne"), p, vers_x((vise - p).normalized()), [Vector3(0, 0, 0.26), Vector3(0.42, 0, 0.24)], 2.8, echelle, terrain.hauteur_sol(p.x, p.y))
	if n != null:
		port.eclairer(n.transform * Vector3(0.42, 1.82, 0))


## Lanterne au bord du chemin, entre deux cases, du côté du large. Son bras surplombe le chemin, ou les nuages si la lampe devait
## passer devant une case.
func lanterne_au_bord(a: String, b: String, part: float = 0.5) -> void:
	var p: Vector2 = bord(a, b, part, ECART_LANTERNE)
	var chemin: Vector2 = bord(a, b, part, 0.0)
	var lampe: Vector2 = p + (chemin - p).normalized() * 0.42
	var dedans: bool = not occupation.masque(lampe, 0.24, terrain.hauteur_sol(p.x, p.y) + 2.8)
	await lanterne(p, chemin if dedans else p * 2.0 - chemin)


## Une caisse tombée du navire, qui flotte de biais dans les nuages : elle ne se pose qu’en pleine mer.
func caisse_perdue(p: Vector2, echelle: float, rot: float, teinte: Color = BOIS_CLAIR) -> void:
	if terrain.sdf(p) < 0.75 * echelle:
		refuses.append("caisse perdue en (%.1f ; %.1f) contre un rocher" % [p.x, p.y])
		return
	var m: MeshInstance3D = piece(caisse(teinte))
	m.position = Vector3(p.x, TerrainPort.MER - 0.30 * echelle, p.y)
	m.rotation_degrees = Vector3(14.0, rot, -11.0)
	m.scale = Vector3.ONE * echelle
	add_child(m)


## Pieux plantés contre le ponton : ils disent ce qui le porte au-dessus des nuages. `cote` : 1 au large, −1 devant la caméra.
func pieux(a: String, b: String, part: float, cote: float) -> void:
	var p: Vector2 = bord(a, b, part, ECART_PIEUX * cote)
	var chemin: Vector2 = bord(a, b, part, 0.0)
	await pieux_en(p, terrain.hauteur_sol(chemin.x, chemin.y), hasard(0, 360))


func pieux_en(p: Vector2, dessus: float, rot: float) -> void:
	if port.sdf_bois(p) < 0.2:
		refuses.append("pieux en (%.1f ; %.1f) sur un ponton" % [p.x, p.y])
		return
	# plus le ponton est haut, plus le faisceau est long
	var echelle: float = clampf((dessus - TerrainPort.MER) / 2.9, 1.0, 1.3)
	await poser("pieux", port_modele("port_pieux"), p, rot, [Vector3(0, 0, 0.42)], 0.95, echelle, dessus)


## Guirlande de lanternes entre deux poteaux, son milieu en `p`, face à `vise`.
func guirlande(p: Vector2, vise: Vector2, echelle: float = 1.0) -> void:
	var emprise: Array = [Vector3(-3.05, 0, 0.32), Vector3(3.05, 0, 0.32), Vector3(-1.5, 0, 0.2), Vector3(0, 0, 0.2), Vector3(1.5, 0, 0.2)]
	var n: Node3D = await poser("guirlande", port_modele("port_guirlande"), p, vers_z((vise - p).normalized()), emprise, 3.4, echelle)
	if n == null:
		return
	for i: int in range(5):
		port.eclairer(n.transform * Vector3(i - 2.0, 1.95 + 0.07 * absf(i - 2.0), 0))


# ---------------------------------------------------------------- objets du port

## Caisse de contrebande : planches et cornières de cuivre.
static func caisse(teinte: Color = BOIS_CLAIR) -> ArrayMesh:
	return Formes.fabriquer("port_caisse" + teinte.to_html(false), func(f: RefCounted) -> void:
		f.boite(Vector3(0.92, 0.80, 0.92), teinte, Formes.a(Vector3(0, 0.42, 0)), 0.03)
		for y: float in [0.09, 0.75]:
			f.boite(Vector3(1.0, 0.14, 1.0), teinte.darkened(0.18), Formes.a(Vector3(0, y, 0)), 0.03)
		for x: float in [-0.46, 0.46]:
			for z: float in [-0.46, 0.46]:
				f.boite(Vector3(0.14, 0.86, 0.14), CUIVRE, Formes.a(Vector3(x, 0.42, z)), 0.02), 0.72)


## Tas de caisses sous une bâche tendue : une silhouette à pans coupés, deux tours de corde.
static func ballot() -> ArrayMesh:
	return Formes.fabriquer("port_ballot", func(f: RefCounted) -> void:
		f.boite(Vector3(1.9, 0.22, 1.35), BOIS_SOMBRE, Formes.a(Vector3(0, 0.11, 0)), 0.03)
		f.boite(Vector3(1.78, 1.0, 1.24), TOILE, Formes.a(Vector3(0, 0.70, 0)), 0.26)
		f.boite(Vector3(0.95, 0.42, 0.95), TOILE_CLAIRE, Formes.a(Vector3(-0.22, 1.28, 0), Vector3(0, 12, 0)), 0.16)
		for x: float in [-0.52, 0.46]:
			f.boite(Vector3(0.09, 1.06, 1.30), CORDE, Formes.a(Vector3(x, 0.71, 0)), 0.03)
		f.boite(Vector3(1.84, 0.09, 1.30), CORDE, Formes.a(Vector3(0, 0.62, 0)), 0.03), 0.70)


static func baril() -> ArrayMesh:
	return Formes.fabriquer("port_baril", func(f: RefCounted) -> void:
		f.revolution([Vector2(0, 0), Vector2(0.34, 0), Vector2(0.44, 0.45), Vector2(0.34, 0.92), Vector2(0.29, 0.92), Vector2(0.28, 0.86), Vector2(0, 0.86)], BOIS, Transform3D.IDENTITY, 9)
		for y: float in [0.16, 0.70]:
			f.revolution([Vector2(0.36, y), Vector2(0.45, y), Vector2(0.45, y + 0.12), Vector2(0.36, y + 0.12)], CUIVRE, Transform3D.IDENTITY, 9), 0.72)


## Mât de quai : on repère de loin d’où part une navette. Un fût, une vergue, un fanion à pointe, un fanal de cuivre.
static func mat() -> ArrayMesh:
	return Formes.fabriquer("port_mat", func(f: RefCounted) -> void:
		f.boite(Vector3(0.62, 0.34, 0.62), BOIS_SOMBRE, Formes.a(Vector3(0, 0.17, 0)), 0.04)
		f.revolution([Vector2(0.15, 0.3), Vector2(0.11, 5.3), Vector2(0, 5.3)], BOIS, Transform3D.IDENTITY, 7)
		f.revolution([Vector2(0, 5.25), Vector2(0.22, 5.25), Vector2(0.22, 5.38), Vector2(0, 5.62)], CUIVRE, Transform3D.IDENTITY, 7)
		f.boite(Vector3(0.10, 0.10, 0.10), CUIVRE, Formes.a(Vector3(0, 3.55, 0)), 0.01)
		f.plaque(PackedVector2Array([Vector2(0.10, 3.75), Vector2(2.0, 4.02), Vector2(1.55, 4.40), Vector2(2.0, 4.78), Vector2(0.10, 5.05)]), -0.05, 0.05, TOILE_CLAIRE, TOILE)
		f.plaque(PackedVector2Array([Vector2(0.55, 4.40), Vector2(0.80, 4.15), Vector2(1.05, 4.40), Vector2(0.80, 4.65)]), -0.07, 0.07, LAMPE, LAMPE), 0.85)


func objet(nom_objet: String, maillage: ArrayMesh, p: Vector2, rot: float, r: float, haut: float, echelle: float = 1.0, y: float = INF) -> Node3D:
	return await poser(nom_objet, piece(maillage), p, rot, [Vector3(0, 0, r)], haut, echelle, y)


# ---------------------------------------------------------------- le quai de la navette

## Autour du quai du quartier : deux lanternes aux coins du large et le mât au fanion. L’embarquement reste dégagé. `cotes` : où
## planter des pieux.
func garnir_quai(cotes: Array = [-1.0, 1.0]) -> void:
	for q: Dictionary in donnees.quais:
		if str(q["id"]) != nom:
			continue
		var c: Vector2 = Vector2(float(q["x"]), float(q["y"]))
		var vise: Vector2 = Vector2.ZERO
		for role: String in ["depart", "arrivee"]:
			var k: Vector3 = donnees.position_case(str((q[role] as Dictionary)["case"]))
			vise += Vector2(k.x, k.z) * 0.5
		var u: Vector2 = (vise - c).normalized()
		var t: Vector2 = u.orthogonal()
		for cote: float in [-1.0, 1.0]:
			await lanterne(c + t * 2.75 * cote - u * 1.9, c - u * 1.9)
		var pied: Vector2 = c - u * 2.35
		await objet("mât", mat(), pied, vers_x(t), 0.35, 5.6)
		for cote: float in cotes:
			await pieux_en(c + t * 3.62 * cote - u * 0.4, port.hauteur_sol(c.x, c.y), hasard(0, 360))


# ---------------------------------------------------------------- places imposées

## L’échoppe de chaque case « boutique », sur son ponton. Même nom de nœud que les Stations des autres plateaux.
func _stations() -> void:
	for cid: String in _cases_q:
		if donnees.type_case(cid) != "boutique":
			continue
		yaw_camera = donnees.angle(cid)
		var p: Vector2 = pres(cid, 0.0, -4.25)
		var n: Node3D = await poser("échoppe", port_modele("port_echoppe"), p, yaw_camera, EMPRISE_ECHOPPE, HAUT_ECHOPPE, ECHELLE_ECHOPPE)
		if n == null:
			push_warning("Pas de place pour l’échoppe de %s : %s" % [cid, refuses[-1]])
			continue
		n.name = "Station_%s" % cid
		stations.append(p)
		port.eclairer(n.transform * Vector3(1.98, 1.68, 1.10))
		bachable("boutique", n, CAPUCHON)    # il s’envole le premier, sinon la grande toile passerait au travers
		bachable("boutique", n, BACHE_ECHOPPE)
