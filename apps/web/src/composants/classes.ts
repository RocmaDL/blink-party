/** Assemble des classes CSS en ignorant ce qui est vide : classes("bp-x", actif && "bp-x--actif"). */
export function classes(...noms: (string | false | null | undefined)[]): string {
  return noms.filter(Boolean).join(" ");
}
