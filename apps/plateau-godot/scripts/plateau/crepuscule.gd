class_name Crepuscule
extends Node
## Le soir tombe sur le dernier quart de la partie : le soleil devient chaud, le ciel vire au
## prune et le couchant luit au bas de l’image, en douceur. Les
## couleurs des cases restent reconnaissables, l’interface ne change pas.

const JOUR: Dictionary = {"soleil": Color(1.0, 1.0, 1.0), "fond": Color(0.0784, 0.1255, 0.4314), "fond_bas": Color(0.0549, 0.0863, 0.3216)}
const SOIR: Dictionary = {"soleil": Color(1.0, 0.86, 0.83), "fond": Color("3A2170"), "fond_bas": Color("43216B")}

## 0 : plein jour ; 1 : crépuscule.
var part: float = 0.0
var _soleil: DirectionalLight3D
var _ciel: ShaderMaterial
var _mouvement: Tween


func preparer(soleil: DirectionalLight3D, ciel: ShaderMaterial) -> void:
	_soleil = soleil
	_ciel = ciel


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
	_soleil.light_color = (JOUR["soleil"] as Color).lerp(SOIR["soleil"], p)
	for cle: String in ["fond", "fond_bas"]:
		_ciel.set_shader_parameter(cle, (JOUR[cle] as Color).lerp(SOIR[cle], p))
	_ciel.set_shader_parameter("soir", p)
