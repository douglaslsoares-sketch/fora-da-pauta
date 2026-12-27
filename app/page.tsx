import { MenuPrincipal, descricaoInstitucional } from "@/components/MenuPrincipal";
import type { Metadata } from "next";
import { imagemCompartilhamento } from "@/lib/compartilhamento";

export const metadata: Metadata = {
  title: "Fora da Pauta",
  description: descricaoInstitucional,
  openGraph: {
    title: "Fora da Pauta",
    description: descricaoInstitucional,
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
    description: descricaoInstitucional,
  },
};

export default function Home() {
  return (
    <main className="min-h-[100dvh] bg-[#0C192B]">
      <MenuPrincipal />
    </main>
  );
}
