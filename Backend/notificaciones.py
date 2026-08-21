"""Alertas de almacén: solo textos cortos, sin archivos ni secretos."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

TIPOS = {
    "ordenes_nuevas",
    "entrada",
    "salida",
    "pieza_nueva",
    "pieza_borrada",
}

_SAFE_KEYS = {
    "id",
    "componente",
    "fabricante",
    "marca",
    "estado",
    "stock",
    "np",
    "responsable",
    "hora",
    "fecha",
    "movimiento",
    "cantidad",
    "pz",
    "aPedir",
}

_BLOCKED_KEYS = {
    "password",
    "pass",
    "passwd",
    "contra",
    "contrasena",
    "contraseña",
    "token",
    "secret",
    "imagen",
    "image",
    "img",
    "pdf",
    "xml",
    "factura",
    "fields",
    "reportes",
    "archivo",
    "file",
    "base64",
    "payload",
    "data",
    "ns",
}

_BLOCKED_MARKERS = (
    "data:image",
    "data:application/pdf",
    "data:application/xml",
    "data:text/xml",
    "%pdf",
    "<?xml",
    "<xml",
    "password",
    "contraseña",
    "contrasena",
    "base64,",
)


def _is_safe_text(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return True
    if not isinstance(value, str):
        return False
    text = value.strip()
    if not text or len(text) > 120:
        return False
    lowered = text.lower()
    if any(marker in lowered for marker in _BLOCKED_MARKERS):
        return False
    return True


def _clean_value(value: Any) -> str:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return str(value)
    text = str(value).strip()
    return text[:80]


def _pick(datos: dict, *keys: str) -> str:
    for key in keys:
        if key not in _SAFE_KEYS:
            continue
        value = datos.get(key)
        if _is_safe_text(value):
            return _clean_value(value)
    return "—"


def sanitize_datos(raw: Any) -> dict:
    if not isinstance(raw, dict):
        return {}

    clean: dict[str, Any] = {}
    for key, value in raw.items():
        name = str(key).strip()
        lowered = name.lower()
        if lowered in _BLOCKED_KEYS or lowered.startswith(
            ("imagen", "image", "img", "pdf", "xml", "pass", "factura", "token", "secret")
        ):
            continue
        if name == "ordenes" and isinstance(value, list):
            clean["ordenes"] = [
                sanitize_datos(item) for item in value if isinstance(item, dict)
            ][:20]
            continue
        if name not in _SAFE_KEYS:
            continue
        if _is_safe_text(value):
            clean[name] = _clean_value(value)
    return clean


def _lineas_ordenes(datos: dict) -> list[str]:
    items = datos.get("ordenes")
    if not isinstance(items, list):
        return []
    lines = []
    for item in items:
        if not isinstance(item, dict):
            continue
        lines.append(
            f"• {_pick(item, 'componente')} · {_pick(item, 'fabricante', 'marca')} · "
            f"{_pick(item, 'pz', 'aPedir')} pz · {_pick(item, 'estado')}"
        )
    return lines


def build_message(event: dict[str, Any]) -> str:
    tipo = str(event.get("tipo") or "").strip()
    titulo = str(event.get("titulo") or "").strip()[:80]
    datos = sanitize_datos(event.get("datos"))

    if tipo == "ordenes_nuevas":
        lines = _lineas_ordenes(datos)
        count = datos.get("cantidad")
        try:
            count = int(count)
        except (TypeError, ValueError):
            count = len(lines)
        header = titulo or "Almacén — Órdenes nuevas"
        return "\n".join([header, f"Se generaron {count} orden(es)."] + lines[:20])

    if tipo == "entrada":
        header = titulo or "Almacén — Entrada"
        if _pick(datos, "movimiento") == "reingreso":
            header = titulo or "Almacén — Reingreso"
        return "\n".join(
            [
                header,
                f"Pieza {_pick(datos, 'id')}: {_pick(datos, 'componente')}",
                f"Responsable: {_pick(datos, 'responsable')}",
                f"N/P: {_pick(datos, 'np')}",
                f"Fecha: {_pick(datos, 'fecha')} {_pick(datos, 'hora')}".strip(),
            ]
        )

    if tipo == "salida":
        header = titulo or "Almacén — Salida"
        return "\n".join(
            [
                header,
                f"Pieza {_pick(datos, 'id')}: {_pick(datos, 'componente')}",
                f"Responsable: {_pick(datos, 'responsable')}",
                f"N/P: {_pick(datos, 'np')}",
                f"Fecha: {_pick(datos, 'fecha')} {_pick(datos, 'hora')}".strip(),
            ]
        )

    if tipo == "pieza_nueva":
        header = titulo or "Almacén — Pieza nueva"
        return "\n".join(
            [
                header,
                f"ID {_pick(datos, 'id')}: {_pick(datos, 'componente')}",
                f"Fabricante: {_pick(datos, 'fabricante')}",
                f"Estado: {_pick(datos, 'estado')}",
                f"Stock: {_pick(datos, 'stock')} · N/P: {_pick(datos, 'np')}",
            ]
        )

    if tipo == "pieza_borrada":
        header = titulo or "Almacén — Pieza borrada"
        return "\n".join(
            [
                header,
                f"Se eliminó ID {_pick(datos, 'id')}: {_pick(datos, 'componente')}",
                f"Fabricante: {_pick(datos, 'fabricante')}",
                f"N/P: {_pick(datos, 'np')}",
            ]
        )

    return titulo or "Almacén — Notificación"


def stamp_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
