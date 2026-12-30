class_name Charte
extends RefCounted
## « Clin d’œil » sur le plateau : les couleurs, les formes et les gestes de toute l’interface 2D, une fois pour toutes. Les valeurs
## sont celles du site (`apps/web/src/styles/tokens.css`), leur pourquoi est dans DESIGN.md.
## Une carte est un aplat sans contour, papier ou couleur du joueur : le contour nuit reste aux personnages, aux objets et aux cases.
## Le texte est à l’encre partout, même sur une couleur de joueur. Le jaune n’appartient qu’au Blink.

const ENCRE: Color = Color("0E1652")
## Texte secondaire, sur papier ou creux ; jamais sur une couleur de joueur.
const ENCRE_DOUCE: Color = Color("3F4A86")
const PAPIER: Color = Color("FFFFFF")
const CREUX: Color = Color("E9EEFF")
const TRAIT: Color = Color("C9D3FF")
## Une perte, sur papier ou creux. Le signe « − » la dit déjà : la couleur ne fait que l’appuyer.
const PERTE: Color = Color("C22312")
## Blanc des yeux, et texte posé à même le ciel ou dans le noir.
const LAMPE: Color = Color("FFF3D6")
const BLINK: Color = Color("FFD23F")
const LUNE: Color = Color("F4F1E4")
## Le joueur lune en grand aplat : sa couleur se confondrait avec le papier.
const LUNE_FOND: Color = Color("DDD6BD")

## Formes : rayon des deux coins du bas, puis hauteur de l’arc du haut (px).
const CARTE: Vector2 = Vector2(34, 26)
const PANNEAU: Vector2 = Vector2(48, 44)
const TOUCHE: Vector2 = Vector2(28, 14)
## Le chant d’une carte : son bas, un peu plus sombre. Aucune autre ombre.
const TRANCHE: float = 7.0
const PART_TRANCHE: float = 0.19

const PIECE: String = "res://assets/pictos/piece.svg"
const OEIL: String = "res://assets/pictos/blink-ouvert.svg"

static var _images: Dictionary = {}


static func fond_joueur(couleur: Color) -> Color:
	return LUNE_FOND if couleur.is_equal_approx(LUNE) else couleur


# ---------------------------------------------------------------- formes

## La paupière : haut en demi-ellipse très plate, coins du bas ronds.
static func paupiere(r: Rect2, forme: Vector2 = CARTE) -> PackedVector2Array:
	# trop basse pour ses rayons, elle les réduit ensemble, comme `border-radius`
	var e: float = minf(1.0, 0.98 * r.size.y / (forme.x + forme.y))
	var bas: float = minf(forme.x * e, r.size.x * 0.49)
	var arc: float = forme.y * e
	var p: PackedVector2Array = PackedVector2Array()
	for i: int in range(33):
		var a: float = PI * (1.0 - i / 32.0)
		p.append(Vector2(r.get_center().x + cos(a) * r.size.x * 0.5, r.position.y + arc * (1.0 - sin(a))))
	for i: int in range(18):
		var a: float = PI * 0.5 * (i % 9) / 8.0 + (PI * 0.5 if i > 8 else 0.0)
		var centre: Vector2 = Vector2(r.position.x + bas if i > 8 else r.end.x - bas, r.end.y - bas)
		p.append(centre + Vector2.from_angle(a) * bas)
	return p


## L’œil : deux arcs qui se rejoignent aux bords.
static func amande(r: Rect2) -> PackedVector2Array:
	var bouts: Array[Vector2] = [Vector2(r.position.x, r.get_center().y), Vector2(r.end.x, r.get_center().y)]
	var p: PackedVector2Array = PackedVector2Array()
	for cote: int in range(2):
		var sommet: Vector2 = r.get_center() + Vector2(0.0, r.size.y * (0.98 if cote == 1 else -0.98))
		for i: int in range(40):
			var t: float = i / 40.0
			p.append(bouts[cote].lerp(sommet, t).lerp(sommet.lerp(bouts[1 - cote], t), t))
	return p


## Aplat au bord lissé : la 2D n’a pas d’anticrénelage en rendu Compatibility.
static func remplir(ci: CanvasItem, forme: PackedVector2Array, couleur: Color) -> void:
	ci.draw_colored_polygon(forme, couleur)
	forme.append(forme[0])
	ci.draw_polyline(forme, couleur, 1.5, true)


static func carte(ci: CanvasItem, r: Rect2, fond: Color, forme: Vector2 = CARTE, tranche: float = TRANCHE) -> void:
	if r.size.x < 8.0 or r.size.y < tranche + 8.0:
		return
	if tranche > 0.0:
		# le bas seulement : sous toute la carte, le sombre baverait sur ses bords lissés
		var pied: float = minf(forme.x + tranche, r.size.y * 0.5)
		remplir(ci, paupiere(Rect2(r.position.x, r.end.y - pied, r.size.x, pied), Vector2(forme.x, 0.5)), fond.lerp(Color(ENCRE, fond.a), PART_TRANCHE))
	remplir(ci, paupiere(Rect2(r.position, r.size - Vector2(0.0, tranche)), forme), fond)


## La pupille : compteur, étiquette, nombre seul.
static func pastille(ci: CanvasItem, r: Rect2, fond: Color) -> void:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.set_corner_radius_all(ceili(r.size.y * 0.5))
	s.corner_detail = 12
	ci.draw_style_box(s, r)


## Joueur déconnecté : son téléphone, barré. `fond` détache la barre.
static func telephone_barre(ci: CanvasItem, r: Rect2, fond: Color, encre: Color = ENCRE) -> void:
	var corps: Rect2 = Rect2(r.position.x + r.size.x * 0.22, r.position.y, r.size.x * 0.56, r.size.y)
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.draw_center = false
	s.border_color = encre
	s.set_border_width_all(maxi(roundi(r.size.y * 0.11), 3))
	s.set_corner_radius_all(roundi(r.size.y * 0.17))
	ci.draw_style_box(s, corps)
	var a: Vector2 = Vector2(r.position.x, r.end.y - r.size.y * 0.12)
	var b: Vector2 = Vector2(r.end.x, r.position.y + r.size.y * 0.12)
	ci.draw_line(a, b, fond, r.size.y * 0.3, true)
	ci.draw_line(a, b, encre, r.size.y * 0.13, true)


## Picto du jeu, lisible à toutes les tailles : les fichiers sont importés sans mipmaps.
static func image(chemin: String) -> Texture2D:
	if not _images.has(chemin):
		var source: Texture2D = load(chemin)
		var pixels: Image = source.get_image()
		if pixels != null:
			pixels.generate_mipmaps()
		_images[chemin] = source if pixels == null else ImageTexture.create_from_image(pixels)
	return _images[chemin]


# ---------------------------------------------------------------- texte

static func large(t: String, police: Font, taille: int) -> float:
	return police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x


## La plus grande taille, à partir de `voulue`, qui tient en `place` px ; jamais sous le minimum de la télé.
static func taille_pour(t: String, police: Font, voulue: int, place: float) -> int:
	var l: float = large(t, police, voulue)
	return voulue if l <= place else maxi(floori(voulue * place / l), CadreTexte.TAILLE_MIN)


## Un nom en titre, aussi grand que sa place le permet. Rend [police, taille].
static func titre_pour(t: String, voulue: int, place: float) -> Array:
	return [Polices.titre(), taille_pour(t, Polices.titre(), voulue, place)]


const ACCENTUEES: String = "ÀÁÂÃÄÅÈÉÊËÌÍÎÏÑÒÓÔÕÖŠÙÚÛÜÝŸŽ"


## Une capitale accentuée monte plus haut que les autres : son accent sortirait de l’arc. La place que la carte d’un grand titre lui
## laisse en plus, au-dessus (px).
static func accent(t: String, taille: int) -> float:
	for lettre: String in t:
		if lettre in ACCENTUEES:
			return ceilf(taille * 0.17)
	return 0.0


## Écrit une ligne : `ou.y` est son milieu ; `ancre` met `ou.x` à sa gauche (0), en son centre (0,5) ou à sa droite (1).
static func ecrire(ci: CanvasItem, t: String, ou: Vector2, police: Font, taille: int, couleur: Color = ENCRE, ancre: float = 0.0) -> void:
	var y: float = ou.y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5
	ci.draw_string(police, Vector2(ou.x - ancre * large(t, police, taille), y), t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)


# ---------------------------------------------------------------- gestes : s’ouvrir, se fermer, cligner

const OUVRIR_S: float = 0.42
const FERMER_S: float = 0.22


## S’ouvrir comme une paupière. Renvoie le tween, en parallèle, pour y ajouter la suite.
static func ouvrir(n: Control, duree: float = OUVRIR_S) -> Tween:
	n.pivot_offset = n.size * 0.5
	n.scale = Vector2(1.0, 0.08)
	n.modulate.a = 0.0
	var t: Tween = n.create_tween().set_parallel(true)
	t.tween_property(n, "scale", Vector2.ONE, duree).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_property(n, "modulate:a", 1.0, duree * 0.3)
	return t


## Se fermer : le même chemin, plus court et sans rebond. `apres` : à la suite d’un tween déjà lancé, sinon tout de suite.
static func fermer(n: Control, duree: float = FERMER_S, apres: Tween = null) -> Tween:
	n.pivot_offset = n.size * 0.5
	var t: Tween = n.create_tween().set_parallel(true) if apres == null else apres.chain()
	t.tween_property(n, "scale", Vector2(1.0, 0.06), duree).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	t.tween_property(n, "modulate:a", 0.0, duree * 0.3).set_delay(duree * 0.7)
	return t


## La même ouverture à un instant donné, pour une scène calculée d’après l’heure : on peut la rejoindre au milieu ou la mettre en pause.
static func ouvert_a(n: Control, depuis: float, duree: float = OUVRIR_S) -> void:
	n.visible = depuis > 0.0
	var t: float = clampf(depuis, 0.0, duree)
	n.pivot_offset = n.size * 0.5
	n.scale.y = Tween.interpolate_value(0.08, 0.92, t, duree, Tween.TRANS_BACK, Tween.EASE_OUT)
	n.modulate.a = minf(t / (duree * 0.3), 1.0)


## Ce qui vient de changer cligne.
static func cligner(n: Control, duree: float = OUVRIR_S) -> Tween:
	n.pivot_offset = n.size * 0.5
	n.scale = Vector2(1.0, 0.12)
	var t: Tween = n.create_tween().set_parallel(true)
	t.tween_property(n, "scale", Vector2.ONE, duree).set_custom_interpolator(ressort)
	return t


## Ressort plus lâche que `TRANS_BACK` : il dépasse d’un cinquième, puis se pose.
static func ressort(t: float) -> float:
	return 1.0 if t >= 1.0 else 1.0 - exp(-5.0 * t) * cos(9.0 * t)
