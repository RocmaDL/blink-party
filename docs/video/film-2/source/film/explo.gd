extends Ile
## Repérage : chaque vue = une case, un angle.
const VUES: Array = [["P12", -90.0], ["P14", -90.0], ["P16", -60.0], ["P19", 180.0], ["P21", 180.0], ["P23", 180.0], ["P28", 90.0], ["P31", 90.0], ["P33", 90.0], ["C0", 0.0], ["C0", 180.0], ["P25", 160.0]]
func duree() -> float:
	return 30.0
func preparer() -> void:
	await monter({"anneau": "P08"})
func image(x: float, _dt: float) -> void:
	sans_interface()
	var v: Array = VUES[clampi(int(x), 0, VUES.size() - 1)]
	if not plateau.donnees.a_case(v[0]):
		return
	orbite(case_(v[0]) + Vector3(0, 1.4, 0), 11.5, v[1], 14.0)
