class_name SceneDuel
extends SceneSpeciale
## Duel de dés : deux pions face à face sur la même case, chacun lance son dé depuis son téléphone, le plus grand prend cinq
## pièces à l’autre. Sans coup ni choc : un défi de regards, deux dés, un bond de joie. Reste ouvert de l’annonce au résultat ; si la
## télé se recharge au milieu, `Partie` le rouvre d’après `EtatPublic.duel`.

const GROUPE: StringName = &"duel"
const LAMPE: Color = Color("FFF3D6")
const ARGENT: Color = Color("DCE3FF")
## Distance entre les deux pions (m) : deux dés de 140 px tiennent côte à côte au-dessus d’eux.
const ECART: float = 3.0
const ECHELLE: float = 1.3
const DISTANCE: float = 11.0
const ELEVATION: float = 34.0
## Au résultat, l’image descend (px) : le titre ne couvre pas le haut des dés.
const BAISSE: float = 84.0

var attaquant: Pion
var defenseur: Pion
var mise: int = 5
var _cartons: CartonsDuel
var _projecteur: Projecteur
var _milieu: Node3D
var _ferme: bool = false


static func en_cours(arbre: SceneTree) -> SceneDuel:
	return arbre.get_first_node_in_group(GROUPE) as SceneDuel


## Le duel en cours, ou un nouveau. null si l’un des deux pions n’est pas là.
static func obtenir(p: Plateau, attaquant_id: String, defenseur_id: String, enjeu: int) -> SceneDuel:
	var deja: SceneDuel = en_cours(p.get_tree())
	if deja != null and deja.attaquant != null and deja.attaquant.identifiant == attaquant_id and deja.defenseur.identifiant == defenseur_id:
		return deja
	if deja != null:
		deja.fermer()
	var a: Pion = p.pions.get(attaquant_id) as Pion
	var b: Pion = p.pions.get(defenseur_id) as Pion
	if a == null or b == null:
		return null
	var s: SceneDuel = SceneDuel.new()
	p.add_child(s)
	s._ouvrir(p, a, b, enjeu)
	return s


func _ouvrir(p: Plateau, a: Pion, b: Pion, enjeu: int) -> void:
	plateau = p
	attaquant = a
	defenseur = b
	mise = enjeu
	add_to_group(GROUPE)
	_milieu = Node3D.new()
	add_child(_milieu)
	_cartons = CartonsDuel.new()
	_cartons.plateau = p
	for pion: Pion in [a, b]:
		pion.masquer_compteur()
		_cartons.cartons.append({"pion": pion, "pseudo": _pseudo(pion), "couleur": pion.couleur, "etat": "lance ton dé", "force": 1.0})
	p.interface.ajouter(_cartons)
	p.interface.etiquettes.sans_bulle = [a.identifiant, b.identifiant]
	_cartons.get_parent().move_child(_cartons, 1)
	_placer()
	_projecteur = Projecteur.poser(p, _milieu, 3.3, 1.0)
	_projecteur.allumer()


func _pseudo(pion: Pion) -> String:
	return str(plateau.joueur(pion.identifiant).get("pseudo", ""))


## Face à face au milieu de la case ; ceux qui s’y trouvaient déjà reculent pour regarder.
func _placer() -> void:
	var cid: String = _case()
	var centre: Vector3 = plateau.donnees.position_case(cid) + Vector3(0, Plateau.HAUT_CASE, 0)
	var yaw: float = plateau.yaw_pour_case(cid)
	var droite: Vector3 = Vector3(cos(deg_to_rad(yaw)), 0, -sin(deg_to_rad(yaw)))
	var fond: Vector3 = Vector3(-sin(deg_to_rad(yaw)), 0, -cos(deg_to_rad(yaw)))
	_milieu.global_position = centre
	attaquant.glisser_vers(centre - droite * ECART * 0.5, ECHELLE)
	defenseur.glisser_vers(centre + droite * ECART * 0.5, ECHELLE)
	attaquant.regarder(defenseur)
	defenseur.regarder(attaquant)
	var temoins: Array = plateau.ids_sur_case(cid).filter(func(id: String) -> bool: return id != attaquant.identifiant and id != defenseur.identifiant)
	for i: int in range(temoins.size()):
		var k: float = float(i) - (temoins.size() - 1) * 0.5
		(plateau.pions[temoins[i]] as Pion).glisser_vers(centre + fond * 1.9 + droite * k * 1.1, 0.7)
		(plateau.pions[temoins[i]] as Pion).regarder(_milieu)
	_cadrer(0.0)


func _cadrer(baisse: float) -> void:
	Cadrage.viser(plateau, _milieu.global_position + Vector3(0, 1.0, 0), Cadrage.centre(true) + Vector2(0, baisse), plateau.yaw_pour_case(_case()), DISTANCE, ELEVATION)


func _case() -> String:
	return defenseur.case_id if plateau.donnees.a_case(defenseur.case_id) else attaquant.case_id


## Qui a déjà lancé (`EtatPublic.duel.valeurs`), sans montrer sa valeur : elle se découvre avec les dés.
func actualiser(d: Dictionary) -> void:
	_placer()
	var valeurs: Dictionary = d.get("valeurs", {}) if typeof(d.get("valeurs")) == TYPE_DICTIONARY else {}
	for c: Dictionary in _cartons.cartons:
		c["etat"] = "dé lancé" if valeurs.has((c["pion"] as Pion).identifiant) else "lance ton dé"


static func ont_lance(d: Dictionary, p: Plateau) -> Array:
	var valeurs: Dictionary = d.get("valeurs", {}) if typeof(d.get("valeurs")) == TYPE_DICTIONARY else {}
	return valeurs.keys().map(func(id: Variant) -> String: return str(p.joueur(str(id)).get("pseudo", "")))


func fermer() -> void:
	if _ferme:
		return
	_ferme = true
	remove_from_group(GROUPE)
	if is_instance_valid(_projecteur):
		_projecteur.eteindre()
	for pion: Pion in [attaquant, defenseur]:
		if is_instance_valid(pion):
			pion.regarder(null)
	if plateau != null and is_instance_valid(plateau) and plateau.is_inside_tree():
		plateau.replacer_toutes(true)
	queue_free()


func _exit_tree() -> void:
	if is_instance_valid(_cartons):
		_cartons.queue_free()
	if is_instance_valid(plateau) and is_instance_valid(plateau.interface) and (en_cours(get_tree()) == null or en_cours(get_tree()) == self):
		plateau.interface.etiquettes.sans_bulle = []
	if not _ferme and is_instance_valid(_projecteur):
		_projecteur.queue_free()


# ---------------------------------------------------------------- événements

static func annoncer(a: AnimateurPlateau, ev: Dictionary) -> void:
	var qui: String = str(ev.get("attaquantId", ""))
	var autre: String = str(ev.get("defenseurId", ""))
	var enjeu: int = int(ev.get("mise", 5))
	var duree: float = Rythme.duree("duel_annonce")
	a.dire(Recit.duel(a._pseudo(qui), a._pseudo(autre), enjeu), qui)
	a.plateau.interface.titre_scene("Duel de dés", "Le plus grand dé gagne %s" % Recit.n_pieces(enjeu), LAMPE, duree + 0.4)
	Sons.jouer("mini_jeu_intro")
	obtenir(a.plateau, qui, autre, enjeu)
	await a._attendre(duree)


## Les deux dés roulent ensemble. Celui du défenseur se pose le premier, celui de l’attaquant hésite encore : c’est lui qui
## décide. Puis le gagnant prend ses pièces.
static func conclure(a: AnimateurPlateau, evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var p: Plateau = a.plateau
	var qui: String = str(ev.get("attaquantId", ""))
	var autre: String = str(ev.get("defenseurId", ""))
	var valeurs: Dictionary = ev.get("valeurs", {})
	var gagnant: String = str(ev.get("gagnantId")) if ev.get("gagnantId") != null else ""
	var montant: int = int(ev.get("montant", 0))
	var duree: float = Rythme.duree("duel_des")
	var perdant: String = "" if gagnant == "" else (autre if gagnant == qui else qui)
	var plus: int = int(valeurs.get(gagnant if gagnant != "" else qui, 0))
	var moins: int = int(valeurs.get(perdant if perdant != "" else autre, 0))
	var phrase: String = Recit.duel_resultat(a._pseudo(gagnant) if gagnant != "" else "", a._pseudo(perdant) if perdant != "" else "", plus, moins, montant)
	var s: SceneDuel = obtenir(p, qui, autre, montant)
	if s == null:
		a.dire(phrase, gagnant)
		MomentsClairiere.regler(a, evs, duree)
		await a._attendre(duree)
		return
	s._cadrer(BAISSE)
	var des: Array[De3D] = a._des(2)
	a.sonner_le_de()
	for i: int in range(2):
		var pion: Pion = [s.attaquant, s.defenseur][i]
		s._cartons.cartons[i]["etat"] = "…"
		des[i].ancrer(p.camera, pion)
		des[i].lancer(clampi(int(valeurs.get(pion.identifiant, 1)), 1, 6), 0.0, i == 0)
	var arret: float = De3D.arret_s()
	await a._attendre(arret + 0.1)
	for i: int in range(2):
		var id: String = [qui, autre][i]
		s._cartons.cartons[i]["etat"] = "fait %d" % int(valeurs.get(id, 0))
		s._cartons.cartons[i]["force"] = 0.4 if id == perdant else 1.0
	await a._attendre(0.4)
	a.dire(phrase, gagnant)
	var titre: String = "Égalité" if gagnant == "" else "%s gagne" % a._pseudo(gagnant)
	var sous: String = "Personne ne paie" if gagnant == "" else ("%s n’a aucune pièce à donner" % a._pseudo(perdant) if montant <= 0 else "%s donne %s" % [a._pseudo(perdant), Recit.n_pieces(montant)])
	p.interface.titre_scene(titre, sous, LAMPE if gagnant == "" else a._couleur(gagnant), duree - arret - 0.6 + Rythme.duree("pause_action"))    # il tient aussi pendant le silence qui suit
	var reste: float = duree - arret - 0.5
	if gagnant == "":
		s.attaquant.rebondir()
		s.defenseur.rebondir()
		Sons.jouer("notification")
		await a._attendre(reste)
		return
	var g: Pion = a._pion(gagnant)
	var q: Pion = a._pion(perdant)
	Sons.jouer("case_bleue")
	if montant > 0:
		a._effet(EffetTrajet.lancer(p, q.position + Vector3(0, 1.0, 0), g.position + Vector3(0, 1.0, 0), mini(montant, 6), 0.9, false, 1.2))
	MomentsClairiere.regler(a, evs, reste)
	q.encaisser()
	await a._attendre(0.7)
	g.feter(2)
	EffetEtincelles.jaillir(p, g.position + Vector3(0, 1.0, 0), g.couleur)
	await a._attendre(reste - 0.7)
