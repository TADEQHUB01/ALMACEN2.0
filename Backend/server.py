#!/usr/bin/env python3
"""API de componentes y consumibles del dashboard (SQLite + CSV)."""

from __future__ import annotations

import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from catalogo import (
    DATA_DIR,
    apply_stock_updates,
    catalog_from_path,
    connect,
    delete_row,
    get_row,
    list_rows,
    list_stock,
    parse_optional_id,
    replace_rows,
    seed_if_empty,
)
from notificaciones import TIPOS, build_message, sanitize_datos, stamp_iso
from whatsapp import is_configured, recipients, report_time, send_whatsapp, start_reporte_diario

PORT = 5001
ENV_PATH = ROOT / ".env"
LOG_PATH = DATA_DIR / "notificaciones.jsonl"


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ.setdefault(key, value)


def append_notificacion(event: dict) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(event, ensure_ascii=False) + "\n")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        print(f"[api] {self.address_string()} {args[0]}")

    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def _json(self, status: int, payload) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0:
            return None
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        if path == "/api/health":
            self._json(200, {"ok": True})
            return
        if path == "/api/stock" or path.startswith("/api/stock/"):
            tipo = path.split("/")[-1] if path.startswith("/api/stock/") else None
            if tipo == "stock":
                tipo = None
            db = connect()
            try:
                self._json(200, list_stock(db, tipo))
            finally:
                db.close()
            return
        if path == "/api/notificaciones/status":
            self._json(
                200,
                {
                    "ok": True,
                    "configured": is_configured(),
                    "recipients": len(recipients()),
                    "report_time": report_time(),
                    "delivery": "daily_report",
                },
            )
            return
        store = catalog_from_path(path)
        if store is None:
            self._json(404, {"error": "No encontrado"})
            return
        prefix = f"/api/{store.table}"
        db = connect()
        try:
            if path == prefix:
                self._json(200, list_rows(db, store))
                return
            extra = path[len(prefix) + 1 :] if path.startswith(prefix + "/") else ""
            row_id = parse_optional_id(extra)
            if row_id is None:
                self._json(404, {"error": "No encontrado"})
                return
            row = get_row(db, store, row_id)
            if row is None:
                if store.table == "consumibles":
                    self._json(200, list_rows(db, store))
                    return
                self._json(404, {"error": "No encontrado"})
                return
            self._json(200, row)
        finally:
            db.close()

    def do_POST(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        if path == "/api/notificaciones":
            self._post_notificacion()
            return
        if path in {"/api/stock/piezas", "/api/stock/consumibles"}:
            self._save_stock(path)
            return
        self._save_all()

    def _save_stock(self, path: str) -> None:
        kind = "consumibles" if path.endswith("/consumibles") else "piezas"
        try:
            payload = self._read_json()
        except json.JSONDecodeError:
            self._json(400, {"error": "JSON inválido"})
            return
        if not isinstance(payload, list):
            self._json(400, {"error": "Se esperaba una lista de filas de stock"})
            return
        db = connect()
        try:
            saved = apply_stock_updates(db, kind, payload)
            self._json(200, saved)
        except (TypeError, ValueError, KeyError) as error:
            self._json(400, {"error": str(error)})
        finally:
            db.close()

    def do_PUT(self) -> None:
        self._save_all()

    def _save_all(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        store = catalog_from_path(path)
        if store is None or path != f"/api/{store.table}":
            self._json(404, {"error": "No encontrado"})
            return
        try:
            payload = self._read_json()
        except json.JSONDecodeError:
            self._json(400, {"error": "JSON inválido"})
            return
        if not isinstance(payload, list):
            self._json(400, {"error": f"Se esperaba una lista de {store.label}"})
            return
        db = connect()
        try:
            saved = replace_rows(db, payload, store)
            self._json(200, saved)
        except (TypeError, ValueError, KeyError) as error:
            self._json(400, {"error": str(error)})
        finally:
            db.close()

    def _post_notificacion(self) -> None:
        try:
            payload = self._read_json()
        except json.JSONDecodeError:
            self._json(400, {"error": "JSON inválido"})
            return
        if not isinstance(payload, dict):
            self._json(400, {"error": "Se esperaba un objeto de notificación"})
            return

        tipo = str(payload.get("tipo") or "").strip()
        if tipo not in TIPOS:
            self._json(400, {"error": "Tipo de notificación no válido", "tipos": sorted(TIPOS)})
            return

        mensaje = build_message(payload)
        record = {
            "id": stamp_iso(),
            "tipo": tipo,
            "titulo": str(payload.get("titulo") or "")[:80],
            "mensaje": mensaje,
            "datos": sanitize_datos(payload.get("datos")),
        }
        try:
            append_notificacion(record)
        except OSError as error:
            self._json(500, {"error": f"No se pudo guardar la notificación: {error}"})
            return

        delivery = send_whatsapp(mensaje)
        self._json(
            200,
            {
                "ok": True,
                "queued": True,
                "tipo": tipo,
                "mensaje": mensaje,
                **delivery,
            },
        )

    def do_DELETE(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        store = catalog_from_path(path)
        if store is None:
            self._json(404, {"error": "No encontrado"})
            return
        prefix = f"/api/{store.table}/"
        if not path.startswith(prefix):
            self._json(404, {"error": "No encontrado"})
            return
        try:
            row_id = int(path[len(prefix) :])
        except ValueError:
            self._json(400, {"error": "ID inválido"})
            return
        db = connect()
        try:
            deleted = delete_row(db, row_id, store)
            if not deleted:
                self._json(404, {"error": f"{store.label.rstrip('s').capitalize()} no existe"})
                return
            self._json(200, {"ok": True, "id": row_id})
        finally:
            db.close()


def main() -> None:
    load_env(ENV_PATH)
    seed_if_empty()
    start_reporte_diario()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"API componentes en http://127.0.0.1:{PORT}/api/componentes")
    print(f"API consumibles en http://127.0.0.1:{PORT}/api/consumibles")
    print(f"API stock en http://127.0.0.1:{PORT}/api/stock")
    print(f"API entradas en http://127.0.0.1:{PORT}/api/entradas_salidas")
    print(f"API notificaciones POST http://127.0.0.1:{PORT}/api/notificaciones")
    print(f"WhatsApp Meta: {'listo' if is_configured() else 'pendiente (sin token)'}")
    print(f"Reporte WhatsApp diario a las {report_time()}")
    server.serve_forever()


if __name__ == "__main__":
    main()
