#!/usr/bin/env python3
"""Banc d’essai Safari : ouvre les écrans de /apercu dans WebKitGTK (le moteur de Safari), sans fenêtre ni son.

Ce banc dit ce que le MOTEUR fait : erreurs JavaScript, mise en page, débordements. Il ne remplace pas un vrai iPhone pour
le son, le clavier, le plein écran et les barres de Safari.

  xvfb-run -a python3 outils/safari/banc.py --base http://localhost:3190 --sortie /tmp/safari --ids tel-blind,tel-balade-carte
  options : --formats iphone,ipad  --part 1/3 (une part sur trois, pour lancer trois bancs à la fois)  --sans-photo
"""
import argparse, json, os, sys
import gi

gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import GLib, Gtk, WebKit2  # noqa: E402

IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
# Hauteurs utiles, barres de Safari dépliées.
FORMATS = {
    "iphone-se": (375, 553), "iphone": (390, 664),
    "ipad-mini": (744, 1026), "ipad": (820, 1086), "ipad-couche": (1180, 726), "ipad-pro-couche": (1366, 930),
    "android": (800, 1180), "android-couche": (1280, 700), "ipad-moitie": (590, 726),
    "tele": (1920, 1080), "tele-ipad": (1180, 746),
}
# Avant la page : on note les erreurs, et on retire ce que Safari n’a pas.
ESPION = """
window.__pannes = [];
const noter = (t, m) => window.__pannes.length < 20 && window.__pannes.push(t + ' : ' + String(m).slice(0, 300));
addEventListener('error', (e) => noter('erreur', e.message || (e.target && (e.target.src || e.target.href)) || '?'), true);
addEventListener('unhandledrejection', (e) => noter('promesse', (e.reason && (e.reason.stack || e.reason.message)) || e.reason));
const err = console.error; console.error = (...a) => { noter('console', a.map(String).join(' ')); err.apply(console, a); };
delete Navigator.prototype.vibrate;
"""
MESURE = """(() => {
  const L = innerWidth, H = innerHeight, nom = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const visible = (e) => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && !e.closest('[aria-hidden=true]'); };
  const dehors = [], coupes = [], petits = [];
  let large = 0;
  for (const e of document.querySelectorAll('button, input, a, p, h1, h2, b, span, li, img')) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || !visible(e)) continue;
    if (r.left < -1 || r.right > L + 1) dehors.push(nom(e) + ' ' + Math.round(r.left) + '→' + Math.round(r.right));
    if (e.matches('button, a, input')) {
      if (r.height < 40 || r.width < 40) petits.push(nom(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
      large = Math.max(large, r.width);
    }
    if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && getComputedStyle(e).overflow !== 'visible') coupes.push(nom(e) + ' « ' + e.textContent.slice(0, 40) + ' »');
  }
  return JSON.stringify({ pannes: window.__pannes || [], deborde: document.documentElement.scrollWidth > L, dehors: dehors.slice(0, 6), coupes: coupes.slice(0, 6), petits: petits.slice(0, 6), boutonMax: Math.round(large), vide: document.body.innerText.trim().length === 0 });
})()"""


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--base", default="http://localhost:3190")
    a.add_argument("--sortie", required=True)
    a.add_argument("--ids", required=True, help="écrans séparés par des virgules, ou @fichier")
    a.add_argument("--formats", default="iphone-se,iphone,ipad,ipad-couche")
    a.add_argument("--part", default="1/1")
    a.add_argument("--repos", type=int, default=1100, help="attente après le chargement, en ms")
    a.add_argument("--sans-photo", action="store_true")
    o = a.parse_args()
    ids = open(o.ids[1:]).read().split() if o.ids.startswith("@") else o.ids.split(",")
    k, n = (int(x) for x in o.part.split("/"))
    ids = ids[k - 1 :: n]
    formats = o.formats.split(",")
    os.makedirs(o.sortie, exist_ok=True)

    vues = WebKit2.UserContentManager()
    vues.add_script(WebKit2.UserScript.new(ESPION, WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
    vue = WebKit2.WebView(user_content_manager=vues, is_muted=True)
    r = vue.get_settings()
    r.set_user_agent(IPHONE)
    r.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
    fen = Gtk.OffscreenWindow()
    fen.add(vue)
    fen.show_all()
    boucle = GLib.MainLoop()
    file = [(i, f) for i in ids for f in formats]
    resultats = open(os.path.join(o.sortie, f"mesures-{k}.jsonl"), "w")
    etat = {"id": None, "garde": 0}

    def taille(f: str) -> None:
        l, h = FORMATS[f]
        vue.set_size_request(l, h)
        fen.set_default_size(l, h)
        fen.resize(l, h)

    def suivant() -> bool:
        if not file:
            resultats.close()
            boucle.quit()
            return False
        i, f = file[0]
        taille(f)
        if etat["id"] != i:
            etat["id"] = i
            vue.load_uri(f"{o.base}/apercu/{i}")
            etat["garde"] = GLib.timeout_add(25000, abandon, i)
        else:
            GLib.timeout_add(350, mesurer)
        return False

    def abandon(i: str) -> bool:
        if etat["id"] == i and file and file[0][0] == i:
            print(i, "PAS CHARGÉ en 25 s", flush=True)
            while file and file[0][0] == i:
                file.pop(0)
            etat["garde"] = 0
            suivant()
        return False

    def charge(_v, ev) -> None:
        if ev == WebKit2.LoadEvent.FINISHED and etat["garde"]:
            GLib.source_remove(etat["garde"])
            etat["garde"] = 0
            GLib.timeout_add(o.repos, mesurer)

    def mesurer() -> bool:
        vue.evaluate_javascript(MESURE, -1, None, None, None, mesure_finie, None)
        return False

    def mesure_finie(v, res, _d) -> None:
        i, f = file[0]
        try:
            m = json.loads(v.evaluate_javascript_finish(res).to_string())
        except Exception as e:  # la page a planté : c’est justement ce qu’on cherche
            m = {"pannes": [f"mesure impossible : {e}"]}
        resultats.write(json.dumps({"id": i, "format": f, **m}, ensure_ascii=False) + "\n")
        resultats.flush()
        if o.sans_photo:
            passer()
        else:
            vue.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, photo, None)

    def photo(v, res, _d) -> None:
        i, f = file[0]
        try:
            v.get_snapshot_finish(res).write_to_png(os.path.join(o.sortie, f"{i}.{f}.png"))
        except Exception as e:
            print(i, f, "photo ratée :", e, flush=True)
        passer()

    def passer() -> None:
        file.pop(0)
        GLib.idle_add(suivant)

    vue.connect("load-changed", charge)
    vue.connect("web-process-terminated", lambda _v, raison: print(etat["id"], "PAGE PLANTÉE", raison, flush=True))
    GLib.idle_add(suivant)
    boucle.run()


if __name__ == "__main__":
    sys.exit(main())
