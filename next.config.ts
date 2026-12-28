import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },

  // Endereços curtos das áreas do Fora da Pauta, sem mover as páginas existentes.
  async rewrites() {
    return { beforeFiles: [
      { source: "/favicon.ico", destination: "/marca/fp-20261126?size=48" },
      { source: "/marca/fora-da-pauta-192.png", destination: "/marca/fp-20261126?size=192" },
      { source: "/marca/fora-da-pauta-512.png", destination: "/marca/fp-20261126?size=512" },
      { source: "/marca/fora-da-pauta-apple-180.png", destination: "/marca/fp-20261126?size=180" },
    ], afterFiles: [
      { source: "/publicacoes", destination: "/edicoes" },
      { source: "/publicacoes/:path*", destination: "/edicoes/:path*" },
      { source: "/recados", destination: "/mandar-recado" },
      { source: "/recados/:path*", destination: "/mandar-recado/:path*" },
    ], fallback: [] };
  },

  outputFileTracingIncludes: {
    "/api/admin/coleta-publica": ["./data/eleicoes/gerado/candidaturas-2026.json", "./data/eleicoes/gerado/eleitos-2026.json"],
    "/api/cron/coleta-politicos": ["./data/eleicoes/gerado/candidaturas-2026.json", "./data/eleicoes/gerado/eleitos-2026.json"],
    "/api/candidatos/*": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
      "./data/eleicoes/gerado/identidades-politicas.json",
    ],

    "/campanhas/*/candidatos": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
    ],

    "/pessoas/*": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
      "./data/eleicoes/gerado/identidades-politicas.json",
      "./data/eleicoes/gerado/candidaturas-2022-resumo.json",
      "./data/eleicoes/gerado/atuacao-candidatos/**/*.json",
      "./data/eleicoes/gerado/atuacao-senado-candidatos/**/*.json",
    ],

    "/conheca-seu-candidato/*": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
      "./data/eleicoes/gerado/identidades-politicas.json",
      "./data/eleicoes/gerado/candidaturas-2022-resumo.json",
      "./data/eleicoes/gerado/atuacao-candidatos/**/*.json",
      "./data/eleicoes/gerado/atuacao-senado-candidatos/**/*.json",
    ],

    "/politicos/historico/*": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
      "./data/eleicoes/gerado/identidades-politicas.json",
      "./data/eleicoes/gerado/candidaturas-2022-resumo.json",
      "./data/eleicoes/gerado/atuacao-candidatos/**/*.json",
      "./data/eleicoes/gerado/atuacao-senado-candidatos/**/*.json",
      "./data/eleicoes/gerado/atuacao-estadual-candidatos/**/*.json",
    ],

    "/conheca-seu-candidato/*/*": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
      "./data/eleicoes/gerado/atuacao-candidatos/**/*.json",
      "./data/eleicoes/gerado/atuacao-senado-candidatos/**/*.json",
    ],

    "/eleicoes-2026": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
    ],

    "/eleicoes-2026/candidatos/*": [
      "./data/eleicoes/gerado/candidaturas-2026.json",
    ],
  },
};

export default nextConfig;

