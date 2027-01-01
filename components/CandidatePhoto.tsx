"use client";

import { useState } from "react";
import fotosMunicipais from "@/data/politicos/fotos-municipais.json";

const fotos = fotosMunicipais as Record<string, { url: string }>;

type CandidatePhotoProps = {
  id: string;
  name: string;
  variant?: "thumbnail" | "profile";
};

function iniciais(name: string) {
  const partes = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (partes.length === 0) {
    return "?";
  }

  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }

  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

export function CandidatePhoto({
  id,
  name,
  variant = "thumbnail",
}: CandidatePhotoProps) {
  const [falha, setFalha] = useState<string | null>(null);
  const src = fotos[id]?.url ?? (/^\d{8,20}$/.test(id) ? `https://fotos.foradapauta.org/candidatos/2026/${id}.jpg` : null);

  const profile = variant === "profile";

  const largura = profile ? 126 : 64;
  const altura = profile ? 176 : 90;

  return (
    <div
      style={{
        flex: "0 0 auto",
        width: `${largura}px`,
        height: `${altura}px`,
        overflow: "hidden",
        borderRadius: 0,
        border: profile
          ? "1px solid rgba(255,255,255,0.15)"
          : "1px solid rgba(0,0,0,0.10)",
        background: "#e1e7ed",
      }}
    >
      {src && falha !== src ? (
        <img
          key={src}
          src={src}
          alt={`Foto de ${name}`}
          onError={() => setFalha(src)}
          referrerPolicy="no-referrer"
          loading={profile ? "eager" : "lazy"}
          decoding="async"
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top center",
          }}
        />
      ) : (
        <div
          aria-label={`Foto não disponível para ${name}`}
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: profile ? "18px" : "14px",
            fontWeight: 600,
            color: "#475569",
          }}
        >
          {iniciais(name)}
        </div>
      )}
    </div>
  );
}
