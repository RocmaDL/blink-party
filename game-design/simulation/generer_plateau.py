"""Génère plateaux/anneau-navettes.json (graphe orienté). Usage : python3 generer_plateau.py"""
import json, math, pathlib

ANNEAU = 24
types_anneau = {
 0:"boutique",1:"bleue",2:"rouge",3:"bleue",4:"chaos",5:"bleue",6:"bleue",7:"rouge",8:"boutique",9:"bleue",
 10:"boutique",11:"bleue",12:"chaos",13:"bleue",14:"boutique",15:"rouge",16:"bleue",17:"cadeau",18:"rouge",
 19:"bleue",20:"boutique",21:"bleue",22:"boutique",23:"chaos"}
emplacements = [1,5,9,13,16,21]
navettes = [  # départ, arrivée, types des 2 cases
 (1,3,14,["bleue","rouge"]),(2,11,22,["chaos","bleue"]),(3,19,6,["vol_blink","bleue"])]
cases, liens = [], []
for i in range(ANNEAU):
    a = 2*math.pi*i/ANNEAU - math.pi/2
    cases.append({"id":f"A{i}","type":types_anneau[i],"x":round(0.5+0.42*math.cos(a),3),"y":round(0.5+0.42*math.sin(a),3),
                  "emplacement_blink": i in emplacements})
    liens.append({"de":f"A{i}","vers":f"A{(i+1)%ANNEAU}"})
for n,dep,arr,ts in navettes:
    ad, aa = 2*math.pi*dep/ANNEAU-math.pi/2, 2*math.pi*arr/ANNEAU-math.pi/2
    pts = []
    for k in (1,2):
        t = k/3
        x = (0.5+0.42*math.cos(ad))*(1-t)+(0.5+0.42*math.cos(aa))*t
        y = (0.5+0.42*math.sin(ad))*(1-t)+(0.5+0.42*math.sin(aa))*t
        pts.append((round(x,3),round(y,3)))
    ids = [f"N{n}a",f"N{n}b"]
    for cid,t,(x,y) in zip(ids,ts,pts):
        cases.append({"id":cid,"type":t,"x":x,"y":y,"emplacement_blink":False})
    liens += [{"de":f"A{dep}","vers":ids[0],"navette":n},{"de":ids[0],"vers":ids[1]},{"de":ids[1],"vers":f"A{arr}","navette_retour":n}]
out = {"id":"anneau-navettes","nom_de_travail":"Anneau et navettes","sens":"horaire (orienté)","regle_liens":"« navette » : lien d’entrée, utilisable en avant seulement si la navette est ouverte ; « navette_retour » : lien de sortie, utilisable à reculons (Demi-tour) seulement si la navette est ouverte",
 "mecanique_centrale":"Trois navettes (raccourcis de 2 cases) ; une seule est ouverte par tour, dans l’ordre 1, 2, 3, 1…",
 "navette_ouverte_au_tour":"((tour - 1) % 3) + 1","cases":cases,"liens":liens,
 "emplacements_blink":[f"A{i}" for i in emplacements]}
p = pathlib.Path(__file__).resolve().parent.parent/"plateaux"/"anneau-navettes.json"
p.write_text(json.dumps(out,ensure_ascii=False,indent=1),encoding="utf-8"); print(p, len(cases),"cases")
