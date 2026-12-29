import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { reconciliarCadastro, type ReconciliacaoTse } from "@/lib/eleicoes/resultado-tse-2026";
import retratoTse from "./gerado/resultados-2026-compactos.json";
import reconciliacao from "./gerado/reconciliacao-2026.json";

import type { Candidatura } from "./tipos";

const arquivoCandidaturas = join(
  process.cwd(),
  "data",
  "eleicoes",
  "gerado",
  "candidaturas-2026.json",
);

const bytes = readFileSync(arquivoCandidaturas);
const shaBase = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
const base = JSON.parse(bytes.toString("utf8")) as Candidatura[];

export const candidaturas = reconciliarCadastro(base, retratoTse, shaBase, reconciliacao as ReconciliacaoTse);
