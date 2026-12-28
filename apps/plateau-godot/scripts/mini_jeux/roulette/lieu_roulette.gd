class_name LieuRoulette
extends Node3D
## La guinguette du Potager de Saturne, la nuit : la table et sa nappe à carreaux, une assiette par joueur et, derrière, le banc
## des barbouillés. La table s’élargit avec le nombre de joueurs ; le décor la suit.

const SOL: Color = Color("2A3794")
const SOL_BORD: Color = Color("1C2A86")
const HERBE: Color = Color("1F7F7A")
const LAMPIONS: Array[Color] = [Color("FF6B4A"), Color("FFF3D6"), Color("33D69F"), Color("FFF3D6"), Color("FF6FD8")]

var table: Node3D
var assiettes: Array[Node3D] = []   # une par joueur, dans l’ordre du cercle
var _anime: Array[Node3D] = []      # lampions et serviettes qui se balancent
var _t: float = 0.0


func construire(joueurs: Array) -> void:
	var n: int = joueurs.size()
	var k: float = RegieRoulette.largeur(n)
	var bord: float = RegieRoulette.RAYON_TABLE * k
	table = ModelesRoulette.piece("table")
	table.scale = Vector3(k, 1.0, k)
	add_child(table)
	if ModelesRoulette.existe("nappe"):
		var nappe: Node3D = ModelesRoulette.piece("nappe")
		nappe.scale = table.scale
		add_child(nappe)
	if ModelesRoulette.existe("guinguette"):
		var decor: Node3D = ModelesRoulette.piece("guinguette")
		decor.scale = Vector3.ONE * k
		decor.position.y = 0.02 * (k - 1.0)
		add_child(decor)
		for c: Array in [["Citrouille_0", "citrouille", 0.0], ["Citrouille_1", "citrouille", 2.0], ["Pommier_0", "pommier", 0.7]]:
			var plante: Node3D = ModelesRoulette.du_plateau(c[1])
			plante.position = ModelesRoulette.ancre(decor, c[0])
			plante.rotation.y = c[2]
			decor.add_child(plante)
	else:
		_terrasse(n, bord)
	for i: int in range(n):
		var assiette: Node3D = ModelesRoulette.piece_peinte("place", joueurs[i]["couleur"])
		assiette.position = RegieRoulette.place(i, n) - Vector3(0, RegieRoulette.HAUT_PLACE, 0)
		assiette.rotation.y = RegieRoulette.lacet(RegieRoulette.angle_place(i, n))
		add_child(assiette)
		assiettes.append(assiette)
	_banc(n)


## Le lieu en formes simples, tant que le modèle de la guinguette n’est pas là.
func _terrasse(n: int, bord: float) -> void:
	ModelesRoulette.poser(self, ModelesRoulette.cylindre(bord + 6.2, bord + 5.4, 1.2, 56), SOL_BORD, Vector3(0, -0.62, 0))
	ModelesRoulette.poser(self, ModelesRoulette.cylindre(bord + 1.5, bord + 1.5, 0.06, 56), SOL, Vector3(0, 0.0, 0), Vector3.ZERO, 0.0)
	_corde(n)
	_lampions(bord + 4.3)
	_haie(bord + 4.9)


func _process(delta: float) -> void:
	_t += delta
	for i: int in range(_anime.size()):
		_anime[i].rotation.z = 0.05 * sin(_t * 1.1 + i * 1.7)
		_anime[i].rotation.x = 0.03 * sin(_t * 0.8 + i * 0.9)


func _banc(n: int) -> void:
	var milieu: Vector3 = (RegieRoulette.place_banc(0, n) + RegieRoulette.place_banc(n - 1, n)) * 0.5
	var large: float = RegieRoulette.PAS_BANC * float(n) + 0.4
	ModelesRoulette.poser(self, ModelesRoulette.boite(Vector3(large, 0.24, 1.2)), ModelesRoulette.BOIS, milieu - Vector3(0, 0.12, 0))
	for c: float in [-0.42, 0.42]:
		ModelesRoulette.poser(self, ModelesRoulette.boite(Vector3(0.3, milieu.y, 0.8)), ModelesRoulette.TERRE, Vector3(milieu.x + c * large, (milieu.y - 0.24) * 0.5, milieu.z))


## La corde à linge, derrière le banc : des serviettes de toutes les couleurs, une tache de crème sur l’une d’elles.
func _corde(n: int) -> void:
	var z: float = RegieRoulette.place_banc(0, n).z - 1.5
	var demi: float = maxf(RegieRoulette.PAS_BANC * float(n) * 0.5 + 0.9, 4.4)
	var haut: float = RegieRoulette.HAUT_BANC + 2.7
	for c: float in [-1.0, 1.0]:
		ModelesRoulette.poser(self, ModelesRoulette.cylindre(0.13, 0.10, haut + 0.4, 10), ModelesRoulette.BOIS, Vector3(c * demi, (haut + 0.4) * 0.5, z))
	ModelesRoulette.poser(self, ModelesRoulette.cylindre(0.03, 0.03, demi * 2.0, 6), ModelesRoulette.LAMPE, Vector3(0, haut, z), Vector3(0, 0, 90), 0.0)
	var nombre: int = 5
	for i: int in range(nombre):
		var s: Node3D = Node3D.new()
		s.position = Vector3(lerpf(-demi + 1.1, demi - 1.1, float(i) / float(nombre - 1)), haut, z)
		add_child(s)
		var haute: float = [1.25, 0.95, 1.4, 1.05, 1.2][i]
		var teinte: Color = [ModelesRoulette.BRUME, ModelesRoulette.CORAIL, ModelesRoulette.LAMPE, ModelesRoulette.TURQUOISE, ModelesRoulette.BRUME][i]
		ModelesRoulette.poser(s, ModelesRoulette.boite(Vector3(1.15, haute, 0.06)), teinte, Vector3(0, -haute * 0.5, 0))
		ModelesRoulette.poser(s, ModelesRoulette.boite(Vector3(1.16, 0.12, 0.075)), ModelesRoulette.NUIT, Vector3(0, -haute + 0.2, 0), Vector3.ZERO, 0.0)
		_anime.append(s)


func _lampions(rayon: float) -> void:
	for i: int in range(10):
		var a: float = deg_to_rad(lerpf(-128.0, 128.0, float(i) / 9.0))
		if absf(a) < 0.5:
			continue    # le banc et la corde sont là
		var p: Vector3 = RegieRoulette.direction(a) * rayon
		ModelesRoulette.poser(self, ModelesRoulette.cylindre(0.10, 0.08, 3.4, 8), ModelesRoulette.TERRE, p + Vector3(0, 1.7, 0))
		var l: Node3D = Node3D.new()
		l.position = p + Vector3(0, 3.5, 0)
		add_child(l)
		var globe: MeshInstance3D = ModelesRoulette.poser(l, ModelesRoulette.boule(0.44, 14), LAMPIONS[i % LAMPIONS.size()], Vector3(0, -0.34, 0))
		globe.scale = Vector3(1.0, 1.12, 1.0)
		var feu: ShaderMaterial = globe.material_override as ShaderMaterial    # il éclaire : aucune ombre propre
		feu.set_shader_parameter("emission_couleur", LAMPIONS[i % LAMPIONS.size()])
		feu.set_shader_parameter("emission_force", 0.55)
		for y: float in [0.13, -0.81]:
			ModelesRoulette.poser(l, ModelesRoulette.cylindre(0.2, 0.2, 0.1, 10), ModelesRoulette.NUIT, Vector3(0, y, 0), Vector3.ZERO, 0.0)
		_anime.append(l)


## Des buissons ronds au bord de la terrasse, plus hauts au fond : le regard reste dedans.
func _haie(rayon: float) -> void:
	var buisson: ArrayMesh = ModelesRoulette.grappe([Vector4(0, 0.4, 0, 0.75), Vector4(0.75, 0.25, 0.1, 0.55), Vector4(-0.7, 0.3, -0.05, 0.6)], 12)
	for i: int in range(15):
		var a: float = deg_to_rad(lerpf(-134.0, 134.0, float(i) / 14.0) + 4.0 * sin(i * 2.3))
		var b: MeshInstance3D = ModelesRoulette.poser(self, buisson, HERBE, RegieRoulette.direction(a) * (rayon + 0.4 * sin(i * 1.9)))
		b.rotation.y = i * 1.3
		b.scale = Vector3.ONE * (1.0 + 0.25 * sin(i * 3.1))
