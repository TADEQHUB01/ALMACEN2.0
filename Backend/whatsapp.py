"""Envía alertas de texto a Meta WhatsApp por POST.

No lee la base de datos, ni imágenes, ni PDF/XML, ni contraseñas del almacén.
Solo recibe un texto corto ya armado y hace el POST a Graph API.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

GRAPH_HOST = "https://graph.facebook.com"
MAX_ALERT_CHARS = 900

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
    "passwd",
    "secret",
    "base64,",
)


def is_configured() -> bool:
    if os.getenv("WHATSAPP_ENABLED", "true").strip().lower() in {"0", "false", "no"}:
        return False
    return bool(
        os.getenv("WHATSAPP_TOKEN", "").strip()
        and os.getenv("WHATSAPP_PHONE_NUMBER_ID", "").strip()
        and os.getenv("WHATSAPP_TO", "").strip()
    )


def recipients() -> list[str]:
    raw = os.getenv("WHATSAPP_TO", "")
    return [item.strip() for item in raw.replace(";", ",").split(",") if item.strip()]


def _graph_url() -> str:
    version = os.getenv("WHATSAPP_API_VERSION", "v21.0").strip() or "v21.0"
    phone_id = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "").strip()
    if "/" in phone_id or "\\" in phone_id or ".." in phone_id:
        return ""
    return f"{GRAPH_HOST}/{version}/{phone_id}/messages"


def _blocked_content(text: str) -> bool:
    lowered = text.lower()
    return any(marker in lowered for marker in _BLOCKED_MARKERS)


def _payload_for(to: str, body: str) -> dict:
    template = os.getenv("WHATSAPP_TEMPLATE_NAME", "").strip()
    language = os.getenv("WHATSAPP_TEMPLATE_LANG", "es_MX").strip() or "es_MX"
    if template:
        return {
            "messaging_product": "whatsapp",
            "to": to,
            "type": "template",
            "template": {
                "name": template,
                "language": {"code": language},
                "components": [
                    {
                        "type": "body",
                        "parameters": [{"type": "text", "text": body}],
                    }
                ],
            },
        }
    return {
        "messaging_product": "whatsapp",
        "to": to,
        "type": "text",
        "text": {"body": body, "preview_url": False},
    }


def send_whatsapp(alert_text: str) -> dict:
    if not isinstance(alert_text, str):
        return {"sent": False, "reason": "invalid_payload", "results": []}

    text = "\n".join(line.strip() for line in alert_text.splitlines() if line.strip())
    if not text:
        return {"sent": False, "reason": "empty_message", "results": []}
    if len(text) > MAX_ALERT_CHARS:
        text = text[:MAX_ALERT_CHARS].rstrip()
    if _blocked_content(text):
        return {"sent": False, "reason": "blocked_sensitive_content", "results": []}
    if not is_configured():
        return {"sent": False, "reason": "whatsapp_not_configured", "results": []}

    url = _graph_url()
    token = os.getenv("WHATSAPP_TOKEN", "").strip()
    if not url or not token:
        return {"sent": False, "reason": "whatsapp_not_configured", "results": []}

    results = []
    any_ok = False
    for to in recipients():
        payload = json.dumps(_payload_for(to, text)).encode("utf-8")
        request = urllib.request.Request(
            url,
            data=payload,
            method="POST",
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                response.read()
                results.append({"ok": True, "status": response.status})
                any_ok = True
        except urllib.error.HTTPError as error:
            error.read()
            results.append({"ok": False, "status": error.code})
        except Exception:  # noqa: BLE001
            results.append({"ok": False, "status": 0})

    return {
        "sent": any_ok,
        "reason": None if any_ok else "send_failed",
        "results": results,
    }
