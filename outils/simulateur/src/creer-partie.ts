import { Client } from "@colyseus/sdk";

const serveur = process.argv[2] ?? "ws://localhost:2567";
const salle = await new Client(serveur).create("partie", { role: "tele" });
salle.onMessage("etat", () => {});
console.log(salle.roomId);
await salle.leave();
