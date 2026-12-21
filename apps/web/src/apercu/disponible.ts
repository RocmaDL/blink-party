/** Les pages /apercu/** (fixtures) n’existent qu’en développement, sauf si BLINK_APERCU=1 les réactive. */
export function apercuDisponible(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.BLINK_APERCU === "1";
}
