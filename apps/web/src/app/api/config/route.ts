import { NextResponse, type NextRequest } from "next/server";
import { PORT_SERVEUR, PORT_WEB } from "@blink/shared";
import { VERSION_SITE } from "../../../lib/version-site";

export const dynamic = "force-dynamic";

/** Adresse publique pour le QR code (URL_PUBLIQUE si définie) : l’IP locale du PC (HOST_LAN_IP), même si la Télé est ouverte sur localhost. */
export function GET(requete: NextRequest) {
  const ip = process.env.HOST_LAN_IP?.trim();
  const portServeur = Number(process.env.PORT_SERVEUR) || PORT_SERVEUR;
  const portWeb = Number(process.env.PORT_WEB) || PORT_WEB;
  const fixe = process.env.URL_PUBLIQUE?.trim().replace(/\/+$/, "");
  let urlPublique: string;
  if (fixe) {
    urlPublique = fixe;
  } else if (ip) {
    urlPublique = `http://${ip}:${portWeb}`;
  } else {
    // Repli : l’hôte de la requête (la Télé ouverte sur l’IP locale donne déjà la bonne adresse).
    // Derrière un proxy HTTPS, le protocole d’origine arrive dans x-forwarded-proto.
    const hote = requete.headers.get("host") ?? `localhost:${portWeb}`;
    const brut = requete.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const protocole = brut === "https" || brut === "http" ? brut : "http";
    urlPublique = `${protocole}://${hote}`;
  }
  return NextResponse.json({ urlPublique, portServeur, version: VERSION_SITE }, { headers: { "Cache-Control": "no-store" } });
}
