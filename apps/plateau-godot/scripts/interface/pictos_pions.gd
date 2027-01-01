class_name PictosPions
extends RefCounted
## Pictos des pions pour les cartes joueurs : un dessin par astre, recoloré à l’exécution pour
## les 10 × 10 combinaisons astre / couleur (plus de fichier par combinaison, donc rien à importer).
## Les modèles viennent des `pion-<astre>-<couleur>.svg` d’origine ; `@COULEUR@` est la couleur du joueur.

const MODELES: Dictionary = {
	"anneau": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><ellipse cx="60" cy="66" rx="55" ry="15" transform="rotate(-16 60 66)" fill="none" stroke="#0E1652" stroke-width="16"/><ellipse cx="60" cy="66" rx="55" ry="15" transform="rotate(-16 60 66)" fill="none" stroke="@COULEUR@" stroke-width="5"/><circle cx="60" cy="62" r="34" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M7.13 81.16 A55 15 -16 0 0 112.87 50.84" fill="none" stroke="#0E1652" stroke-width="16" stroke-linecap="round"/><path d="M7.13 81.16 A55 15 -16 0 0 112.87 50.84" fill="none" stroke="@COULEUR@" stroke-width="5" stroke-linecap="round"/><g class="yeux"><ellipse cx="48" cy="52" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="49.2" cy="53.5" r="4.8" fill="#0E1652"/><ellipse cx="70" cy="52" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="71.2" cy="53.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="37.5" y="39.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="59.5" y="39.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"caillou": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M28 38 Q40 18 62 20 Q90 18 100 42 Q110 66 96 88 Q80 106 54 102 Q26 100 18 76 Q12 54 28 38Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><circle cx="84" cy="82" r="8" fill="#0E1652" opacity=".22"/><circle cx="36" cy="80" r="5" fill="#0E1652" opacity=".22"/><circle cx="80" cy="34" r="4.5" fill="#0E1652" opacity=".22"/><g class="yeux"><ellipse cx="48" cy="56" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="49.2" cy="57.5" r="4.8" fill="#0E1652"/><ellipse cx="70" cy="56" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="71.2" cy="57.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="37.5" y="43.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="59.5" y="43.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"comete": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M14 14 C40 22 100 36 100 72 C100 92 84 106 66 106 C46 106 32 92 32 72 C32 52 24 32 14 14Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M30 16 L46 34 M14 34 L32 46" stroke="#0E1652" stroke-width="5" stroke-linecap="round"/><g class="yeux"><ellipse cx="56" cy="72" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="57.2" cy="73.5" r="4.8" fill="#0E1652"/><ellipse cx="77" cy="70" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="78.2" cy="71.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="45.5" y="59.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="66.5" y="57.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"croissant": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M84 14 A50 50 0 1 0 84 110 A70 70 0 0 1 84 14Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><g class="yeux"><ellipse cx="32" cy="56" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="33.2" cy="57.5" r="4.8" fill="#0E1652"/><ellipse cx="53" cy="52" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="54.2" cy="53.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="21.5" y="43.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="42.5" y="39.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"fusee": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M40 78 L22 104 L46 98Z M80 78 L98 104 L74 98Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M60 8 C86 30 90 66 82 100 L38 100 C30 66 34 30 60 8Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M44 100 L50 112 L56 102 L60 114 L64 102 L70 112 L76 100" fill="none" stroke="#0E1652" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><g class="yeux"><ellipse cx="50" cy="52" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="51.2" cy="53.5" r="4.8" fill="#0E1652"/><ellipse cx="70" cy="52" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="71.2" cy="53.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="39.5" y="39.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="59.5" y="39.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"nuage": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M30 92 A20 20 0 0 1 24 54 A26 26 0 0 1 66 34 A22 22 0 0 1 102 60 A16 16 0 0 1 96 92Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><g class="yeux"><ellipse cx="50" cy="68" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="51.2" cy="69.5" r="4.8" fill="#0E1652"/><ellipse cx="72" cy="68" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="73.2" cy="69.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="39.5" y="55.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="61.5" y="55.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"satellite": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M60 30 L60 14" stroke="#0E1652" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="12" r="7" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M30 62 L16 62 M90 62 L104 62" stroke="#0E1652" stroke-width="6"/><rect x="2" y="42" width="18" height="40" rx="3" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><rect x="100" y="42" width="18" height="40" rx="3" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M2 62 H20 M100 62 H118" stroke="#0E1652" stroke-width="3.5"/><rect x="28" y="32" width="64" height="62" rx="14" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><g class="yeux"><ellipse cx="50" cy="60" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="51.2" cy="61.5" r="4.8" fill="#0E1652"/><ellipse cx="70" cy="60" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="71.2" cy="61.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="39.5" y="47.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="59.5" y="47.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"soleil": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M60 8 L74.54 26.89 L98.18 23.82 L95.11 47.46 L114 62 L95.11 76.54 L98.18 100.18 L74.54 97.11 L60 116 L45.46 97.11 L21.82 100.18 L24.89 76.54 L6 62 L24.89 47.46 L21.82 23.82 L45.46 26.89Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><circle cx="60" cy="62" r="30" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><g class="yeux"><ellipse cx="49" cy="58" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="50.2" cy="59.5" r="4.8" fill="#0E1652"/><ellipse cx="71" cy="58" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="72.2" cy="59.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="38.5" y="45.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="60.5" y="45.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"soucoupe": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M38 88 L31 108 M82 88 L89 108" stroke="#0E1652" stroke-width="6" stroke-linecap="round"/><path d="M28 68 C28 32 40 12 60 12 C80 12 92 32 92 68Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M4 76 C14 62 34 57 60 57 C86 57 106 62 116 76 C106 91 86 97 60 97 C34 97 14 91 4 76Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><circle cx="31" cy="77" r="5" fill="#0E1652" opacity=".22"/><circle cx="60" cy="79" r="6" fill="#0E1652" opacity=".22"/><circle cx="89" cy="77" r="5" fill="#0E1652" opacity=".22"/><g class="yeux"><ellipse cx="49" cy="39" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="50.2" cy="40.5" r="4.8" fill="#0E1652"/><ellipse cx="71" cy="39" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="72.2" cy="40.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="38.5" y="26.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="60.5" y="26.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
	"ballon": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img"><g class="pion" style="color:@COULEUR@"><path d="M47 90 L50 101 M73 90 L70 101" stroke="#0E1652" stroke-width="5" stroke-linecap="round"/><rect x="45" y="98" width="30" height="18" rx="5" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M60 5 C88 5 105 25 105 48 C105 70 84 80 77 91 L43 91 C36 80 15 70 15 48 C15 25 32 5 60 5Z" fill="@COULEUR@" stroke="#0E1652" stroke-width="6" stroke-linejoin="round"/><path d="M41 13 C25 30 25 66 47 87 M79 13 C95 30 95 66 73 87" fill="none" stroke="#0E1652" stroke-width="5" stroke-linecap="round" opacity=".22"/><g class="yeux"><ellipse cx="49" cy="46" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="50.2" cy="47.5" r="4.8" fill="#0E1652"/><ellipse cx="71" cy="46" rx="8.5" ry="10.5" fill="#FFF3D6" stroke="#0E1652" stroke-width="3.5"/><circle cx="72.2" cy="47.5" r="4.8" fill="#0E1652"/><g class="paupieres"><rect class="paupiere" x="38.5" y="33.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/><rect class="paupiere" x="60.5" y="33.5" width="21" height="25" rx="8.5" fill="currentColor" stroke="#0E1652" stroke-width="3.5"/></g></g></g></svg>""",
}

## Pupille au repos : son écart avec le centre de l’œil, en unités du dessin (boîte de 120).
const PUPILLE: Vector2 = Vector2(1.2, 1.5)
const RAYONS_OEIL: Vector2 = Vector2(8.5, 10.5)
const TRAIT_OEIL: float = 3.5
const RAYON_PUPILLE: float = 4.8
## Où finit chaque dessin, en part de son carré : à droite (un croissant est étroit, un anneau prend tout) et en bas (un nuage flotte, un
## soleil touche le sol).
const BORDS: Dictionary = {
	"anneau": Vector2(1.0, 0.825), "croissant": Vector2(0.725, 0.958), "comete": Vector2(0.858, 0.908), "caillou": Vector2(0.894, 0.881),
	"soleil": Vector2(0.975, 0.992), "nuage": Vector2(0.988, 0.794), "satellite": Vector2(1.0, 0.808), "fusee": Vector2(0.842, 0.971),
	"soucoupe": Vector2(0.992, 0.925), "ballon": Vector2(0.9, 0.992),
}
## L’annonce du tour le montre en 500 px : dessiné plus petit, il y serait flou.
const ECHELLE_CORPS: float = 4.0

static var _cache: Dictionary = {}


## Image fixe du pion `astre` dans la couleur `couleur`, les yeux ouverts (repli : anneau si l’astre est inconnu). Ses métadonnées disent qui
## elle représente : `PionVivant` en tire un pion qui cligne et regarde.
static func texture(astre: String, couleur: Color, nom_couleur: String = "") -> Texture2D:
	var tex: Texture2D = _dessiner(astre, couleur, "<g class=\"paupieres\">", "</g></g></svg>", 2.0, nom_couleur)
	if tex != null and not tex.has_meta(&"astre"):
		tex.set_meta(&"astre", astre)
		tex.set_meta(&"couleur", couleur)
	return tex


## Le même, sans ses yeux.
static func corps(astre: String, couleur: Color) -> Texture2D:
	return _dessiner(astre, couleur, "<g class=\"yeux\">", "</g></svg>", ECHELLE_CORPS)


## Centres des deux yeux, lus dans le dessin.
static func yeux(astre: String) -> PackedVector2Array:
	var res: PackedVector2Array = PackedVector2Array()
	for m: RegExMatch in RegEx.create_from_string("cx=\"([\\d.]+)\" cy=\"([\\d.]+)\" rx=\"8.5\"").search_all(_modele(astre)):
		res.append(Vector2(m.get_string(1).to_float(), m.get_string(2).to_float()))
	return res


static func _modele(astre: String) -> String:
	return str(MODELES.get(astre, MODELES["anneau"]))


## Le dessin s’arrête avant `coupe` : les paupières fermées sont dans chaque fichier, par-dessus les yeux.
static func _dessiner(astre: String, couleur: Color, coupe: String, fin: String, echelle: float, nom_couleur: String = "") -> Texture2D:
	var cle: String = "%s|%s|%s" % [astre, couleur.to_html(false), echelle]
	if _cache.has(cle):
		return _cache[cle]
	var modele: String = _modele(astre)
	var svg: String = (modele.left(modele.find(coupe)) + fin).replace("@COULEUR@", "#" + couleur.to_html(false).to_upper())
	var image: Image = Image.new()
	if image.load_svg_from_string(svg, echelle) != OK:
		push_warning("Picto de pion illisible : %s %s" % [astre, nom_couleur])
		return null
	image.generate_mipmaps()
	var tex: ImageTexture = ImageTexture.create_from_image(image)
	_cache[cle] = tex
	return tex
