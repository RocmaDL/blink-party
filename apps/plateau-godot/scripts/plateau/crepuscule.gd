class_name Crepuscule
extends Node
## Le soir tombe sur le dernier quart de la partie : le soleil devient chaud, le ciel vire au
## prune et le couchant luit au bas de l’image, en douceur. Les
## couleurs des cases restent reconnaissables, l’interface ne change pas.

## Les deux heures de l’ancien plateau, et celles d’un plateau qui n’en donne pas d’autres (voir `ThemePlateau.ciel`).
const JOUR: Dictionary = {"soleil": Color(1.0, 1.0, 1.0), "fond": Color(0.0784, 0.1255, 0.4314), "fond_bas": Color(0.0549, 0.0863, 0.3216)}
const SOIR: Dictionary = {"soleil": Color(1.0, 0.86, 0.83), "fond": Color("3A2170"), "fond_bas": Color("43216B")}

## Le Chaos arrive : le ciel vire au rouge sang, la lumière aussi. S’ajoute au jour comme au soir.
const CHAOS: Dictionary = {"soleil": Color(1.0, 0.60, 0.56), "fond": Color("5A0A1C"), "fond_bas": Color("2A0510")}
## Le sort n’est pas tombé : presque noir, tendu, sans annoncer ni malheur ni chance. Le violet est déjà au Crépuscule.
const TENDU: Dictionary = {"soleil": Color(0.78, 0.82, 1.0), "fond": Color("080D3A"), "fond_bas": Color("05082A")}
## Bon sort : le ciel passe au vert.
const CHANCE: Dictionary = {"soleil": Color(0.93, 1.0, 0.82), "fond": Color("0F5A2C"), "fond_bas": Color("07331A")}

## 0 : plein jour ; 1 : crépuscule.
var part: float = 0.0
## 0 : rien ; 1 : ciel du Chaos, à la teinte `humeur` (`CHAOS`, `TENDU` ou `CHANCE`).
var rouge: float = 0.0
var humeur: Dictionary = CHAOS
var _jour: Dictionary = JOUR
var _nuit: Dictionary = SOIR
var _mouvement_rouge: Tween
var _soleil: DirectionalLight3D
var _ciel: ShaderMaterial
var _mouvement: Tween


func preparer(soleil: DirectionalLight3D, ciel: ShaderMaterial) -> void:
	_soleil = soleil
	_ciel = ciel


## Les couleurs du plateau, de jour et au Crépuscule (`ThemePlateau.ciel`) ; l’heure qu’il est ne change pas.
func regler_ciel(ciel: Dictionary) -> void:
	_jour = ciel["jour"]
	_nuit = ciel["soir"]
	_regler(part)


func basculer(oui: bool, duree: float) -> void:
	var but: float = 1.0 if oui else 0.0
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	if duree <= 0.0:
		_regler(but)
		return
	_mouvement = create_tween()
	_mouvement.tween_method(_regler, part, but, duree).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)


func _regler(p: float) -> void:
	part = p
	_soleil.light_color = (_jour["soleil"] as Color).lerp(_nuit["soleil"], p).lerp(humeur["soleil"], rouge)
	for cle: String in ["fond", "fond_bas"]:
		_ciel.set_shader_parameter(cle, (_jour[cle] as Color).lerp(_nuit[cle], p).lerp(humeur[cle], rouge))
	_ciel.set_shader_parameter("soir", p * (1.0 - rouge))


## Le ciel rougit (ou prend une autre `teinte`, ou revient à son heure) en `duree` secondes. D’une teinte à l’autre, le
## changement est immédiat : la scène le couvre d’un éclair.
func rougir(oui: bool, duree: float, teinte: Dictionary = CHAOS) -> void:
	if oui:
		humeur = teinte
		_regler_rouge(rouge)
	if _mouvement_rouge != null and _mouvement_rouge.is_valid():
		_mouvement_rouge.kill()
	if duree <= 0.0:
		_regler_rouge(1.0 if oui else 0.0)
		return
	_mouvement_rouge = create_tween()
	_mouvement_rouge.tween_method(_regler_rouge, rouge, 1.0 if oui else 0.0, duree).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)


func _regler_rouge(r: float) -> void:
	rouge = r
	_regler(part)
