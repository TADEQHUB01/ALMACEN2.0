"""Catálogos SQLite: una fila por componente o consumible, sin payload."""

from __future__ import annotations

import csv
import json
import os
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent
_DATA_OVERRIDE = os.environ.get("ALMACEN_DATA_DIR", "").strip()
DATA_DIR = Path(_DATA_OVERRIDE).resolve() if _DATA_OVERRIDE else ROOT / "data"
DB_PATH = DATA_DIR / "componentes.db"
FIELD_COUNT = 11

COMPONENTE_COLUMNS = (
    "id",
    "componente",
    "fabricante",
    "estado",
    "horas",
    "responsable",
    "stock",
    "np",
    "ns",
    "costo",
    "fecha_caducidad",
    "limite_establecido",
    "descripcion",
    "min_stock",
    "aeronave_instalada",
    "imagen",
    "reportes",
)

CONSUMIBLE_COLUMNS = (
    "id",
    "estado",
    "stock",
    "nombre",
    "ns",
    "fabricante",
    "costo",
    "fecha_caducidad",
    "imagen",
    "descripcion",
    "min_stock",
)


def pad_fields(fields) -> list[str]:
    values = list(fields or [])
    values.extend([""] * (FIELD_COUNT - len(values)))
    return values[:FIELD_COUNT]


def field_at(fields: list, index: int) -> str:
    if index < 0 or index >= len(fields):
        return ""
    value = fields[index]
    return str("" if value is None else value).strip()


def first_text(*values) -> str:
    for value in values:
        text = str("" if value is None else value).strip()
        if text:
            return text
    return ""


def parse_optional_id(value) -> int | None:
    if value is None or value == "":
        return None
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None


def row_from_payload(payload: str) -> dict:
    if not payload:
        return {}
    try:
        return json.loads(payload)
    except json.JSONDecodeError:
        return {}


def assign_ids(rows: list[dict]) -> list[tuple[int, dict]]:
    assigned = []
    used_ids: set[int] = set()
    next_id = 1
    for row in rows:
        if not isinstance(row, dict):
            continue
        row_id = parse_optional_id(row.get("id"))
        if row_id is None or row_id in used_ids:
            while next_id in used_ids:
                next_id += 1
            row_id = next_id
        used_ids.add(row_id)
        next_id = max(next_id, row_id + 1)
        assigned.append((row_id, row))
    return assigned


def table_columns(db: sqlite3.Connection, table: str) -> set[str]:
    return {str(row[1]) for row in db.execute(f"PRAGMA table_info({table})")}


class CatalogStore:
    table = ""
    csv_path = DATA_DIR / "catalogo.csv"
    name_field = "nombre"
    label = ""
    initial: list[dict] = []

    def ensure(self, db: sqlite3.Connection) -> None:
        raise NotImplementedError

    def normalize_row(self, row: dict, row_id: int) -> dict:
        raise NotImplementedError

    def list_rows(self, db: sqlite3.Connection) -> list[dict]:
        raise NotImplementedError

    def get_row(self, db: sqlite3.Connection, row_id: int) -> dict | None:
        for row in self.list_rows(db):
            if int(row.get("id") or 0) == row_id:
                return row
        return None

    def replace_rows(self, db: sqlite3.Connection, rows: list[dict]) -> list[dict]:
        raise NotImplementedError

    def delete_row(self, db: sqlite3.Connection, row_id: int) -> bool:
        cursor = db.execute(f"DELETE FROM {self.table} WHERE id = ?", (row_id,))
        db.commit()
        if cursor.rowcount <= 0:
            return False
        self.dump_csv(self.list_rows(db))
        return True

    def dump_csv(self, rows: list[dict]) -> None:
        raise NotImplementedError


class ComponentesStore(CatalogStore):
    table = "componentes"
    csv_path = DATA_DIR / "componentes.csv"
    name_field = "componente"
    label = "componentes"

    def ensure(self, db: sqlite3.Connection) -> None:
        columns = table_columns(db, self.table)
        if columns and columns != set(COMPONENTE_COLUMNS):
            old_rows = self._read_legacy(db)
            db.execute("DROP TABLE IF EXISTS componentes")
            columns = set()
        else:
            old_rows = []

        db.execute(
            """
            CREATE TABLE IF NOT EXISTS componentes (
                id INTEGER PRIMARY KEY,
                componente TEXT,
                fabricante TEXT,
                estado TEXT,
                horas TEXT,
                responsable TEXT,
                stock TEXT,
                np TEXT,
                ns TEXT,
                costo TEXT,
                fecha_caducidad TEXT,
                limite_establecido TEXT,
                descripcion TEXT,
                min_stock INTEGER,
                aeronave_instalada TEXT,
                imagen TEXT,
                reportes TEXT
            )
            """
        )
        if old_rows:
            self.replace_rows(db, old_rows)

    def _read_legacy(self, db: sqlite3.Connection) -> list[dict]:
        try:
            cursor = db.execute("SELECT * FROM componentes")
        except sqlite3.Error:
            return []
        names = [item[0] for item in cursor.description]
        rows = []
        for values in cursor.fetchall():
            raw = dict(zip(names, values))
            payload = row_from_payload(raw.get("payload") or "")
            fields = pad_fields(payload.get("fields"))
            rows.append(
                {
                    "id": raw.get("id"),
                    "estado": first_text(raw.get("estado"), payload.get("estado")),
                    "descripcion": first_text(raw.get("descripcion"), payload.get("descripcion")),
                    "minStock": raw.get("min_stock", payload.get("minStock", 0)),
                    "reportes": payload.get("reportes") if isinstance(payload.get("reportes"), list) else [],
                    "aeronaveInstalada": first_text(
                        raw.get("aeronave_instalada"), payload.get("aeronaveInstalada")
                    ),
                    "fields": fields,
                    "componente": first_text(raw.get("componente"), field_at(fields, 1)),
                    "fabricante": first_text(raw.get("fabricante"), field_at(fields, 8)),
                    "horas": first_text(raw.get("horas"), field_at(fields, 0)),
                    "responsable": first_text(raw.get("responsable"), field_at(fields, 6)),
                    "stock": first_text(raw.get("stock"), field_at(fields, 3)),
                    "np": first_text(raw.get("np"), field_at(fields, 7)),
                    "ns": first_text(raw.get("ns"), field_at(fields, 4)),
                    "costo": first_text(raw.get("costo"), field_at(fields, 2)),
                    "fecha_caducidad": first_text(raw.get("fecha_caducidad"), field_at(fields, 9)),
                    "limite_establecido": first_text(raw.get("limite_establecido"), field_at(fields, 10)),
                    "imagen": first_text(raw.get("imagen"), field_at(fields, 5)),
                }
            )
        return rows

    def normalize_row(self, row: dict, row_id: int) -> dict:
        fields = pad_fields(row.get("fields"))
        horas = first_text(row.get("horas"), field_at(fields, 0))
        componente = first_text(row.get("componente"), row.get("nombre"), field_at(fields, 1))
        costo = first_text(row.get("costo"), field_at(fields, 2))
        stock = first_text(row.get("stock"), field_at(fields, 3))
        ns = first_text(row.get("ns"), field_at(fields, 4))
        imagen = first_text(row.get("imagen"), field_at(fields, 5))
        responsable = first_text(row.get("responsable"), field_at(fields, 6))
        np = first_text(row.get("np"), field_at(fields, 7))
        fabricante = first_text(row.get("fabricante"), field_at(fields, 8))
        fecha_caducidad = first_text(row.get("fecha_caducidad"), field_at(fields, 9))
        limite_establecido = first_text(row.get("limite_establecido"), field_at(fields, 10))
        fields[0] = horas
        fields[1] = componente
        fields[2] = costo
        fields[3] = stock
        fields[4] = ns
        fields[5] = imagen
        fields[6] = responsable
        fields[7] = np
        fields[8] = fabricante
        fields[9] = fecha_caducidad
        fields[10] = limite_establecido
        reportes = row.get("reportes") if isinstance(row.get("reportes"), list) else []
        if isinstance(row.get("reportes"), str):
            parsed = row_from_payload(row.get("reportes"))
            reportes = parsed if isinstance(parsed, list) else []
        try:
            min_stock = int(row.get("minStock", row.get("min_stock", 0)) or 0)
        except (TypeError, ValueError):
            min_stock = 0
        return {
            "id": row_id,
            "estado": first_text(row.get("estado")),
            "descripcion": row.get("descripcion") or "",
            "minStock": min_stock,
            "reportes": reportes,
            "aeronaveInstalada": first_text(row.get("aeronaveInstalada"), row.get("aeronave_instalada")),
            "fields": fields,
            "componente": componente,
            "fabricante": fabricante,
            "horas": horas,
            "responsable": responsable,
            "stock": stock,
            "np": np,
            "ns": ns,
            "costo": costo,
            "fecha_caducidad": fecha_caducidad,
            "limite_establecido": limite_establecido,
            "imagen": imagen,
        }

    def list_rows(self, db: sqlite3.Connection) -> list[dict]:
        cursor = db.execute(
            """
            SELECT id, componente, fabricante, estado, horas, responsable, stock, np, ns,
                   costo, fecha_caducidad, limite_establecido, descripcion, min_stock,
                   aeronave_instalada, imagen, reportes
            FROM componentes
            ORDER BY id
            """
        )
        rows = []
        for item in cursor.fetchall():
            (
                row_id,
                componente,
                fabricante,
                estado,
                horas,
                responsable,
                stock,
                np,
                ns,
                costo,
                fecha_caducidad,
                limite_establecido,
                descripcion,
                min_stock,
                aeronave_instalada,
                imagen,
                reportes,
            ) = item
            rows.append(
                self.normalize_row(
                    {
                        "componente": componente,
                        "fabricante": fabricante,
                        "estado": estado,
                        "horas": horas,
                        "responsable": responsable,
                        "stock": stock,
                        "np": np,
                        "ns": ns,
                        "costo": costo,
                        "fecha_caducidad": fecha_caducidad,
                        "limite_establecido": limite_establecido,
                        "descripcion": descripcion,
                        "minStock": min_stock,
                        "aeronaveInstalada": aeronave_instalada,
                        "imagen": imagen,
                        "reportes": reportes,
                    },
                    row_id,
                )
            )
        return rows

    def replace_rows(self, db: sqlite3.Connection, rows: list[dict]) -> list[dict]:
        normalized = [self.normalize_row(row, row_id) for row_id, row in assign_ids(rows)]
        db.execute("DELETE FROM componentes")
        db.executemany(
            """
            INSERT INTO componentes (
                id, componente, fabricante, estado, horas, responsable, stock, np, ns,
                costo, fecha_caducidad, limite_establecido, descripcion, min_stock,
                aeronave_instalada, imagen, reportes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    item["id"],
                    item.get("componente") or "",
                    item.get("fabricante") or "",
                    item.get("estado") or "",
                    item.get("horas") or "",
                    item.get("responsable") or "",
                    item.get("stock") or "",
                    item.get("np") or "",
                    item.get("ns") or "",
                    item.get("costo") or "",
                    item.get("fecha_caducidad") or "",
                    item.get("limite_establecido") or "",
                    item.get("descripcion") or "",
                    item.get("minStock") or 0,
                    item.get("aeronaveInstalada") or "",
                    item.get("imagen") or "",
                    json.dumps(item.get("reportes") or [], ensure_ascii=False),
                )
                for item in normalized
            ],
        )
        db.commit()
        self.dump_csv(normalized)
        return normalized

    def dump_csv(self, rows: list[dict]) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        fieldnames = [
            "id",
            "componente",
            "fabricante",
            "estado",
            "horas",
            "responsable",
            "stock",
            "np",
            "ns",
            "costo",
            "fecha_caducidad",
            "limite_establecido",
            "descripcion",
            "min_stock",
        ]
        with self.csv_path.open("w", encoding="utf-8-sig", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=fieldnames)
            writer.writeheader()
            for row in rows:
                writer.writerow(
                    {
                        "id": row.get("id", ""),
                        "componente": row.get("componente") or "",
                        "fabricante": row.get("fabricante") or "",
                        "estado": row.get("estado") or "",
                        "horas": row.get("horas") or "",
                        "responsable": row.get("responsable") or "",
                        "stock": row.get("stock") or "",
                        "np": row.get("np") or "",
                        "ns": row.get("ns") or "",
                        "costo": row.get("costo") or "",
                        "fecha_caducidad": row.get("fecha_caducidad") or "",
                        "limite_establecido": row.get("limite_establecido") or "",
                        "descripcion": row.get("descripcion") or "",
                        "min_stock": row.get("minStock") or 0,
                    }
                )


class ConsumiblesStore(CatalogStore):
    table = "consumibles"
    csv_path = DATA_DIR / "consumibles.csv"
    name_field = "nombre"
    label = "consumibles"

    def ensure(self, db: sqlite3.Connection) -> None:
        columns = table_columns(db, self.table)
        if columns and columns != set(CONSUMIBLE_COLUMNS):
            old_rows = self._read_legacy(db)
            db.execute("DROP TABLE IF EXISTS consumibles")
        else:
            old_rows = []

        db.execute(
            """
            CREATE TABLE IF NOT EXISTS consumibles (
                id INTEGER PRIMARY KEY,
                estado TEXT,
                stock TEXT,
                nombre TEXT,
                ns TEXT,
                fabricante TEXT,
                costo TEXT,
                fecha_caducidad TEXT,
                imagen TEXT,
                descripcion TEXT,
                min_stock INTEGER
            )
            """
        )
        if old_rows:
            self.replace_rows(db, old_rows)

    def _read_legacy(self, db: sqlite3.Connection) -> list[dict]:
        try:
            cursor = db.execute("SELECT * FROM consumibles")
        except sqlite3.Error:
            return []
        names = [item[0] for item in cursor.description]
        rows = []
        for values in cursor.fetchall():
            raw = dict(zip(names, values))
            payload = row_from_payload(raw.get("payload") or "")
            fields = pad_fields(payload.get("fields"))
            rows.append(
                {
                    "id": raw.get("id"),
                    "estado": first_text(raw.get("estado"), payload.get("estado")),
                    "stock": first_text(raw.get("stock"), payload.get("stock"), field_at(fields, 3)),
                    "nombre": first_text(
                        raw.get("nombre"), payload.get("nombre"), payload.get("consumible"), field_at(fields, 1)
                    ),
                    "ns": first_text(raw.get("ns"), payload.get("ns"), payload.get("serie"), field_at(fields, 4)),
                    "fabricante": first_text(raw.get("fabricante"), payload.get("fabricante"), field_at(fields, 8)),
                }
            )
        return rows

    def normalize_row(self, row: dict, row_id: int) -> dict:
        fields = pad_fields(row.get("fields"))
        estado = first_text(row.get("estado"))
        stock = first_text(row.get("stock"), field_at(fields, 3))
        nombre = first_text(row.get("nombre"), row.get("consumible"), field_at(fields, 1))
        ns = first_text(row.get("ns"), row.get("serie"), field_at(fields, 4))
        fabricante = first_text(row.get("fabricante"), field_at(fields, 8))
        costo = first_text(row.get("costo"), field_at(fields, 2))
        fecha_caducidad = first_text(row.get("fecha_caducidad"), field_at(fields, 9))
        imagen = first_text(row.get("imagen"), field_at(fields, 5))
        fields[1] = nombre
        fields[2] = costo
        fields[3] = stock
        fields[4] = ns
        fields[5] = imagen
        fields[8] = fabricante
        fields[9] = fecha_caducidad
        try:
            min_stock = int(row.get("minStock", row.get("min_stock", 0)) or 0)
        except (TypeError, ValueError):
            min_stock = 0
        reportes = row.get("reportes") if isinstance(row.get("reportes"), list) else []
        return {
            "id": row_id,
            "estado": estado,
            "descripcion": row.get("descripcion") or "",
            "minStock": min_stock,
            "reportes": reportes,
            "fields": fields,
            "nombre": nombre,
            "stock": stock,
            "ns": ns,
            "fabricante": fabricante,
            "costo": costo,
            "fecha_caducidad": fecha_caducidad,
            "imagen": imagen,
        }

    def list_rows(self, db: sqlite3.Connection) -> list[dict]:
        cursor = db.execute(
            """
            SELECT id, estado, stock, nombre, ns, fabricante, costo, fecha_caducidad,
                   imagen, descripcion, min_stock
            FROM consumibles ORDER BY id
            """
        )
        return [
            self.normalize_row(
                {
                    "estado": estado,
                    "stock": stock,
                    "nombre": nombre,
                    "ns": ns,
                    "fabricante": fabricante,
                    "costo": costo,
                    "fecha_caducidad": fecha_caducidad,
                    "imagen": imagen,
                    "descripcion": descripcion,
                    "minStock": min_stock,
                },
                row_id,
            )
            for row_id, estado, stock, nombre, ns, fabricante, costo, fecha_caducidad, imagen, descripcion, min_stock in cursor.fetchall()
        ]

    def replace_rows(self, db: sqlite3.Connection, rows: list[dict]) -> list[dict]:
        normalized = [self.normalize_row(row, row_id) for row_id, row in assign_ids(rows)]
        db.execute("DELETE FROM consumibles")
        db.executemany(
            """
            INSERT INTO consumibles (
                id, estado, stock, nombre, ns, fabricante, costo, fecha_caducidad,
                imagen, descripcion, min_stock
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    item["id"],
                    item.get("estado") or "",
                    item.get("stock") or "",
                    item.get("nombre") or "",
                    item.get("ns") or "",
                    item.get("fabricante") or "",
                    item.get("costo") or "",
                    item.get("fecha_caducidad") or "",
                    item.get("imagen") or "",
                    item.get("descripcion") or "",
                    item.get("minStock") or 0,
                )
                for item in normalized
            ],
        )
        db.commit()
        self.dump_csv(normalized)
        return normalized

    def dump_csv(self, rows: list[dict]) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        with self.csv_path.open("w", encoding="utf-8-sig", newline="") as handle:
            writer = csv.DictWriter(
                handle,
                fieldnames=[
                    "id",
                    "nombre",
                    "estado",
                    "stock",
                    "ns",
                    "fabricante",
                    "costo",
                    "fecha_caducidad",
                    "descripcion",
                    "min_stock",
                ],
            )
            writer.writeheader()
            for row in rows:
                writer.writerow(
                    {
                        "id": row.get("id", ""),
                        "nombre": row.get("nombre") or "",
                        "estado": row.get("estado") or "",
                        "stock": row.get("stock") or "",
                        "ns": row.get("ns") or "",
                        "fabricante": row.get("fabricante") or "",
                        "costo": row.get("costo") or "",
                        "fecha_caducidad": row.get("fecha_caducidad") or "",
                        "descripcion": row.get("descripcion") or "",
                        "min_stock": row.get("minStock") or 0,
                    }
                )


ENTRADAS_SALIDAS_COLUMNS = (
    "id",
    "pieza_id",
    "componente",
    "responsable",
    "np",
    "ns",
    "hora_ingreso",
    "fecha_ingreso",
    "hora_salida",
    "fecha_salida",
    "hora_regreso",
    "fecha_regreso",
    "descripcion",
)


class EntradasSalidasStore(CatalogStore):
    table = "entradas_salidas"
    csv_path = DATA_DIR / "entradas_salidas.csv"
    label = "entradas y salidas"

    def ensure(self, db: sqlite3.Connection) -> None:
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS entradas_salidas (
                id INTEGER PRIMARY KEY,
                pieza_id INTEGER,
                componente TEXT,
                responsable TEXT,
                np TEXT,
                ns TEXT,
                hora_ingreso TEXT,
                fecha_ingreso TEXT,
                hora_salida TEXT,
                fecha_salida TEXT,
                hora_regreso TEXT,
                fecha_regreso TEXT,
                descripcion TEXT
            )
            """
        )

    def normalize_row(self, row: dict, row_id: int) -> dict:
        fields = pad_fields(row.get("fields"))
        if len(fields) > 4:
            fields = [
                field_at(fields, 0),
                field_at(fields, 1),
                field_at(fields, 2),
                field_at(fields, 3),
            ]
        componente = first_text(row.get("componente"), field_at(fields, 0))
        responsable = first_text(row.get("responsable"), field_at(fields, 1))
        np = first_text(row.get("np"), field_at(fields, 2))
        ns = first_text(row.get("ns"), field_at(fields, 3))
        fields[0] = componente
        fields[1] = responsable
        fields[2] = np
        fields[3] = ns
        pieza_id = parse_optional_id(row.get("piezaId", row.get("pieza_id")))
        return {
            "id": row_id,
            "piezaId": pieza_id,
            "descripcion": row.get("descripcion") or "",
            "horaIngreso": first_text(row.get("horaIngreso"), row.get("hora_ingreso")),
            "fechaIngreso": first_text(row.get("fechaIngreso"), row.get("fecha_ingreso")),
            "horaSalida": first_text(row.get("horaSalida"), row.get("hora_salida")),
            "fechaSalida": first_text(row.get("fechaSalida"), row.get("fecha_salida")),
            "horaRegreso": first_text(row.get("horaRegreso"), row.get("hora_regreso")),
            "fechaRegreso": first_text(row.get("fechaRegreso"), row.get("fecha_regreso")),
            "fields": fields,
            "componente": componente,
            "responsable": responsable,
            "np": np,
            "ns": ns,
        }

    def list_rows(self, db: sqlite3.Connection) -> list[dict]:
        cursor = db.execute(
            """
            SELECT id, pieza_id, componente, responsable, np, ns,
                   hora_ingreso, fecha_ingreso, hora_salida, fecha_salida,
                   hora_regreso, fecha_regreso, descripcion
            FROM entradas_salidas
            ORDER BY id
            """
        )
        rows = []
        for item in cursor.fetchall():
            (
                row_id,
                pieza_id,
                componente,
                responsable,
                np,
                ns,
                hora_ingreso,
                fecha_ingreso,
                hora_salida,
                fecha_salida,
                hora_regreso,
                fecha_regreso,
                descripcion,
            ) = item
            rows.append(
                self.normalize_row(
                    {
                        "piezaId": pieza_id,
                        "componente": componente,
                        "responsable": responsable,
                        "np": np,
                        "ns": ns,
                        "horaIngreso": hora_ingreso,
                        "fechaIngreso": fecha_ingreso,
                        "horaSalida": hora_salida,
                        "fechaSalida": fecha_salida,
                        "horaRegreso": hora_regreso,
                        "fechaRegreso": fecha_regreso,
                        "descripcion": descripcion,
                    },
                    row_id,
                )
            )
        return rows

    def replace_rows(self, db: sqlite3.Connection, rows: list[dict]) -> list[dict]:
        normalized = [self.normalize_row(row, row_id) for row_id, row in assign_ids(rows)]
        db.execute("DELETE FROM entradas_salidas")
        db.executemany(
            """
            INSERT INTO entradas_salidas (
                id, pieza_id, componente, responsable, np, ns,
                hora_ingreso, fecha_ingreso, hora_salida, fecha_salida,
                hora_regreso, fecha_regreso, descripcion
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    item["id"],
                    item.get("piezaId"),
                    item.get("componente") or "",
                    item.get("responsable") or "",
                    item.get("np") or "",
                    item.get("ns") or "",
                    item.get("horaIngreso") or "",
                    item.get("fechaIngreso") or "",
                    item.get("horaSalida") or "",
                    item.get("fechaSalida") or "",
                    item.get("horaRegreso") or "",
                    item.get("fechaRegreso") or "",
                    item.get("descripcion") or "",
                )
                for item in normalized
            ],
        )
        db.commit()
        self.dump_csv(normalized)
        return normalized

    def dump_csv(self, rows: list[dict]) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        with self.csv_path.open("w", encoding="utf-8-sig", newline="") as handle:
            writer = csv.DictWriter(
                handle,
                fieldnames=[
                    "id",
                    "pieza_id",
                    "componente",
                    "responsable",
                    "np",
                    "ns",
                    "hora_ingreso",
                    "fecha_ingreso",
                    "hora_salida",
                    "fecha_salida",
                    "hora_regreso",
                    "fecha_regreso",
                    "descripcion",
                ],
            )
            writer.writeheader()
            for row in rows:
                writer.writerow(
                    {
                        "id": row.get("id", ""),
                        "pieza_id": row.get("piezaId") or "",
                        "componente": row.get("componente") or "",
                        "responsable": row.get("responsable") or "",
                        "np": row.get("np") or "",
                        "ns": row.get("ns") or "",
                        "hora_ingreso": row.get("horaIngreso") or "",
                        "fecha_ingreso": row.get("fechaIngreso") or "",
                        "hora_salida": row.get("horaSalida") or "",
                        "fecha_salida": row.get("fechaSalida") or "",
                        "hora_regreso": row.get("horaRegreso") or "",
                        "fecha_regreso": row.get("fechaRegreso") or "",
                        "descripcion": row.get("descripcion") or "",
                    }
                )


STORES = {
    "componentes": ComponentesStore(),
    "consumibles": ConsumiblesStore(),
    "entradas_salidas": EntradasSalidasStore(),
}


def connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    for store in STORES.values():
        store.ensure(db)
    _ensure_stock(db)
    db.commit()
    return db


INVENTARIO_ADMIN_TABLE = "inventario_administrativo"
INVENTARIO_ADMIN_COLUMNS = (
    "id",
    "tipo",
    "origen_id",
    "nombre",
    "fabricante",
    "estado",
    "stock",
    "ns",
    "np",
    "costo",
    "horas",
    "responsable",
    "fecha_caducidad",
    "limite_establecido",
    "descripcion",
    "min_stock",
    "aeronave_instalada",
    "imagen",
)


def _ensure_stock(db: sqlite3.Connection) -> None:
    db.execute(
        f"""
        CREATE TABLE IF NOT EXISTS {INVENTARIO_ADMIN_TABLE} (
            id INTEGER PRIMARY KEY,
            tipo TEXT NOT NULL,
            origen_id INTEGER NOT NULL,
            nombre TEXT,
            fabricante TEXT,
            estado TEXT,
            stock TEXT,
            ns TEXT,
            np TEXT,
            costo TEXT,
            horas TEXT,
            responsable TEXT,
            fecha_caducidad TEXT,
            limite_establecido TEXT,
            descripcion TEXT,
            min_stock INTEGER,
            aeronave_instalada TEXT,
            imagen TEXT,
            UNIQUE (tipo, origen_id)
        )
        """
    )
    columns = {
        row[1]
        for row in db.execute(f"PRAGMA table_info({INVENTARIO_ADMIN_TABLE})").fetchall()
    }
    if columns and columns != set(INVENTARIO_ADMIN_COLUMNS):
        db.execute(f"DROP TABLE IF EXISTS {INVENTARIO_ADMIN_TABLE}")
        db.execute(
            f"""
            CREATE TABLE {INVENTARIO_ADMIN_TABLE} (
                id INTEGER PRIMARY KEY,
                tipo TEXT NOT NULL,
                origen_id INTEGER NOT NULL,
                nombre TEXT,
                fabricante TEXT,
                estado TEXT,
                stock TEXT,
                ns TEXT,
                np TEXT,
                costo TEXT,
                horas TEXT,
                responsable TEXT,
                fecha_caducidad TEXT,
                limite_establecido TEXT,
                descripcion TEXT,
                min_stock INTEGER,
                aeronave_instalada TEXT,
                imagen TEXT,
                UNIQUE (tipo, origen_id)
            )
            """
        )
    db.execute("DROP TABLE IF EXISTS stock")


def refresh_stock(db: sqlite3.Connection) -> None:
    _ensure_stock(db)
    db.execute(f"DELETE FROM {INVENTARIO_ADMIN_TABLE}")
    for row in STORES["componentes"].list_rows(db):
        db.execute(
            f"""
            INSERT INTO {INVENTARIO_ADMIN_TABLE} (
                tipo, origen_id, nombre, fabricante, estado, stock, ns, np, costo, horas,
                responsable, fecha_caducidad, limite_establecido, descripcion, min_stock,
                aeronave_instalada, imagen
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "pieza",
                row.get("id"),
                row.get("componente") or "",
                row.get("fabricante") or "",
                row.get("estado") or "",
                row.get("stock") or "",
                row.get("ns") or "",
                row.get("np") or "",
                row.get("costo") or "",
                row.get("horas") or "",
                row.get("responsable") or "",
                row.get("fecha_caducidad") or "",
                row.get("limite_establecido") or "",
                row.get("descripcion") or "",
                row.get("minStock") or 0,
                row.get("aeronaveInstalada") or "",
                row.get("imagen") or "",
            ),
        )
    for row in STORES["consumibles"].list_rows(db):
        db.execute(
            f"""
            INSERT INTO {INVENTARIO_ADMIN_TABLE} (
                tipo, origen_id, nombre, fabricante, estado, stock, ns, np, costo, horas,
                responsable, fecha_caducidad, limite_establecido, descripcion, min_stock,
                aeronave_instalada, imagen
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "consumible",
                row.get("id"),
                row.get("nombre") or "",
                row.get("fabricante") or "",
                row.get("estado") or "",
                row.get("stock") or "",
                row.get("ns") or "",
                "",
                row.get("costo") or "",
                "",
                "",
                row.get("fecha_caducidad") or "",
                "",
                row.get("descripcion") or "",
                row.get("minStock") or 0,
                "",
                row.get("imagen") or "",
            ),
        )
    db.commit()


def _stock_store_for_kind(kind: str) -> tuple[str, CatalogStore]:
    normalized = str(kind or "").strip().lower()
    if normalized in {"consumible", "consumibles"}:
        return "consumible", STORES["consumibles"]
    return "pieza", STORES["componentes"]


def _rows_from_inventario(db: sqlite3.Connection, tipo: str) -> list[dict]:
    """Lee inventario_administrativo enlazado por origen_id al catálogo de admin1."""
    store_key = "consumibles" if tipo == "consumible" else "componentes"
    store = STORES[store_key]
    catalog = {int(row.get("id") or 0): row for row in store.list_rows(db)}
    cursor = db.execute(
        f"""
        SELECT origen_id, nombre, fabricante, estado, stock, ns, np, costo, horas,
               responsable, fecha_caducidad, limite_establecido, descripcion, min_stock,
               aeronave_instalada, imagen
        FROM {INVENTARIO_ADMIN_TABLE}
        WHERE tipo = ?
        ORDER BY origen_id
        """,
        (tipo,),
    )
    rows: list[dict] = []
    for (
        origen_id,
        nombre,
        fabricante,
        estado,
        stock,
        ns,
        np,
        costo,
        horas,
        responsable,
        fecha_caducidad,
        limite_establecido,
        descripcion,
        min_stock,
        aeronave_instalada,
        imagen,
    ) in cursor.fetchall():
        base = catalog.get(int(origen_id or 0))
        payload = {
            "estado": estado or "",
            "stock": stock or "",
            "costo": costo or "",
            "descripcion": descripcion or "",
            "minStock": min_stock or 0,
            "imagen": imagen or "",
            "aeronaveInstalada": aeronave_instalada or "",
            "fecha_caducidad": fecha_caducidad or "",
            "horas": horas or "",
            "responsable": responsable or "",
            "np": np or "",
            "ns": ns or "",
            "limite_establecido": limite_establecido or "",
        }
        if tipo == "consumible":
            payload["nombre"] = nombre or ""
            payload["fabricante"] = fabricante or ""
        else:
            payload["componente"] = nombre or ""
            payload["fabricante"] = fabricante or ""
        if base:
            payload["reportes"] = base.get("reportes") if isinstance(base.get("reportes"), list) else []
            if not payload["componente"] and not payload.get("nombre"):
                payload["componente"] = base.get("componente") or ""
                payload["nombre"] = base.get("nombre") or ""
        rows.append(store.normalize_row(payload, int(origen_id)))
    return rows


def list_stock(db: sqlite3.Connection, tipo: str | None = None):
    refresh_stock(db)
    kind = str(tipo or "").strip().lower()
    if kind in {"pieza", "piezas", "componentes"}:
        return _rows_from_inventario(db, "pieza")
    if kind in {"consumible", "consumibles"}:
        return _rows_from_inventario(db, "consumible")
    return {
        "piezas": _rows_from_inventario(db, "pieza"),
        "consumibles": _rows_from_inventario(db, "consumible"),
    }


def apply_stock_updates(db: sqlite3.Connection, kind: str, patches: list[dict]) -> list[dict]:
    """Admin2: actualiza stock/valor sin borrar el catálogo de admin1."""
    tipo, store = _stock_store_for_kind(kind)
    refresh_stock(db)
    existing = store.list_rows(db)
    by_id = {int(row.get("id") or 0): row for row in existing}
    for patch in patches:
        if not isinstance(patch, dict):
            continue
        row_id = parse_optional_id(patch.get("id"))
        if row_id is None or row_id not in by_id:
            continue
        base = by_id[row_id]
        fields = pad_fields(base.get("fields"))
        patch_fields = pad_fields(patch.get("fields"))
        stock = first_text(patch.get("stock"), field_at(patch_fields, 3), base.get("stock"), field_at(fields, 3))
        costo = first_text(patch.get("costo"), field_at(patch_fields, 2), base.get("costo"), field_at(fields, 2))
        fields[2] = costo
        fields[3] = stock
        base["fields"] = fields
        base["stock"] = stock
        base["costo"] = costo
        if tipo == "consumible":
            fecha = first_text(
                patch.get("fecha_caducidad"),
                field_at(patch_fields, 9),
                base.get("fecha_caducidad"),
                field_at(fields, 9),
            )
            fields[9] = fecha
            base["fecha_caducidad"] = fecha
        by_id[row_id] = base
    saved = replace_rows(db, sorted(by_id.values(), key=lambda item: int(item.get("id") or 0)), store)
    return _rows_from_inventario(db, tipo)


def append_componente_reporte(db: sqlite3.Connection, pieza_id: int, reporte: dict) -> list[dict] | None:
    store = STORES["componentes"]
    existing = store.list_rows(db)
    updated = None
    next_rows = []
    for row in existing:
        if int(row.get("id") or 0) != pieza_id:
            next_rows.append(row)
            continue
        reportes = row.get("reportes") if isinstance(row.get("reportes"), list) else []
        next_rows.append({**row, "reportes": [reporte, *reportes]})
        updated = next_rows[-1]
    if updated is None:
        return None
    replace_rows(db, next_rows, store)
    return updated


def catalog_from_path(path: str) -> CatalogStore | None:
    for name, store in STORES.items():
        prefix = f"/api/{name}"
        if path == prefix or path.startswith(prefix + "/"):
            return store
    return None


def list_rows(db: sqlite3.Connection, store: CatalogStore) -> list[dict]:
    return store.list_rows(db)


def get_row(db: sqlite3.Connection, store: CatalogStore, row_id: int) -> dict | None:
    return store.get_row(db, row_id)


def replace_rows(db: sqlite3.Connection, rows: list[dict], store: CatalogStore) -> list[dict]:
    saved = store.replace_rows(db, rows)
    refresh_stock(db)
    return saved


def delete_row(db: sqlite3.Connection, row_id: int, store: CatalogStore) -> bool:
    deleted = store.delete_row(db, row_id)
    if deleted:
        refresh_stock(db)
    return deleted


def seed_if_empty() -> None:
    db = connect()
    try:
        for store in STORES.values():
            count = db.execute(f"SELECT COUNT(*) FROM {store.table}").fetchone()[0]
            if count == 0 and store.initial:
                store.replace_rows(db, store.initial)
    finally:
        db.close()
