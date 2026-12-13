"""Conector local de transcrições — Fora da Pauta.
Execute no Windows: py extrator_local_fdp.py
Dependência: py -m pip install -U youtube-transcript-api
Não envia transcrições ao servidor do Fora da Pauta.
"""
import json
import re
import secrets
import hmac
import os
from pathlib import Path
from html import unescape
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

try:
    from youtube_transcript_api import YouTubeTranscriptApi
except ImportError:
    print("Instale a biblioteca com: py -m pip install -U youtube-transcript-api")
    input("Pressione Enter para fechar.")
    raise SystemExit(1)

ORIGINS = {"https://foradapauta.org", "https://www.foradapauta.org"}
HOST = "127.0.0.1"
PORT = 18765
def carregar_token():
    pasta = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "ForaDaPauta" / "Extrator"
    pasta.mkdir(parents=True, exist_ok=True)
    arquivo = pasta / "codigo-local.txt"
    if arquivo.exists():
        codigo = arquivo.read_text(encoding="ascii").strip()
        if re.fullmatch(r"[A-Za-z0-9_-]{32,128}", codigo):
            return codigo
    codigo = secrets.token_urlsafe(24)
    arquivo.write_text(codigo + "\n", encoding="ascii")
    return codigo

TOKEN = carregar_token()

def identificar_video(endereco):
    s = endereco.strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", s):
        return s
    u = urlparse(s if "://" in s else "https://" + s)
    p = u.path.strip("/").split("/")
    if u.scheme not in ("https", "http") or u.username or u.password or u.port:
        raise ValueError("Link inválido.")
    if u.hostname == "youtu.be":
        video_id = p[0]
    elif u.hostname in {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}:
        video_id = parse_qs(u.query).get("v", [""])[0] if p[0] == "watch" else p[1] if p[0] in {"live", "shorts", "embed"} and len(p) > 1 else ""
    else:
        video_id = ""
    if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video_id):
        raise ValueError("Link inválido.")
    return video_id

def tempo_legivel(segundos):
    total = int(segundos)
    h, resto = divmod(total, 3600)
    m, s = divmod(resto, 60)
    return f"{h:02d}:{m:02d}:{s:02d}"

def extrair(video_id):
    trilhas = list(YouTubeTranscriptApi().list(video_id))
    if not trilhas:
        raise RuntimeError("Sem legendas.")
    preferidos = ("pt-br", "pt", "pt-pt")
    trilha = next((t for codigo in preferidos for t in trilhas if t.language_code.lower() == codigo), None)
    if trilha is None:
        trilha = next((t for t in trilhas if t.language_code.lower().startswith("pt")), trilhas[0])
    linhas = [(tempo_legivel(s.start), re.sub(r"\s+", " ", unescape(s.text)).strip()) for s in trilha.fetch()]
    linhas = [(t, f) for t, f in linhas if f]
    if not linhas:
        raise RuntimeError("Transcrição vazia.")
    return {"id": video_id, "titulo": "", "idioma": trilha.language_code,
            "automatica": bool(trilha.is_generated),
            "texto": " ".join(f for _, f in linhas),
            "comTempos": "\n".join(f"[{t}] {f}" for t, f in linhas)}

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def origem_valida(self):
        return self.headers.get("Origin") in ORIGINS and self.headers.get("Host") == f"{HOST}:{PORT}"
    def responder(self, status, data=None):
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8") if data is not None else b""
        self.send_response(status)
        if self.origem_valida():
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-FDP-Token")
            self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        try:
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError):
            pass
    def do_OPTIONS(self):
        self.responder(204 if self.origem_valida() and self.path in {"/extrair", "/status"} else 403)
    def do_POST(self):
        self.connection.settimeout(10)
        if not self.origem_valida() or self.path not in {"/extrair", "/status"}:
            return self.responder(403, {"erro": "Origem não autorizada."})
        token = self.headers.get("X-FDP-Token", "")
        if not hmac.compare_digest(token.encode(), TOKEN.encode()):
            return self.responder(403, {"erro": "Código local inválido. Copie o código mostrado no programa."})
        if self.path == "/status":
            return self.responder(200, {"conectado": True, "versao": 2})
        try:
            tamanho = int(self.headers.get("Content-Length", "0"))
            if not 0 < tamanho <= 4096 or self.headers.get("Content-Type", "").split(";")[0] != "application/json":
                raise ValueError()
            dados = json.loads(self.rfile.read(tamanho))
            video_id = identificar_video(dados["link"])
        except (ValueError, KeyError, TypeError, OSError, AttributeError):
            return self.responder(400, {"erro": "Link inválido."})
        print(f"Buscando vídeo {video_id}...", flush=True)
        try:
            resultado = extrair(video_id)
            if len(resultado["comTempos"]) > 1500000:
                return self.responder(422, {"erro": "Transcrição extensa demais para esta versão."})
            print("Transcrição extraída.", flush=True)
            self.responder(200, resultado)
        except Exception as erro:
            print("Falha:", type(erro).__name__, flush=True)
            self.responder(422, {"erro": "O extrator local não conseguiu obter a legenda (" + type(erro).__name__ + "). Verifique se há transcrição disponível no vídeo."})

def main():
    try:
        servidor = HTTPServer((HOST, PORT), Handler)
    except OSError:
        print("Não foi possível iniciar. Verifique se outra cópia do extrator está aberta.")
        input("Pressione Enter para fechar.")
        return
    print("\nFORA DA PAUTA — EXTRATOR LOCAL")
    print("Na primeira conexão, copie o código abaixo para o painel Transcrições:")
    print("\n" + TOKEN + "\n")
    print("O painel lembrará o código neste navegador. Mantenha esta janela aberta (pode minimizar).")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        servidor.server_close()

if __name__ == "__main__":
    main()
