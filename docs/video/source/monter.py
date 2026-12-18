"""Montage de la vidéo de présentation de Blink Party (ffmpeg piloté par Python).

python3 monter.py plans      -> rend chaque plan dans plans/NN.mp4 (1920 x 1080, 30 i/s, sans son)
python3 monter.py image      -> assemble les plans et pose les transitions « paupières »
python3 monter.py son        -> mixe musique, voix et bruitages (numpy) dans son.wav
python3 monter.py final      -> réunit image et son dans blink-party-presentation.mp4
"""
from __future__ import annotations

import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

V = Path(__file__).resolve().parent
SONS = Path("/home/rocma/Dev/BlinkParty/assets-son")
FPS = 30
SR = 48000
MESURE = 2.4  # 100 BPM, 4 temps

TIMELINE = json.loads((V / "timeline.json").read_text(encoding="utf-8"))


def ff(*args: str) -> None:
    cmd = ["ffmpeg", "-v", "error", "-y", *args]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(" ".join(cmd))
        print(r.stderr[-3000:])
        raise SystemExit(1)


SORTIE_VIDEO = ["-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-an"]

# ---------------------------------------------------------------- briques de filtres

def zoom_lent(entree: str, sortie: str, d: float, z0=1.0, z1=1.08, cx=0.5, cy=0.5) -> str:
    """Zoom lent et fluide (calcul en 4K puis réduction) sur une source 1920 x 1080."""
    n = int(round(d * FPS))
    return (f"[{entree}]scale=3840:2160:flags=lanczos,"
            f"zoompan=z='{z0}+({z1}-{z0})*on/{max(n - 1, 1)}':"
            f"x='({cx})*(iw-iw/zoom)':y='({cy})*(ih-ih/zoom)':d=1:s=1920x1080:fps={FPS}[{sortie}]")


def telephone(entree: str, sortie: str, echelle=1.0) -> str:
    """Écran 390 x 844 -> téléphone cadré 470 x 960 (masque arrondi + cadre), mis à l’échelle."""
    w, h = int(470 * echelle) // 2 * 2, int(960 * echelle) // 2 * 2
    return (f"[{entree}]scale=434:940:flags=lanczos,crop=434:924:0:4,format=rgba[ecr_{sortie}];"
            f"[ecr_{sortie}][msk_{sortie}]alphamerge[ecrm_{sortie}];"
            f"[ecrm_{sortie}]pad=470:960:18:18:color=black@0[pad_{sortie}];"
            f"[pad_{sortie}][cad_{sortie}]overlay=0:0,scale={w}:{h}:flags=lanczos[{sortie}]")


def glisse_x(depart: float, arrivee: float, t0: float, d=0.55) -> str:
    """Expression x(t) : glissement amorti (cubique) de depart à arrivee à partir de t0."""
    p = f"min(1,max(0,(t-{t0})/{d}))"
    return f"'{depart}+({arrivee}-{depart})*(1-pow(1-{p},3))'"


def entrees_telephone(nom: str) -> list[str]:
    return ["-i", str(V / "masque.png"), "-i", str(V / "cadre.png")]


# ---------------------------------------------------------------- plans

def plan_motion(p: dict, sortie: Path) -> None:
    ff("-ss", str(p.get("debut", 0)), "-t", str(p["duree"]), "-i", str(V / "rendu" / f"{p['scene']}.mp4"),
       "-vf", f"fps={FPS},format=yuv420p", *SORTIE_VIDEO, str(sortie))


def source_video(i: int, spec: dict, d: float, etiquette: str) -> tuple[list[str], str]:
    """Entrée ffmpeg n° i : extrait de source, accéléré (vitesse), gel de la première image (gel, en s),
    ou suite de morceaux [[début, durée], ...] mis bout à bout."""
    vit = spec.get("vitesse", 1.0)
    gel = spec.get("gel", 0.0)
    if "morceaux" in spec:
        args, parts = [], []
        for k, (deb, du) in enumerate(spec["morceaux"]):
            args += ["-ss", str(deb), "-t", str(du), "-i", str(V / spec["source"])]
            parts.append(f"[{i + k}:v]fps={FPS},setpts=PTS-STARTPTS,trim=duration={du}[{etiquette}m{k}]")
        n = len(spec["morceaux"])
        fc = ";".join(parts) + ";" + "".join(f"[{etiquette}m{k}]" for k in range(n)) + f"concat=n={n}:v=1:a=0[{etiquette}]"
        return args, fc
    longueur = (d - gel) * vit + 0.3
    args = ["-ss", str(spec["debut"]), "-t", str(longueur), "-i", str(V / spec["source"])]
    fc = f"[{i}:v]setpts=(PTS-STARTPTS)/{vit},fps={FPS}"
    if gel:
        fc += f",tpad=start_duration={gel}:start_mode=clone"
    return args, fc + f"[{etiquette}]"


def nb_entrees(spec: dict) -> int:
    return len(spec["morceaux"]) if "morceaux" in spec else 1


def plan_plateau(p: dict, sortie: Path) -> None:
    """Capture Godot plein écran avec zoom lent ; téléphones en incrustation (entrée et sortie glissées)."""
    d = p["duree"]
    vit = p.get("vitesse", 1.0)
    args = ["-ss", str(p["debut"]), "-t", str(d * vit + 0.3), "-i", str(V / p["source"])]
    fc = [f"[0:v]setpts=(PTS-STARTPTS)/{vit},fps={FPS}[src]",
          zoom_lent("src", "fond", d, p.get("z0", 1.0), p.get("z1", 1.07), p.get("cx", 0.5), p.get("cy", 0.5))]
    dernier, i = "fond", 1
    for k, t in enumerate(p.get("tels", [])):
        a, f = source_video(i, t, d, f"tsrc{k}")
        args += a
        fc.append(f)
        i += nb_entrees(t)
        args += ["-i", str(V / "masque.png"), "-i", str(V / "cadre.png")]
        fc.append(f"[{i}:v]format=gray,scale=434:924[msk_t{k}]")
        fc.append(f"[{i + 1}:v]format=rgba[cad_t{k}]")
        i += 2
        fc.append(f"[tsrc{k}]setpts=PTS+{t['entree']}/TB[tdec{k}]")
        ech = t.get("echelle", 0.72)
        fc.append(telephone(f"tdec{k}", f"t{k}", ech))
        x_fin = 1920 - int(470 * ech) - 56
        x = glisse_x(1940, x_fin, t["entree"])[1:-1]
        so = t["sortie"]
        x = f"if(lt(t,{so}),{x},{x_fin}+(1940-{x_fin})*pow(min(1,(t-{so})/0.45),3))"
        fc.append(f"[{dernier}][t{k}]overlay=x='{x}':y={t.get('y', 70)}:enable='between(t,{t['entree']},{so + 0.5})':eof_action=pass[o{k}]")
        dernier = f"o{k}"
    ff(*args, "-filter_complex", ";".join(fc), "-map", f"[{dernier}]", "-t", str(d), *SORTIE_VIDEO, str(sortie))


def plan_duo(p: dict, sortie: Path) -> None:
    """Télé (cadrée) à gauche et téléphone à droite sur le ciel étoilé."""
    d = p["duree"]
    tv, tl = p["tele"], p["tel"]
    args = ["-stream_loop", "-1", "-t", str(d + 0.3), "-i", str(V / "rendu" / "fond.mp4")]
    fc = [f"[0:v]fps={FPS},setpts=PTS-STARTPTS[ciel]"]
    a, f = source_video(1, tv, d, "tvsrc")
    args += a
    fc.append(f)
    i = 1 + nb_entrees(tv)
    a, f = source_video(i, tl, d, "telsrc")
    args += a
    fc.append(f)
    i += nb_entrees(tl)
    args += ["-i", str(V / "masque.png"), "-i", str(V / "cadre.png")]
    tw, th = 1300, 732
    fc += [f"[{i}:v]format=gray,scale=434:924[msk_tel]",
           f"[{i + 1}:v]format=rgba[cad_tel]",
           f"[tvsrc]scale={tw}:{th}:flags=lanczos,pad={tw + 16}:{th + 16}:8:8:color=0x2A3794[tv]",
           telephone("telsrc", "tel", 0.92),
           f"[ciel][tv]overlay=x={glisse_x(-1400, 64, 0, 0.6)}:y=170[a]",
           f"[a][tel]overlay=x={glisse_x(1940, 1920 - 432 - 70, tl.get('entree', 0.25), 0.6)}:y=100[sortie]"]
    ff(*args, "-filter_complex", ";".join(fc), "-map", "[sortie]", "-t", str(d), *SORTIE_VIDEO, str(sortie))


def plan_tele(p: dict, sortie: Path) -> None:
    """Écran de télé plein cadre (navigateur), zoom lent ; morceaux enchaînés."""
    d = p["duree"]
    a, f = source_video(0, p, d, "cc")
    fc = [f, zoom_lent("cc", "z", d, p.get("z0", 1.0), p.get("z1", 1.05), p.get("cx", 0.5), p.get("cy", 0.5))]
    ff(*a, "-filter_complex", ";".join(fc), "-map", "[z]", "-t", str(d), *SORTIE_VIDEO, str(sortie))


CONSTRUCTEURS = {"motion": plan_motion, "plateau": plan_plateau, "duo": plan_duo, "tele": plan_tele}


def rendre_plans(selection: list[str] | None = None) -> None:
    (V / "plans").mkdir(exist_ok=True)
    for i, p in enumerate(TIMELINE["plans"]):
        if selection and p["nom"] not in selection:
            continue
        sortie = V / "plans" / f"{i:02d}-{p['nom']}.mp4"
        CONSTRUCTEURS[p["type"]](p, sortie)
        print("plan", sortie.name, p["duree"], "s")


def assembler_image() -> None:
    plans = [V / "plans" / f"{i:02d}-{p['nom']}.mp4" for i, p in enumerate(TIMELINE["plans"])]
    # transitions : paupières centrées sur chaque coupe (fermées à la 8e image sur 18)
    coupes, t = [], 0.0
    for p in TIMELINE["plans"][:-1]:
        t += p["duree"]
        if p.get("transition", True):
            coupes.append(t)
    # piste unique de transitions : liens vers les images des paupières, image 0 (transparente) ailleurs
    piste = V / "rendu" / "piste-paupieres"
    if piste.exists():
        for f in piste.iterdir():
            f.unlink()
    piste.mkdir(exist_ok=True)
    total = int(round(sum(p["duree"] for p in TIMELINE["plans"]) * FPS))
    src = V / "rendu" / "paupiere"
    carte = {}
    for c in coupes:
        ferme = int(round(c * FPS))
        for k in range(18):
            carte[ferme - 8 + k] = k
    for f in range(total):
        (piste / f"{f:05d}.png").symlink_to(src / f"{carte.get(f, 0):05d}.png")
    args = []
    for x in plans:
        args += ["-i", str(x)]
    n = len(plans)
    fc = "".join(f"[{k}:v]setpts=PTS-STARTPTS,format=yuv420p[c{k}];" for k in range(n))
    fc += "".join(f"[c{k}]" for k in range(n)) + f"concat=n={n}:v=1:a=0,setpts=N/(30*TB)[m];"
    fc += f"[{n}:v]format=rgba,setpts=N/(30*TB)[p];[m][p]overlay=eof_action=pass[v]"
    ff(*args, "-framerate", str(FPS), "-i", str(piste / "%05d.png"), "-filter_complex", fc,
       "-map", "[v]", *SORTIE_VIDEO, str(V / "image.mp4"))
    print("coupes :", [round(c, 2) for c in coupes])


# ---------------------------------------------------------------- son

def lire(chemin: Path, gain_db=0.0) -> np.ndarray:
    """Décode n’importe quel fichier audio en stéréo 48 kHz float."""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(chemin), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype="<f4").reshape(-1, 2).copy() * (10 ** (gain_db / 20))


def poser(piste: np.ndarray, x: np.ndarray, t: float) -> None:
    i = int(t * SR)
    if i >= len(piste):
        return
    n = min(len(x), len(piste) - i)
    piste[i:i + n] += x[:n]


def mixer_son() -> None:
    duree = sum(p["duree"] for p in TIMELINE["plans"]) + 0.5
    n = int(duree * SR)
    voix, bruits = np.zeros((n, 2)), np.zeros((n, 2))
    musique = lire(V / "musique.wav")[:n]
    musique = np.pad(musique, ((0, n - len(musique)), (0, 0)))
    actif = np.zeros(n)
    for v in TIMELINE["voix"]:
        x = lire(V / "vo" / f"vo{v['n']:02d}.wav", v.get("gain", 0.0))
        poser(voix, x, v["t"])
        i = int(v["t"] * SR)
        actif[i:i + len(x)] = 1
    for b in TIMELINE["bruits"]:
        poser(bruits, lire(SONS / f"{b['son']}.ogg", b.get("gain", -8.0)), b["t"])
    # ducking : la musique baisse de 13 dB sous la voix, avec attaque 0,25 s et relâche 0,6 s
    env = np.convolve(actif, np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")
    env = np.maximum(env, np.convolve(actif, np.ones(int(0.6 * SR)) / int(0.6 * SR), mode="same"))
    gain = 10 ** (-13 * np.clip(env * 1.4, 0, 1) / 20)
    mix = musique * gain[:, None] * 0.8 + voix * 1.0 + bruits
    # fondu final
    f = int(1.5 * SR)
    mix[-f:] *= np.linspace(1, 0, f)[:, None]
    pcm = (np.clip(mix, -1, 1) * 32767).astype("<i2")
    with wave.open(str(V / "son-brut.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    # normalisation en deux passes : -14 LUFS intégré, crête -1 dBTP
    ff("-i", str(V / "son-brut.wav"), "-af", "loudnorm=I=-14:TP=-1.0:LRA=11", "-ar", str(SR), str(V / "son.wav"))
    print("son.wav", round(duree, 1), "s")


def final() -> None:
    ff("-i", str(V / "image.mp4"), "-i", str(V / "son.wav"), "-map", "0:v", "-map", "1:a",
       "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
       str(V / "blink-party-presentation.mp4"))
    print("blink-party-presentation.mp4")


if __name__ == "__main__":
    etape = sys.argv[1]
    if etape == "plans":
        rendre_plans(sys.argv[2:] or None)
    elif etape == "image":
        assembler_image()
    elif etape == "son":
        mixer_son()
    elif etape == "final":
        final()
