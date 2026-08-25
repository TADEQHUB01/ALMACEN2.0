"""Envía alertas de texto a Meta WhatsApp por POST.

Las alertas se acumulan durante el día y se envían en un solo reporte
al final del día (hora configurable con WHATSAPP_REPORT_TIME, en GMT).
"""

from __future__ import annotations

import json
import os
import threading
import time
import urllib.error
import urllib.request

GRAPH_HOST = "https://graph.facebook.com" # URL de la API de Facebook
MAX_ALERT_CHARS = 900
DEFAULT_REPORT_TIME = "15:00"
THREAD_REPORTE_DIARIO = "whatsapp-reporte-diario"

_BLOCKED_MARKERS = (
    "data:image",
    "data:application/pdf", # PDF
    "data:application/xml", # XML
    "data:text/xml", # XML
    "%pdf", # PDF
    "<?xml", # XML  
    "<xml",
    "password",
    "contraseña",
    "contrasena",
    "passwd",
    "secret",
    "base64,",
)

_lock = threading.Lock()
_pending_alerts: list[str] = []
_last_report_date: tuple[int, int, int] | None = None
_scheduler_started = False


def report_time() -> str:
    raw = os.getenv("WHATSAPP_REPORT_TIME", DEFAULT_REPORT_TIME).strip()
    return raw or DEFAULT_REPORT_TIME


def _parse_report_time() -> tuple[int, int]:
    raw = report_time()
    try:
        hour_str, minute_str = raw.split(":", 1)
        hour = int(hour_str)
        minute = int(minute_str)
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return hour, minute
    except (TypeError, ValueError):
        pass
    return 15, 0


def _today_gmt() -> tuple[int, int, int]:
    now = time.gmtime()
    return now.tm_year, now.tm_mon, now.tm_mday


def _minutes_since_midnight_gmt() -> int:
    now = time.gmtime()
    return now.tm_hour * 60 + now.tm_min


def _format_today_gmt() -> str:
    return time.strftime("%d/%m/%Y", time.gmtime())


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


def _dispatch_whatsapp(text: str) -> dict:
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


def _build_daily_report(alerts: list[str]) -> str:
    today = _format_today_gmt()
    header = f"Almacén — Reporte del día {today}\nTotal: {len(alerts)} evento(s)\n"
    body = "\n\n".join(f"{index}. {alert}" for index, alert in enumerate(alerts, start=1))
    report = f"{header}\n{body}".strip()
    if len(report) > MAX_ALERT_CHARS:
        report = report[:MAX_ALERT_CHARS].rstrip()
        report += "\n… (reporte truncado)"
    return report


def _should_send_daily_report() -> bool:
    global _last_report_date
    today = _today_gmt()
    if _last_report_date == today:
        return False
    hour, minute = _parse_report_time()
    return _minutes_since_midnight_gmt() >= hour * 60 + minute


def _flush_daily_report() -> dict | None:
    global _last_report_date

    with _lock:
        if not _pending_alerts:
            _last_report_date = _today_gmt()
            return None
        alerts = list(_pending_alerts)
        _pending_alerts.clear()

    report = _build_daily_report(alerts)
    if _blocked_content(report):
        with _lock:
            _pending_alerts[:0] = alerts
        return {"sent": False, "reason": "blocked_sensitive_content", "results": []}

    result = _dispatch_whatsapp(report)
    if result.get("sent"):
        _last_report_date = _today_gmt()
    else:
        with _lock:
            _pending_alerts[:0] = alerts
    return result


def _scheduler_loop() -> None:
    while True:
        try:
            if _should_send_daily_report():
                _flush_daily_report()
        except Exception:  # noqa: BLE001
            pass
        time.sleep(30)


def start_reporte_diario() -> None:
    global _scheduler_started
    if _scheduler_started:
        return
    _scheduler_started = True
    thread = threading.Thread(target=_scheduler_loop, name=THREAD_REPORTE_DIARIO, daemon=True)
    thread.start()


def send_whatsapp(alert_text: str) -> dict:
    if not isinstance(alert_text, str):
        return {"sent": False, "reason": "invalid_payload", "results": []}

    text = "\n".join(line.strip() for line in alert_text.splitlines() if line.strip())
    if not text:
        return {"sent": False, "reason": "empty_message", "results": []}
    if _blocked_content(text):
        return {"sent": False, "reason": "blocked_sensitive_content", "results": []}
    if not is_configured():
        return {"sent": False, "reason": "whatsapp_not_configured", "results": []}

    with _lock:
        _pending_alerts.append(text)
        queued_count = len(_pending_alerts)

    return {
        "sent": False,
        "reason": "queued_for_daily_report",
        "queued_count": queued_count,
        "report_time": report_time(),
        "results": [],
    }
