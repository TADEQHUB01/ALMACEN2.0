#!/usr/bin/env python3
"""Limpia por completo la base de datos y los archivos de Backend/data."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from catalogo import DATA_DIR, DB_PATH, connect, refresh_stock

KEEP_IN_DATA = {".gitkeep"}


def clear_database() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    if DB_PATH.exists():
        db = connect()
        try:
            db.execute("DELETE FROM componentes")
            db.execute("DELETE FROM consumibles")
            db.execute("DELETE FROM inventario_administrativo")
            db.execute("DELETE FROM entradas_salidas")
            db.commit()
            refresh_stock(db)
        finally:
            db.close()
        DB_PATH.unlink()

    removed = []
    for path in DATA_DIR.iterdir():
        if not path.is_file():
            continue
        if path.name in KEEP_IN_DATA:
            continue
        path.unlink()
        removed.append(path.name)

    connect().close()

    print(f"Datos en: {DATA_DIR}")
    print(f"Base de datos limpia: {DB_PATH.name} recreada vacia")
    if removed:
        print("Archivos eliminados:", ", ".join(sorted(removed)))
    else:
        print("No habia archivos extra en data/")
    print("Tablas vacias: componentes, consumibles, inventario_administrativo, entradas_salidas")


if __name__ == "__main__":
    clear_database()
