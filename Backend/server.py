#!/usr/bin/env python3
"""API de componentes del dashboard main1 (SQLite + CSV)."""

from __future__ import annotations

import csv
import json
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = 5001
ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "componentes.db"
CSV_PATH = DATA_DIR / "componentes.csv"

INITIAL_ROWS = [
    {
        "id": 1,
        "estado": "Cuarentena",
        "descripcion": "",
        "minStock": 0,
        "reportes": [],
        "fields": ["10", "", "", "", "", "", "", "", ""],
    },
    {
        "id": 2,
        "estado": "Inspección",
        "descripcion": "",
        "minStock": 0,
        "reportes": [],
        "fields": ["25", "", "", "", "", "", "", "", ""],
    },
]


def connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS componentes (
            id INTEGER PRIMARY KEY,
            payload TEXT NOT NULL
        )
        """
    )
    db.commit()
    return db


def row_from_payload(payload: str) -> dict:
    return json.loads(payload)


def dump_csv(rows: list[dict]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "id",
        "componente",
        "fabricante",
        "estado",
        "horas_totales",
        "responsable",
        "stock",
        "np",
        "ns",
        "descripcion",
        "min_stock",
        "costo",
    ]
    with CSV_PATH.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            fields = list(row.get("fields") or [])
            fields.extend([""] * (9 - len(fields)))
            writer.writerow(
                {
                    "id": row.get("id", ""),
                    "horas_totales": fields[0],
                    "componente": fields[1],
                    "costo": fields[2],
                    "stock": fields[3],
                    "ns": fields[4],
                    "responsable": fields[6],
                    "np": fields[7],
                    "fabricante": fields[8] if len(fields) > 8 else "",
                    "estado": row.get("estado", ""),
                    "descripcion": row.get("descripcion", ""),
                    "min_stock": row.get("minStock", 0),
                }
            )


def list_rows(db: sqlite3.Connection) -> list[dict]:
    cursor = db.execute("SELECT payload FROM componentes ORDER BY id")
    return [row_from_payload(item[0]) for item in cursor.fetchall()]


def replace_rows(db: sqlite3.Connection, rows: list[dict]) -> list[dict]:
    normalized = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        row_id = int(row.get("id"))
        fields = list(row.get("fields") or [])
        if len(fields) < 9:
            fields.extend([""] * (9 - len(fields)))
        payload = {
            "id": row_id,
            "estado": row.get("estado") or "",
            "descripcion": row.get("descripcion") or "",
            "minStock": row.get("minStock") if row.get("minStock") is not None else 0,
            "reportes": row.get("reportes") if isinstance(row.get("reportes"), list) else [],
            "fields": fields,
        }
        normalized.append(payload)

    db.execute("DELETE FROM componentes")
    db.executemany(
        "INSERT INTO componentes (id, payload) VALUES (?, ?)",
        [(item["id"], json.dumps(item, ensure_ascii=False)) for item in normalized],
    )
    db.commit()
    dump_csv(normalized)
    return normalized


def delete_row(db: sqlite3.Connection, row_id: int) -> bool:
    cursor = db.execute("DELETE FROM componentes WHERE id = ?", (row_id,))
    db.commit()
    if cursor.rowcount <= 0:
        return False
    dump_csv(list_rows(db))
    return True


def seed_if_empty() -> None:
    db = connect()
    try:
        count = db.execute("SELECT COUNT(*) FROM componentes").fetchone()[0]
        if count == 0:
            replace_rows(db, INITIAL_ROWS)
    finally:
        db.close()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        print(f"[api] {self.address_string()} {args[0]}")

    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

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
        if path != "/api/componentes":
            self._json(404, {"error": "No encontrado"})
            return
        db = connect()
        try:
            self._json(200, list_rows(db))
        finally:
            db.close()

    def do_POST(self) -> None:
        self._save_all()

    def do_PUT(self) -> None:
        self._save_all()

    def _save_all(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        if path != "/api/componentes":
            self._json(404, {"error": "No encontrado"})
            return
        try:
            payload = self._read_json()
        except json.JSONDecodeError:
            self._json(400, {"error": "JSON inválido"})
            return
        if not isinstance(payload, list):
            self._json(400, {"error": "Se esperaba una lista de componentes"})
            return
        db = connect()
        try:
            saved = replace_rows(db, payload)
            self._json(200, saved)
        except (TypeError, ValueError, KeyError) as error:
            self._json(400, {"error": str(error)})
        finally:
            db.close()

    def do_DELETE(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        prefix = "/api/componentes/"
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
            deleted = delete_row(db, row_id)
            if not deleted:
                self._json(404, {"error": "Componente no existe"})
                return
            self._json(200, {"ok": True, "id": row_id})
        finally:
            db.close()


def main() -> None:
    seed_if_empty()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"API componentes en http://127.0.0.1:{PORT}/api/componentes")
    server.serve_forever()


if __name__ == "__main__":
    main()
