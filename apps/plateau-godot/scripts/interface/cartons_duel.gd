class_name CartonsDuel
extends Control
## Sous chaque duelliste, une carte à sa couleur : son nom, puis où il en est (« lance son dé », « dé lancé »), et enfin la valeur de
## son dé, en grand, dans une pastille accrochée au bas de la carte. Ce qui change cligne. Le gagnant garde sa couleur, l’autre pâlit.

const TAILLE_NOM: int = 46
const TAILLE_ETAT: int = 40
const TAILLE_VALEUR: int = 96
const COTE_VALEUR: float = 124.0
const HAUTEUR_NOM: float = 66.0
const HAUTEUR_ETAT: float = 62.0
const MARGE: float = 30.0

var plateau: Plateau
## { pion, pseudo, couleur, etat, force } de gauche à droite.
var cartons: Array[Dictionary] = []
var _police: Font = Polices.titre()
var _police_valeur: Font = Polices.titre()
var _dits: Dictionary = {}    # rang -> { texte, depuis } : ce qui est écrit, et depuis quand
var _temps: float = 0.0


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


func _process(delta: float) -> void:
	_temps += delta
	queue_redraw()


## Rectangle du carton `i`, sous les pieds du pion, dans l’écran. Les deux ne se touchent jamais.
func rects() -> Array[Rect2]:
	var res: Array[Rect2] = []
	if plateau == null or plateau.camera == null:
		return res
	for c: Dictionary in cartons:
		var pion: Pion = c["pion"]
		if not is_instance_valid(pion):
			continue
		var pied: Vector2 = plateau.camera.unproject_position(pion.global_position)
		# large pour « lance son dé » du début à la fin : la carte ne change pas de taille pendant le duel
		var l: float = maxf(Charte.large(str(c["pseudo"]), _police, TAILLE_NOM), Charte.large("lance son dé", _police, TAILLE_ETAT)) + 2.0 * MARGE
		res.append(Rect2(pied + Vector2(-l * 0.5, 34.0), Vector2(l, HAUTEUR_NOM + HAUTEUR_ETAT + Charte.TRANCHE)))
	if res.size() == 2 and res[0].end.x + 16.0 > res[1].position.x:
		var chevauche: float = (res[0].end.x + 16.0 - res[1].position.x) * 0.5
		res[0].position.x -= chevauche
		res[1].position.x += chevauche
	return res


func _draw() -> void:
	var places: Array[Rect2] = rects()
	for i: int in range(places.size()):
		var c: Dictionary = cartons[i]
		var r: Rect2 = places[i]
		if not get_viewport_rect().intersects(r):    # la caméra arrive : un pion presque derrière elle se projette à des millions de pixels
			continue
		var x: float = r.get_center().x
		var fond: Color = Charte.fond_joueur(c["couleur"])
		Charte.carte(self, r, fond if float(c["force"]) >= 1.0 else fond.lerp(Charte.PAPIER, 0.62), Charte.CARTE)
		Charte.ecrire(self, str(c["pseudo"]), Vector2(x, r.position.y + 42.0), _police, TAILLE_NOM, Charte.ENCRE, 0.5)
		var etat: String = str(c["etat"])
		if not _dits.has(i) or _dits[i]["texte"] != etat:
			_dits[i] = {"texte": etat, "depuis": _temps}
		var valeur: bool = etat.begins_with("fait ")
		var y: float = r.position.y + HAUTEUR_NOM + (COTE_VALEUR * 0.5 + 6.0 if valeur else HAUTEUR_ETAT * 0.5 - 4.0)
		var ouvert: float = Charte.ressort((_temps - float(_dits[i]["depuis"])) / 0.45)
		draw_set_transform(Vector2(0.0, y * (1.0 - ouvert)), 0.0, Vector2(1.0, ouvert))
		if valeur:
			Charte.pastille(self, Rect2(x - COTE_VALEUR * 0.5, y - COTE_VALEUR * 0.5, COTE_VALEUR, COTE_VALEUR), Charte.PAPIER)
			Charte.ecrire(self, etat.trim_prefix("fait "), Vector2(x, y), _police_valeur, TAILLE_VALEUR, Charte.ENCRE, 0.5)
		else:
			Charte.ecrire(self, etat, Vector2(x, y), _police, TAILLE_ETAT, Charte.ENCRE, 0.5)
		draw_set_transform(Vector2.ZERO)
