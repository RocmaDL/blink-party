class_name QuartierJardin
extends Quartier
## Ce que partagent les quartiers du petit Potager (`potager`, 30 cases). Ici, on plante : chaque case où une Graine peut pousser a
## son lit de terre, et les deux Serres sont les plus grandes bâtisses du tour, chacune sur sa terrasse, une pousse géante sur le toit.
##
## La composition est écrite à la main, au bord de chaque case (`au_bord`), au lieu d’être tirée au sort : une place prise envoie
## l’objet sur la plus proche qui convient (`coin`). Ni citrouille ni navet ici : une boule côtelée ou lilas se
## prendrait pour une Pousse mûre, donc pour un péage. Pas de vert citron non plus sur les plants : c’est la couleur d’un joueur.

const TERRE_RICHE: Color = Color("A5583F")
const HERBE_TENDRE: Color = Color("C8F290")    # couleur de la case Serre, réservée à la pousse de son toit
const ROSE: Color = Color("FF9FC4")
## Le bac de terre d’une Pousse : rayon, et place gardée autour (m).
const RAYON_LIT: float = 0.52
const PLACE_LIT: float = 0.75
const ECHELLE_SERRE: float = 1.12
## Le modèle dans son ancre (`SceneAttraction` pose le joueur à gauche, `MomentsAttractions` fait partir la Graine de la table).
const DECALE_SERRE: Vector3 = Vector3(0.35, 0.10, -0.40)
const TABLE_SEMIS: Vector3 = Vector3(1.50, 0.10, 1.55)
## Où se tient le client de la Serre d’une case, quand la place habituelle, à gauche, ne va pas (`SceneAttraction.PLACES`). En P12, la
## caméra regarde par-dessus P11 : le Blink qui s’y pose passait devant lui.
const CLIENTS: Dictionary = {"P12": Vector2(2.9, 0.6)}
const DEMI_TERRASSE: Vector2 = TerrainPotager.DEMI_TERRASSE
const EMPRISE_SERRE: Array = [Vector3(-1.4, -0.35, 1.45), Vector3(0.35, -0.35, 1.6), Vector3(1.6, -0.35, 1.5)]
const HAUT_SERRE: float = 3.9    # la pousse du toit comprise
## La terrasse va presque jusqu’au bord de l’île, que son terrain avance exprès : au contrôle, l’emprise perd cette marge (m).
const JEU_DU_BORD: float = 0.25


func _attractions() -> void:
	poser_lits(self, _cases_q)
	for cid: String in _cases_q:
		if donnees.type_case(cid) == "serre":
			await _grande_serre(cid)
	for id: String in Attractions.CASES:
		for cid: String in _cases_q:
			if id != "serre" and donnees.type_case(cid) == str(Attractions.CASES[id]):
				await _attraction(id, cid)


# ---------------------------------------------------------------- planter

## Un bac de terre à la place exacte de chaque Pousse, gardé libre : le plateau montre d’avance où l’on peut planter.
static func poser_lits(q: Quartier, cases: Array[String]) -> void:
	var reperes: Pousses = Pousses.new()
	reperes.construire(q.donnees, q.terrain, q.donnees.angle)
	for cid: String in cases:
		if not q.donnees.type_case(cid) in ["bleue", "rouge"]:
			continue
		var p: Vector3 = reperes.place(cid)
		var n: MeshInstance3D = piece(_lit(), true)
		n.name = "Lit_%s" % cid
		n.position = p
		q.add_child(n)
		q.occupation.occuper(Vector2(p.x, p.z), PLACE_LIT)
	reperes.free()


## Un bac rond : un cerclage de bois et de la terre retournée, creusée au milieu pour la Graine.
static func _lit() -> ArrayMesh:
	return Formes.fabriquer("lit", func(f: RefCounted) -> void:
		f.revolution([Vector2(RAYON_LIT, -0.35), Vector2(RAYON_LIT + 0.02, 0.10), Vector2(RAYON_LIT - 0.03, 0.15), Vector2(RAYON_LIT - 0.10, 0.14), Vector2(RAYON_LIT - 0.12, 0.05)], Formes.AMBRE.darkened(0.08), Transform3D.IDENTITY, 14)
		f.revolution([Vector2(RAYON_LIT - 0.10, 0.06), Vector2(0.27, 0.12), Vector2(0.15, 0.11), Vector2(0.10, 0.04), Vector2(0, 0.03)], TERRE_RICHE, Transform3D.IDENTITY, 14), 0.92)


# ---------------------------------------------------------------- la Serre

## La Serre sur sa terrasse claire, face à la caméra de sa case. Même ancre et mêmes repères que `Attractions.garnir`, en plus grand.
func _grande_serre(cid: String) -> void:
	yaw_camera = donnees.angle(cid)
	var p: Vector2 = TerrainPotager.place_serre(donnees, cid)
	if not tient(p, EMPRISE_SERRE.map(func(e: Vector3) -> Vector3: return e - Vector3(0, 0, JEU_DU_BORD)), HAUT_SERRE):
		push_warning("La Serre de %s gêne une case ou sort de l’île" % cid)
	await Tranches.ceder(self)
	var n: Node3D = Node3D.new()
	n.name = "Serre"
	n.position = Vector3(p.x, altitude(p, 2.4, 0.9), p.y)
	n.rotation_degrees.y = yaw_camera
	if CLIENTS.has(cid):
		n.set_meta(SceneAttraction.PLACE_JOUEUR, CLIENTS[cid])
	add_child(n)
	n.add_child(piece(_terrasse(), true))
	var batie: Node3D = Attractions.modele("serre", n)
	batie.scale = Vector3.ONE * ECHELLE_SERRE
	batie.position = DECALE_SERRE
	var table: Node3D = Attractions.modele("semis", n)
	table.scale = Vector3.ONE * 0.92
	table.position = TABLE_SEMIS
	var pousse: MeshInstance3D = piece(_grande_pousse(), true)
	pousse.position = DECALE_SERRE + Vector3(0, 2.28 * ECHELLE_SERRE, 0)
	n.add_child(pousse)
	attractions["serre"] = n
	bachables.append({"cle": Evolution.ouverture_de("serre", donnees), "repere": n.transform, "demi": DEMI_TERRASSE, "haut": HAUT_SERRE})
	_scenes.append(p)
	for e: Vector3 in EMPRISE_SERRE:
		occupation.occuper(p + vers_plan(Vector2(e.x, e.y)), e.z)


static func _terrasse() -> ArrayMesh:
	return Formes.fabriquer("terrasse_serre", func(f: RefCounted) -> void:
		f.boite(Vector3(DEMI_TERRASSE.x * 2.0, 1.1, DEMI_TERRASSE.y * 2.0), Formes.LAMPE.darkened(0.04), Formes.a(Vector3(0.1, -0.45, -0.05)), 0.10), 0.9)


## Deux grandes feuilles et leur tige, visibles de tous les côtés : la pousse de la case Serre, en volume.
static func _grande_pousse() -> ArrayMesh:
	return Formes.fabriquer("grande_pousse", func(f: RefCounted) -> void:
		f.revolution([Vector2(0.30, -0.12), Vector2(0.32, 0.06), Vector2(0.17, 0.16), Vector2(0.11, 0.62), Vector2(0.09, 0.70)], Formes.FEUILLE_SOMBRE, Transform3D.IDENTITY, 9)
		for sens: float in [-1.0, 1.0]:
			_feuille(f, Vector3(0, 0.58, 0), sens, 1.05 if sens > 0.0 else 0.92, HERBE_TENDRE if sens > 0.0 else Formes.FEUILLE_CLAIRE), 1.0)


## Feuille ronde, pliée sur sa nervure, qui part de `pied` vers `sens` (x) en montant.
static func _feuille(f: RefCounted, pied: Vector3, sens: float, longueur: float, teinte: Color) -> void:
	var pas: int = 6
	var dos: Array[Vector3] = []
	var bords: Array = [[], []]
	for i: int in range(pas + 1):
		var u: float = float(i) / pas
		var axe: Vector3 = pied + Vector3(sens * longueur * u, longueur * (0.62 * u - 0.34 * u * u), 0)
		var large: float = longueur * 0.36 * sin(PI * pow(u, 0.72))
		dos.append(axe)
		for c: int in range(2):
			(bords[c] as Array).append(axe + Vector3(0, large * 0.34, large * (1.0 if c == 0 else -1.0)))
	var ventre: Vector3 = Vector3(0, -0.09 * longueur, 0)
	for i: int in range(pas):
		for c: int in range(2):
			var b: Array = bords[c]
			var centre: Vector3 = (dos[i] + dos[i + 1]) * 0.5 + Vector3(0, -0.05, 0)
			f._facette([dos[i], dos[i + 1], b[i + 1], b[i]], centre + Vector3(0, -0.4, 0), teinte if c == 0 else teinte.darkened(0.08))
			f._facette([dos[i] + ventre, dos[i + 1] + ventre, b[i + 1], b[i]], centre + Vector3(0, 0.6, 0), teinte.darkened(0.22))


# ---------------------------------------------------------------- composer

## Un point au bord de la case `cid`, vu de sa caméra : à `cote` mètres vers la droite, à `recul` mètres derrière elle.
func au_bord(cid: String, cote: float, recul: float) -> Vector2:
	yaw_camera = donnees.angle(cid)
	var c: Vector3 = donnees.position_case(cid)
	return Vector2(c.x, c.z) + vers_plan(Vector2(cote, -recul))


## La place qui convient la plus proche de `voulu`, à `portee` mètres au plus ; null si tout est pris. `yaw_camera` prend son angle.
func coin(voulu: Vector2, emprise: Array, haut: float, portee: float = 2.6) -> Variant:
	await Tranches.ceder(self)
	yaw_camera = angle_ici(voulu)
	if tient(voulu, emprise, haut):
		return voulu
	var choix: Variant = null
	var mieux: float = portee
	for liste: Array in occupation.places.values():
		for place: Array in liste:
			var p: Vector2 = place[0]
			var ecart: float = p.distance_to(voulu)
			if ecart < mieux and tient(p, emprise, haut):
				mieux = ecart
				choix = p
	return choix


## Un modèle au bord d’une case, ou au plus près. `rot` : degrés, par rapport à la caméra.
func planter_la(fichier: String, cid: String, cote: float, recul: float, echelle: float = 1.0, rot: float = 0.0) -> Node3D:
	var g: Vector2 = GABARITS.get(fichier, Vector2(0.8, 1.0)) * echelle
	var p: Variant = await coin(au_bord(cid, cote, recul), [Vector3(0, 0, g.x)], g.y)
	if p == null:
		return null
	return await modele(fichier, p, echelle, rot)


## Une forme au bord d’une case, ou au plus près.
func forme_la(maillage: Mesh, cid: String, cote: float, recul: float, r: float, haut: float, echelle: float = 1.0, rot: float = 0.0, vent: float = 0.0) -> MeshInstance3D:
	var p: Variant = await coin(au_bord(cid, cote, recul), [Vector3(0, 0, r * echelle)], haut * echelle)
	if p == null:
		return null
	return await forme(maillage, p, r, haut, echelle, rot, true, vent)


## Carré de jeunes plants à droite de la Serre de la case `cid` : trois rangs de semis sur leurs buttes.
func carre_de_semis(cid: String) -> void:
	yaw_camera = donnees.angle(cid)
	var emprise: Array = [Vector3(-0.75, 0, 1.15), Vector3(0.75, 0, 1.15)]
	var p: Variant = await coin(TerrainPotager.place_serre(donnees, cid) + vers_plan(Vector2(DEMI_TERRASSE.x + 2.3, 0.2)), emprise, 0.5)
	if p == null:
		return
	var pp: Vector2 = p
	for rang: int in range(3):
		var n: MeshInstance3D = piece(_rang_de_semis(rang), true)
		var c: Vector2 = pp + vers_plan(Vector2(0.18 * (rang % 2), -0.85 + 0.85 * rang))
		n.position = Vector3(c.x, altitude(c, 1.2, 0.5), c.y)
		n.rotation_degrees.y = yaw_camera
		add_child(n)
	for e: Vector3 in emprise:
		occupation.occuper(pp + vers_plan(Vector2(e.x, e.y)), e.z)


static func _rang_de_semis(rang: int) -> ArrayMesh:
	return Formes.fabriquer("rang_semis%d" % rang, func(f: RefCounted) -> void:
		f.boule(1.0, TERRE_RICHE, Vector3(0, -0.03, 0), Vector3(1.75, 0.20, 0.32), 0.02, 1.0 + rang, 16, 5)
		for i: int in range(5):
			var x: float = -1.12 + 0.56 * i
			var h: float = 0.36 + 0.08 * ((i + rang) % 3)
			for s: float in [-1.0, 1.0]:
				feuille(f, Vector3(x, 0.10, 0), Vector3(s, 0, 0.25).normalized(), h, 0.24, Formes.FEUILLE if (i + rang) % 2 else Formes.FEUILLE_CLAIRE), 0.9)


## Feuille charnue, fermée de partout : `Formes.brin` n’a pas de dessous, et de près on verrait le bleu nuit de son contour.
static func feuille(f: RefCounted, pied: Vector3, dir: Vector3, longueur: float, largeur: float, teinte: Color) -> void:
	var axe: Vector3 = (dir * 0.62 + Vector3(0, 0.80, 0)).normalized()
	var cote: Vector3 = dir.cross(Vector3.UP).normalized()
	var t: Transform3D = Transform3D(Basis(cote * largeur * 0.5, axe * longueur, cote.cross(axe) * largeur * 0.22), pied)
	f.revolution([Vector2(0.30, 0.0), Vector2(1.0, 0.48), Vector2(0.0, 1.0)], teinte, t, 6)


## Petites plantes basses au pied des objets, là où le quartier reste vide. Peu : le reste est du calme.
func _fleurir(nombre: int) -> void:
	var sortes: Array = [Formes.fleurs(Formes.LAMPE, Formes.AMBRE), Formes.touffe(), Formes.fleurs(Formes.LILAS, Formes.LAMPE)]
	for i: int in range(nombre):
		var p: Variant = await lieu([Vector3(0, 0, 0.8)], 0.6, 3.2, 1.4, 4.4)
		if p != null:
			await plantes(p, 0.9, 3, [sortes[i % 3], sortes[(i + 1) % 3]])
