import { redirect } from "next/navigation";

// /dev ouvre la vitrine, premier onglet des pages de développement.
export default function PageDev() {
  redirect("/dev/vitrine");
}
