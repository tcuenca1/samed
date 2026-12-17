#!/usr/bin/env python3
"""
Sondeo real de disponibilidad sobre GET /health (MET-001..MET-004).
Uso: python scripts/carga/probe_health.py --url http://127.0.0.1:3000/health --count 30 --interval 1 --output evidencias/MET/v1.0.0/health_probes.csv
"""
from __future__ import annotations

import argparse
import csv
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path


def probe_once(url: str, timeout: float = 3.0) -> int:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            return int(resp.status)
    except urllib.error.HTTPError as err:
        return int(err.code)
    except Exception:
        return 0


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:3000/health")
    parser.add_argument("--count", type=int, default=30)
    parser.add_argument("--interval", type=float, default=1.0)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["timestamp_iso", "status_code", "interval_sec"])
        for i in range(args.count):
            ts = datetime.now(timezone.utc).isoformat()
            code = probe_once(args.url)
            writer.writerow([ts, code, args.interval])
            if i < args.count - 1:
                time.sleep(args.interval)

    print(f"Sondeo completado ({args.count} muestras) -> {args.output}")


if __name__ == "__main__":
    main()
