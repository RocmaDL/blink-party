class_name De3D
extends Node3D
## Dé 3D aux arêtes rondes (`assets/modeles/de.glb`) qui apparaît au-dessus de la tête du joueur, est
## « frappé », roule, hésite, puis s’arrête sur sa valeur, face tournée vers la caméra.
##
## Durée totale : Rythme.duree("de"). Le déroulé est écrit en parts de cette durée (secondes pour un dé de 3 s) :
## - il roule vite, de plus en plus lentement, jusqu’à une AUTRE face (`FACE_MONTREE`, 1,15 s) ;
## - il ne s’y pose pas : il bascule au ralenti, reste un instant en équilibre sur l’arête, puis tombe sur la bonne
##   (`ARRET`, 1,75 s, « toc ») ;
## - il ne bouge plus du tout pendant une seconde (`REBOND` à `DISPARITION`), puis s’en va.
## Lancés à plusieurs, un seul hésite : les autres se posent tout droit sur leur valeur, à `FACE_MONTREE`. On ne regarde
## qu’un dé à la fois, et le dernier à s’arrêter est celui qui compte pour les paris.
##
## Le dé est ancré à l’ÉCRAN (`ancrer`), pas au monde : à chaque image il se replace au-dessus de la tête du
## joueur, ramené dans `ZoneEcran.action`, à profondeur constante, donc à taille constante. Quoi que fasse la
## caméra (voyage, pente, navette), il ne peut ni sortir de l’image, ni grossir, ni passer derrière un décor.

signal fini
signal roule           # premiers chocs du dé qui roule : moment du son « de_roule »
signal frappe          # le dé tombe sur sa valeur et n’en bougera plus : moment du son « de_stop »

const FACES: Dictionary = {1: Vector3.UP, 6: Vector3.DOWN, 3: Vector3.RIGHT, 4: Vector3.LEFT, 2: Vector3.BACK, 5: Vector3.FORWARD}
## Modèle Blender : 1 en haut, 6 en bas, 3 vers +X, 4 vers −X, 2 vers +Z, 5 vers −Z (comme `FACES`).
const MODELE: String = "res://assets/modeles/de.glb"
## Arête du modèle (m).
const TAILLE: float = 1.25
## Côté du dé à l’écran (px du canevas) et profondeur (m) où il est dessiné, devant tout le décor.
const COTE_PX: float = 140.0
const PROFONDEUR: float = 3.0
## Sommet de l’arc du lancer à l’écran (px).
const ARC_PX: float = 36.0
## Rayon du dé dans sa pire orientation (px), contour compris : c’est lui qui doit tenir dans la zone d’action.
const RAYON_PX: float = COTE_PX * 0.8661 + 6.0
## Espace entre la tête du pion et le bas du dé (px).
const ECART_TETE_PX: float = 8.0
## Sommet de l’arc dans le repère du dé (m).
const HAUTEUR_ARC: float = ARC_PX * TAILLE / COTE_PX

## Le déroulé, en parts de la durée du lancer.
const APPARITION: float = 0.07
const FACE_OPPOSEE: float = 0.95 / 3.0    # deux quarts de tour avant la fin
const FACE_MONTREE: float = 1.15 / 3.0    # un quart de tour avant la fin : l’autre face, bien visible
## Jamais après 65 % : le téléphone du lanceur montre son chiffre à 75 % de la durée, la télé doit l’avoir donné avant.
const ARRET: float = 1.75 / 3.0
const REBOND: float = 1.85 / 3.0
const DISPARITION: float = 2.85 / 3.0
## Part de l’hésitation où il commence à tomber : avant, il monte sur son arête ; après, il bascule.
const CHUTE: float = 0.72
## Le fichier `de_roule.ogg` donne son dernier choc à 0,9 s : il part assez tôt pour qu’il tombe sur `FACE_MONTREE`. Ensuite, plus un
## bruit jusqu’au « toc » de l’arrêt.
const DERNIER_CHOC_S: float = 0.9
## Freinage du roulement (quarts de tour) : vitesse continue avec la suite, environ 12 quarts de tour au total.
const FREINAGE: float = 0.23
## Le dé des paris, quand il y en a deux : un liseré clair, cerné de nuit pour se voir sur le sable comme sur l’herbe (px).
const LISERE_CLAIR_PX: float = 13.0
const LISERE_NUIT_PX: float = 17.0
const LAMPE: Color = Color("FFF3D6")

var valeur_affichee: int = 0
var _cube: Node3D
var _tween: Tween
var _camera: Camera3D = null
var _porteur: Pion = null
var _decalage_px: float = 0.0
var _groupe_px: float = 0.0       # décalage du dé le plus écarté, quand on en lance plusieurs
var _q_fin: Quaternion            # posé sur sa valeur
var _bascule: Vector3 = Vector3.RIGHT    # axe des derniers quarts de tour : une arête du dé posé, horizontale à l’écran
var _vrille: Vector3 = Vector3.UP # chaque dé roule à sa façon…
var _tours: float = 1.0           # … et cette vrille s’éteint avant les dernières faces
var _hesite: bool = true
var _liseres: Array[MeshInstance3D] = []
static var _corps: Mesh = null    # le même pour tous les dés
## Vrai pendant un lancer. À lire à la place de `visible` : le plateau rend visibles tous ses enfants quand il
## remplace le quai, et le dé masqué passait alors pour un dé lancé (le nom du premier joueur ne s’affichait pas).
var en_jeu: bool = false:
	set(v):
		en_jeu = v
		if _cube != null:
			_cube.visible = v


func _ready() -> void:
	_cube = Node3D.new()
	add_child(_cube)
	var modele: Node3D = OutilsMesh.modele(MODELE, true, 4.0)
	for n: Node in modele.find_children("*", "MeshInstance3D", true, false):
		(n as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF    # tout près de la caméra : pas d’ombre au sol
	_cube.add_child(modele)
	en_jeu = false
	set_process(false)


## Accroche le dé au-dessus de la tête de `porteur`, vu par `camera`. `decalage_px` : côté (deux dés).
func ancrer(camera: Camera3D, porteur: Pion, decalage_px: float = 0.0, groupe_px: float = -1.0) -> void:
	_camera = camera
	_porteur = porteur
	_decalage_px = decalage_px
	_groupe_px = groupe_px if groupe_px >= 0.0 else absf(decalage_px)
	_suivre_ecran()
	set_process(true)


## Centre du dé à l’écran (pur, testé) pour une tête de pion vue en `tete` : au-dessus d’elle, et toujours assez
## bas pour que le sommet de l’arc reste dans la zone d’action.
static func centre_ecran(tete: Vector2, decalage_px: float, taille_ecran: Vector2, groupe_px: float = -1.0) -> Vector2:
	var zone: Rect2 = ZoneEcran.action(taille_ecran)
	zone.position.y += ARC_PX
	zone.size.y -= ARC_PX
	# plusieurs dés : chacun garde sa place à côté des autres, même au bord de l’écran
	var demi: Vector2 = Vector2(RAYON_PX + (groupe_px if groupe_px >= 0.0 else absf(decalage_px)), RAYON_PX)
	var milieu: Vector2 = ZoneEcran.borner(tete - Vector2(0.0, ECART_TETE_PX + RAYON_PX), demi, zone)
	return milieu + Vector2(decalage_px, 0.0)


## Place occupée à l’écran par tous les dés du lancer, arc compris, quand le dé est ancré (les pseudos l’évitent).
func rect_ecran(taille_ecran: Vector2) -> Rect2:
	if _camera == null or _porteur == null or not is_instance_valid(_porteur):
		return Rect2()
	var c: Vector2 = centre_ecran(EtiquettesPions.point_tete(_camera, _porteur), _decalage_px, taille_ecran, _groupe_px)
	c.x -= _decalage_px
	var demi: Vector2 = Vector2(RAYON_PX + _groupe_px, RAYON_PX)
	return Rect2(c - demi - Vector2(0.0, ARC_PX), demi * 2.0 + Vector2(0.0, ARC_PX))


func _process(_delta: float) -> void:
	_suivre_ecran()


func _suivre_ecran() -> void:
	if _camera == null or _porteur == null or not is_instance_valid(_porteur) or not _camera.is_inside_tree():
		return
	var ecran: Vector2 = _camera.get_viewport().get_visible_rect().size
	var tete: Vector2 = EtiquettesPions.point_tete(_camera, _porteur)
	var m_par_px: float = 2.0 * PROFONDEUR * tan(deg_to_rad(_camera.fov) * 0.5) / ecran.y
	var base: Basis = _camera.global_basis.orthonormalized().scaled_local(Vector3.ONE * COTE_PX * m_par_px / TAILLE)
	global_transform = Transform3D(base, _camera.project_position(centre_ecran(tete, _decalage_px, ecran, _groupe_px), PROFONDEUR))


## Instant de l’arrêt (s) après le début du lancer.
static func arret_s() -> float:
	return Rythme.duree("de") * ARRET


## Instant (s) où part le son du roulement.
static func roulement_s() -> float:
	return maxf(Rythme.duree("de") * FACE_MONTREE - DERNIER_CHOC_S, 0.0)


## Quarts de tour qui restent au dé avant sa valeur, à la part `u` du lancer (pur, testé). Ne remonte jamais : le dé n’est
## pas passé par sa valeur avant de s’y arrêter.
static func quarts_restants(u: float, hesite: bool = true) -> float:
	var q: float = 0.0
	if u < FACE_MONTREE:
		var t: float = (FACE_OPPOSEE - u) / (FACE_MONTREE - FACE_OPPOSEE)
		q = 2.0 + t + (FREINAGE * t * t if t > 0.0 else 0.0)
	elif u < ARRET:
		var w: float = (u - FACE_MONTREE) / (ARRET - FACE_MONTREE)
		var chute: float = maxf(w - CHUTE, 0.0) / (1.0 - CHUTE)
		q = 1.0 - 0.5 * smoothstep(0.0, CHUTE, w) - 0.5 * chute * chute
	return q if hesite else maxf(q - 1.0, 0.0)


## Hauteur du dé (m) au-dessus de sa place : deux bonds pendant qu’il roule, puis ce que lui impose l’arête sur laquelle il
## bascule. Jamais plus haut que `HAUTEUR_ARC`, la place que lui garde l’écran.
static func hauteur(u: float, hesite: bool = true) -> float:
	if u < FACE_OPPOSEE:
		var x: float = u / FACE_OPPOSEE
		var bond: float = x / 0.62 if x < 0.62 else (x - 0.62) / 0.38
		return HAUTEUR_ARC * (1.0 if x < 0.62 else 0.4) * 4.0 * bond * (1.0 - bond)
	var angle: float = quarts_restants(u, hesite) * PI * 0.5
	return TAILLE * 0.5 * (absf(sin(angle)) + absf(cos(angle)) - 1.0)


## Frappe le dé : il jaillit, roule, hésite et s’arrête sur `valeur`, face vers la caméra (d’angle `yaw_deg` si le dé n’est
## pas ancré à l’écran). Sans `hesite`, il se pose directement. Émet `fini` après la durée du rythme.
func lancer(valeur: int, yaw_deg: float = 0.0, hesite: bool = true) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	en_jeu = true
	valeur_affichee = valeur
	_hesite = hesite
	var total: float = Rythme.duree("de")
	_orienter(valeur, yaw_deg)
	_cube.scale = Vector3.ZERO
	_avancer(0.0)
	var arret: float = ARRET if hesite else FACE_MONTREE
	_tween = create_tween()
	_tween.tween_method(_avancer, 0.0, arret, arret * total)
	_tween.parallel().tween_property(_cube, "scale", Vector3.ONE, APPARITION * total).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween.parallel().tween_callback(roule.emit).set_delay(roulement_s())
	_tween.tween_callback(frappe.emit)
	var saut: float = (REBOND - ARRET) * total
	_tween.tween_property(_cube, "position:y", HAUTEUR_ARC * 0.3, saut * 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_tween.tween_property(_cube, "position:y", 0.0, saut * 0.6).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	_tween.tween_interval((DISPARITION - arret) * total - saut)
	_tween.tween_property(_cube, "scale", Vector3.ZERO, (1.0 - DISPARITION) * total).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	_tween.tween_callback(_terminer)


## Position finale, et l’arête autour de laquelle il y arrive : l’autre face est donc toujours une vraie voisine de la bonne,
## posée exactement comme elle.
func _orienter(valeur: int, yaw_deg: float) -> void:
	var n: Vector3 = FACES[clampi(valeur, 1, 6)]
	# la face gagnante regarde la caméra, un peu vers le haut : on voit aussi le dessus, sans hésiter sur la valeur
	var ancre: bool = _camera != null
	var yaw: float = 0.0 if ancre else deg_to_rad(yaw_deg)
	var pente: float = deg_to_rad(-14.0 if ancre else 32.0)
	var vers_cam: Vector3 = (Vector3(sin(yaw), 0.0, cos(yaw)) * cos(pente) + Vector3(0, sin(pente), 0)).normalized()
	var finale: Basis = Basis(Quaternion(n, vers_cam)) * Basis(n, (randi() % 4) * PI * 0.5)
	finale = Basis(Vector3.UP, deg_to_rad(12.0)) * Basis(vers_cam, deg_to_rad(6.0)) * finale
	_q_fin = finale.get_rotation_quaternion()
	var droite: Vector3 = Vector3(cos(yaw), 0.0, -sin(yaw))
	_bascule = droite
	var mieux: float = 0.0
	for axe: Vector3 in [Vector3.RIGHT, Vector3.UP, Vector3.BACK]:
		if absf(axe.dot(n)) < 0.5 and absf((_q_fin * axe).dot(droite)) > mieux:
			mieux = absf((_q_fin * axe).dot(droite))
			_bascule = _q_fin * axe
	if randf() < 0.5:
		_bascule = -_bascule
	_vrille = Vector3(randf_range(-0.8, 0.8), 1.0, randf_range(-0.6, 0.6)).normalized() * (1.0 if randf() < 0.5 else -1.0)
	_tours = randf_range(0.8, 1.4)


## Le dé des paris porte un liseré clair ; les autres dés du même lancer, non.
func distinguer(oui: bool) -> void:
	if oui and _liseres.is_empty() and OutilsMesh.contours_actifs:
		for n: Node in _cube.find_children("*", "MeshInstance3D", true, false):
			if _corps == null:
				_corps = _sans_les_points((n as MeshInstance3D).mesh)
			for bord: Array in [[LISERE_CLAIR_PX, LAMPE], [LISERE_NUIT_PX, OutilsMesh.NUIT]]:
				var m: MeshInstance3D = MeshInstance3D.new()
				m.mesh = _corps
				var trait_: ShaderMaterial = OutilsMesh.materiau_contour(bord[0])
				trait_.set_shader_parameter("couleur", bord[1])
				m.material_override = trait_
				m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				n.add_child(m)
				_liseres.append(m)
	for m: MeshInstance3D in _liseres:
		m.visible = oui


## Le corps clair du dé, sans ses points en relief : leur contour élargi salirait le liseré.
static func _sans_les_points(mesh: Mesh) -> Mesh:
	var a: Array = mesh.surface_get_arrays(0)
	var teintes: PackedColorArray = a[Mesh.ARRAY_COLOR]
	var corps: PackedInt32Array = PackedInt32Array()
	var tous: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	for i: int in range(0, tous.size(), 3):
		if teintes[tous[i]].get_luminance() > 0.3:
			corps.append_array(tous.slice(i, i + 3))
	var res: ArrayMesh = ArrayMesh.new()
	var b: Array = []
	b.resize(Mesh.ARRAY_MAX)
	b[Mesh.ARRAY_VERTEX] = a[Mesh.ARRAY_VERTEX]
	b[Mesh.ARRAY_NORMAL] = a[Mesh.ARRAY_NORMAL]
	b[Mesh.ARRAY_INDEX] = corps
	res.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, b)
	return OutilsMesh.avec_normales_lissees(res)


func est_distingue() -> bool:
	return not _liseres.is_empty() and _liseres[0].visible


## Abandonne le lancer en cours : tween tué, dé masqué, sans émettre `fini` (l’appelant a renoncé à l’attendre).
func interrompre() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = null
	en_jeu = false
	set_process(false)


## Image du lancer à la part `u` de sa durée.
func _avancer(u: float) -> void:
	var elan: float = maxf(1.0 - u / FACE_OPPOSEE, 0.0)
	_cube.quaternion = Quaternion(_bascule, -quarts_restants(u, _hesite) * PI * 0.5) * Quaternion(_vrille, elan * elan * TAU * _tours) * _q_fin
	_cube.position.y = hauteur(u, _hesite)


func _terminer() -> void:
	en_jeu = false
	set_process(false)
	fini.emit()
