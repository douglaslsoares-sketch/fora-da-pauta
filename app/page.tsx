import { MenuPrincipal } from "@/components/MenuPrincipal";
import { AberturaHome } from "@/components/AberturaHome";
import { textoInstitucional } from "@/lib/audioInstitucional";
import type { Metadata } from "next";
import styles from "./page.module.css";
import { imagemCompartilhamento } from "@/lib/compartilhamento";

export const metadata: Metadata = {
  title: "Fora da Pauta",
  description: "Comunicação popular e independente: conhecer, entender e agir. Investigamos o que está por trás dos fatos, reconhecemos boas iniciativas e acompanhamos resultados. O Brasil é nosso ponto de partida. A humanidade é nosso horizonte.",
  openGraph: {
    title: "Fora da Pauta",
    description: "Comunicação popular e independente: conhecer, entender e agir. Investigamos o que está por trás dos fatos, reconhecemos boas iniciativas e acompanhamos resultados. O Brasil é nosso ponto de partida. A humanidade é nosso horizonte.",
    url: "https://www.foradapauta.org/",
    type: "website",
    locale: "pt_BR",
    siteName: "Fora da Pauta",
    images: [{ url: imagemCompartilhamento, width: 1200, height: 630, alt: "Logomarca oficial Fora da Pauta em branco e amarelo sobre fundo azul-marinho." }],
  },
  twitter: {
    card: "summary_large_image",
    images: [imagemCompartilhamento],
    title: "Fora da Pauta",
    description: "Comunicação popular e independente: conhecer, entender e agir. Investigamos o que está por trás dos fatos, reconhecemos boas iniciativas e acompanhamos resultados. O Brasil é nosso ponto de partida. A humanidade é nosso horizonte.",
  },
};

export default function Home() {
  return (
    <main className={styles.page}>
      <AberturaHome texto={textoInstitucional}>
        <MenuPrincipal />
      </AberturaHome>
    </main>
  );
}
