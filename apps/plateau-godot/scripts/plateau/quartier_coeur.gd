class_name QuartierCoeur
extends QuartierClairiere
## La Clairière du petit Potager : la même pelouse, la même Citerne et le même Tournesol. À la place de la haie, des planches de
## culture en arc de cercle font le tour de la pelouse : vu de haut, le plateau est un jardin rond où tout pousse.

const RAYON_PLANCHES: float = 9.70
const DEMI_PLANCHE: float = 0.50
## Demi-angle d’une planche, et écart entre deux (radians).
const ARC: float = 0.128
const ALLEE: float = 0.034
const NB_PLANTS: int = 5
const NB_CULTURES: int = 4
## Le pavage autour de la Citerne : rien n’y pousse (m).
const RAYON_PAVAGE: float = 3.3


func _attractions() -> void:
	QuartierJardin.poser_lits(self, _cases_q)
	await super._attractions()
	await _planches()
	occupation.reserver(centre, RAYON_PAVAGE)


## Pas de haie ici : les planches, posées avant tout le reste, bordent déjà la pelouse.
func _haie() -> void:
	pass


func _planches() -> void:
	var pas: float = (ARC + ALLEE) * 2.0
	var nombre: int = floori(TAU / pas)
	pas = TAU / nombre
	for i: int in range(nombre):
		var a: float = pas * i - PI / 2.0
		var p: Vector2 = centre + Vector2.from_angle(a) * RAYON_PLANCHES
		var emprise: Array = []
		for k: float in [-1.0, 0.0, 1.0]:
			emprise.append([centre + Vector2.from_angle(a + k * ARC * 0.75) * RAYON_PLANCHES, 0.52])
		if not emprise.all(func(e: Array) -> bool: return tient(e[0], [Vector3(0, 0, e[1])], 0.5)):
			continue
		await Tranches.ceder(self)
		var n: MeshInstance3D = piece(_planche(i % NB_CULTURES), true)
		n.name = "Planche_%d" % i
		var bas: Vector3 = _pente(p, 0.9)
		n.position = Vector3(p.x, bas.y, p.y)
		# l’axe +X du modèle regarde vers le dehors ; il suit la pente du terrain
		n.quaternion = Quaternion(Vector3.UP, Vector3(-bas.x, 1.0, -bas.z).normalized()) * Quaternion(Vector3.UP, -a)
		add_child(n)
		for e: Array in emprise:
			occupation.occuper(e[0], e[1])


## Pente du sol autour de `p` (x, z) et hauteur à cet endroit (y).
func _pente(p: Vector2, r: float) -> Vector3:
	return Vector3((terrain.hauteur_maillage(p.x + r, p.y) - terrain.hauteur_maillage(p.x - r, p.y)) / (2.0 * r), terrain.hauteur_maillage(p.x, p.y),
			(terrain.hauteur_maillage(p.x, p.y + r) - terrain.hauteur_maillage(p.x, p.y - r)) / (2.0 * r))


## Une planche courbe et ses cinq plants : salades, carottes, fraisiers ou fleurs. Rien n’y dépasse 0,5 m.
static func _planche(culture: int) -> ArrayMesh:
	return Formes.fabriquer("planche%d" % culture, func(f: RefCounted) -> void:
		_talus(f)
		_semer(f, culture), 0.92)


static func _semer(f: RefCounted, culture: int) -> void:
	for i: int in range(NB_PLANTS):
		var a: float = lerpf(-ARC * 0.80, ARC * 0.80, float(i) / (NB_PLANTS - 1))
		var p: Vector3 = Vector3(cos(a) * RAYON_PLANCHES - RAYON_PLANCHES, 0.17, sin(a) * RAYON_PLANCHES)
		match culture:
			0:
				_salade(f, p, i)
			1:
				_carotte(f, p, i)
			2:
				_fraisier(f, p, i)
			3:
				_tulipe(f, p, i)


## La butte de terre, en arc : flancs penchés, dessus plat, et un pied qui descend sous la pente du terrain.
static func _talus(f: RefCounted) -> void:
	var pas: int = 7
	var profil: Array[Vector2] = [Vector2(-DEMI_PLANCHE, -0.35), Vector2(-DEMI_PLANCHE, 0.04), Vector2(-DEMI_PLANCHE * 0.72, 0.17), Vector2(DEMI_PLANCHE * 0.72, 0.17), Vector2(DEMI_PLANCHE, 0.04), Vector2(DEMI_PLANCHE, -0.35)]
	var tranches: Array = []
	for i: int in range(pas + 1):
		var a: float = lerpf(-ARC, ARC, float(i) / pas)
		var bout: float = 0.86 if i == 0 or i == pas else 1.0    # les bouts s’affinent
		var ligne: Array[Vector3] = []
		for q: Vector2 in profil:
			var r: float = RAYON_PLANCHES + q.x * bout
			ligne.append(Vector3(cos(a) * r - RAYON_PLANCHES, q.y, sin(a) * r))
		tranches.append(ligne)
	for i: int in range(pas):
		var milieu: Vector3 = ((tranches[i] as Array[Vector3])[0] + (tranches[i + 1] as Array[Vector3])[5]) * 0.5
		for k: int in range(profil.size() - 1):
			f._facette([tranches[i][k], tranches[i][k + 1], tranches[i + 1][k + 1], tranches[i + 1][k]], milieu, QuartierJardin.TERRE_RICHE if k == 2 else Formes.BRAISE)
	for bout: Array in [tranches[0], tranches[pas]]:
		var dedans: Vector3 = (tranches[pas / 2] as Array[Vector3])[2]
		f._facette([bout[0], bout[1], bout[2], bout[3], bout[4], bout[5]], dedans, Formes.BRAISE)


static func _salade(f: RefCounted, p: Vector3, i: int) -> void:
	f.boule(0.27, Formes.FEUILLE, p + Vector3(0, 0.05, 0), Vector3(1.0, 0.55, 1.0), 0.10, i * 1.7, 9, 5)
	f.boule(0.17, Formes.FEUILLE_CLAIRE, p + Vector3(0.02, 0.17, 0), Vector3(1.0, 0.70, 1.0), 0.10, i * 2.3, 8, 5)


static func _carotte(f: RefCounted, p: Vector3, i: int) -> void:
	f.revolution([Vector2(0.15, -0.05), Vector2(0.17, 0.06), Vector2(0.10, 0.13), Vector2(0, 0.14)], Formes.CORAIL, Formes.a(p), 8)
	for k: int in range(3):
		var a: float = TAU * k / 3.0 + i * 0.9
		QuartierJardin.feuille(f, p + Vector3(0, 0.08, 0), Vector3(cos(a), 0, sin(a)), 0.28, 0.12, Formes.FEUILLE if k % 2 else Formes.FEUILLE_CLAIRE)


static func _fraisier(f: RefCounted, p: Vector3, i: int) -> void:
	f.boule(0.25, Formes.FEUILLE_SOMBRE, p + Vector3(0, 0.05, 0), Vector3(1.0, 0.62, 1.0), 0.08, i * 1.3, 8, 5)
	for k: int in range(3):
		var a: float = TAU * k / 3.0 + i * 1.1
		f.boule(0.085, Formes.CORAIL, p + Vector3(cos(a) * 0.19, 0.13, sin(a) * 0.19), Vector3.ONE, 0.0, 0.0, 6, 4)


static func _tulipe(f: RefCounted, p: Vector3, i: int) -> void:
	QuartierJardin.feuille(f, p, Vector3(0.3, 0, 1.0 if i % 2 else -1.0).normalized(), 0.30, 0.16, Formes.FEUILLE)
	f.boule(0.17, QuartierJardin.ROSE if i % 2 else Formes.LAMPE, p + Vector3(0, 0.27, 0), Vector3(1.0, 0.85, 1.0), 0.0, 0.0, 7, 4)
	f.boule(0.08, Formes.LAMPE if i % 2 else Formes.CORAIL, p + Vector3(0, 0.40, 0), Vector3(1.0, 0.7, 1.0), 0.0, 0.0, 6, 3)
