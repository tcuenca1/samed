#!/usr/bin/env python3
"""
Calculador reproducible de metricas SAMed (CI-704, MET-001..MET-012).
Lee artefactos reales desde --input-dir; cualquier entrada ausente se marca
como "Sin dato" (nunca inventa cifras).
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path
from typing import Any


def read_json(path: Path) -> Any | None:
    if not path.is_file():
        return None
    return json.loads(path.read_text(encoding="utf-8-sig"))


def compute_health_metrics(csv_path: Path) -> dict[str, Any]:
    """
    MET-001 (Disponibilidad >= 98.0%), MET-002 (MTTF >= 60 min),
    MET-003 (MTTR <= 60 s), MET-004 (MTBF >= 61 min).
    Formato CSV esperado: timestamp_iso,status_code,interval_sec
    """
    if not csv_path.is_file():
        return {
            "MET-001": {"value": "Sin dato", "unit": "%", "threshold": ">= 98.0", "pass": None},
            "MET-002": {"value": "Sin dato", "unit": "min", "threshold": ">= 60.0", "pass": None},
            "MET-003": {"value": "Sin dato", "unit": "s", "threshold": "<= 60.0", "pass": None},
            "MET-004": {"value": "Sin dato", "unit": "min", "threshold": ">= 61.0", "pass": None},
        }

    rows = []
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            rows.append(
                (
                    int(row["status_code"]) == 200,
                    float(row.get("interval_sec", 5.0)),
                )
            )

    if not rows:
        return compute_health_metrics(Path("__missing__"))

    total_sec = sum(interval for _, interval in rows)
    up_sec = sum(interval for ok, interval in rows if ok)
    down_sec = total_sec - up_sec
    availability = round((up_sec / total_sec) * 100.0, 3) if total_sec > 0 else 0.0

    incidents = 0
    in_failure = False
    for ok, _ in rows:
        if not ok and not in_failure:
            incidents += 1
            in_failure = True
        elif ok and in_failure:
            in_failure = False

    if incidents == 0:
        mttf_min = round(up_sec / 60.0, 2)
        mttr_sec = 0.0
        mtbf_min = mttf_min
    else:
        mttf_min = round((up_sec / incidents) / 60.0, 2)
        mttr_sec = round(down_sec / incidents, 2)
        mtbf_min = round(mttf_min + (mttr_sec / 60.0), 2)

    return {
        "MET-001": {"value": availability, "unit": "%", "threshold": ">= 98.0", "pass": availability >= 98.0},
        "MET-002": {"value": mttf_min, "unit": "min", "threshold": ">= 60.0", "pass": mttf_min >= 60.0},
        "MET-003": {"value": mttr_sec, "unit": "s", "threshold": "<= 60.0", "pass": mttr_sec <= 60.0},
        "MET-004": {"value": mtbf_min, "unit": "min", "threshold": ">= 61.0", "pass": mtbf_min >= 61.0},
    }


def compute_all_metrics(input_dir: Path, version: str) -> dict[str, Any]:
    metrics = compute_health_metrics(input_dir / "health_probes.csv")

    k6 = read_json(input_dir / "k6_summary.json")
    if k6 and "p95_ms" in k6 and "error_rate_pct" in k6:
        p95 = round(float(k6["p95_ms"]), 2)
        err_pct = round(float(k6["error_rate_pct"]), 3)
        metrics["MET-005"] = {"value": p95, "unit": "ms", "threshold": "<= 500", "pass": p95 <= 500.0}
        metrics["MET-006"] = {"value": err_pct, "unit": "%", "threshold": "< 1.0", "pass": err_pct < 1.0}
    else:
        metrics["MET-005"] = {"value": "Sin dato", "unit": "ms", "threshold": "<= 500", "pass": None}
        metrics["MET-006"] = {"value": "Sin dato", "unit": "%", "threshold": "< 1.0", "pass": None}

    defects = read_json(input_dir / "defects.json")
    if defects and "found_before_release" in defects and "escaped_after_release" in defects:
        before = int(defects["found_before_release"])
        escaped = int(defects["escaped_after_release"])
        total = before + escaped
        dre = round((before / total) * 100.0, 2) if total > 0 else 100.0
        crit_escaped = int(defects.get("critical_escaped", 0))
        metrics["MET-007"] = {"value": dre, "unit": "%", "threshold": ">= 85.0", "pass": dre >= 85.0}
        metrics["MET-008"] = {"value": crit_escaped, "unit": "defectos", "threshold": "== 0", "pass": crit_escaped == 0}
    else:
        metrics["MET-007"] = {"value": "Sin dato", "unit": "%", "threshold": ">= 85.0", "pass": None}
        metrics["MET-008"] = {"value": "Sin dato", "unit": "defectos", "threshold": "== 0", "pass": None}

    cloc = read_json(input_dir / "cloc.json")
    if cloc and defects and "cleanroom_loc" in cloc and "rest_loc" in cloc:
        cr_kloc = max(float(cloc["cleanroom_loc"]) / 1000.0, 0.001)
        rest_kloc = max(float(cloc["rest_loc"]) / 1000.0, 0.001)
        cr_def = int(defects.get("cleanroom_defects", 0))
        rest_def = int(defects.get("rest_defects", 0))
        cr_dens = round(cr_def / cr_kloc, 2)
        rest_dens = round(rest_def / rest_kloc, 2)
        metrics["MET-009"] = {
            "value": {"cleanroom_def_kloc": cr_dens, "rest_def_kloc": rest_dens},
            "unit": "DEF/KLOC",
            "threshold": "cleanroom <= rest",
            "pass": cr_dens <= rest_dens,
        }
    else:
        metrics["MET-009"] = {"value": "Sin dato", "unit": "DEF/KLOC", "threshold": "cleanroom <= rest", "pass": None}

    cert = read_json(input_dir / "cleanroom_cert.json")
    if cert and "passed" in cert and "total" in cert and int(cert["total"]) > 0:
        rate = round((int(cert["passed"]) / int(cert["total"])) * 100.0, 2)
        metrics["MET-010"] = {"value": rate, "unit": "%", "threshold": "== 100.0", "pass": rate == 100.0}
    else:
        metrics["MET-010"] = {"value": "Sin dato", "unit": "%", "threshold": "== 100.0", "pass": None}

    sec = read_json(input_dir / "security_summary.json")
    if sec and "open_high_risks" in sec:
        open_high = int(sec["open_high_risks"])
        metrics["MET-011"] = {"value": open_high, "unit": "riesgos", "threshold": "== 0", "pass": open_high == 0}
    else:
        metrics["MET-011"] = {"value": "Sin dato", "unit": "riesgos", "threshold": "== 0", "pass": None}

    trace = read_json(input_dir / "requirements_trace.json")
    if trace and "covered" in trace and "total" in trace and int(trace["total"]) > 0:
        cov = round((int(trace["covered"]) / int(trace["total"])) * 100.0, 2)
        metrics["MET-012"] = {"value": cov, "unit": "%", "threshold": "== 100.0", "pass": cov == 100.0}
    else:
        metrics["MET-012"] = {"value": "Sin dato", "unit": "%", "threshold": "== 100.0", "pass": None}

    return {"version": version, "metrics": metrics}


def render_markdown(report: dict[str, Any]) -> str:
    lines = [
        f"# Reporte de métricas SAMed — Versión `{report['version']}`",
        "",
        "| ID | Valor | Unidad | Umbral | Cumple |",
        "|---|---|---|---|---|",
    ]
    for met_id, info in report["metrics"].items():
        status = "Sin dato" if info["pass"] is None else ("Sí" if info["pass"] else "No")
        lines.append(f"| `{met_id}` | `{info['value']}` | {info['unit']} | {info['threshold']} | {status} |")
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description="Calcula MET-001..MET-012 de SAMed (CI-704).")
    parser.add_argument("--input-dir", required=True, type=Path)
    parser.add_argument("--version", default="v1.0.0")
    parser.add_argument("--output-json", type=Path)
    parser.add_argument("--output-md", type=Path)
    args = parser.parse_args()

    report = compute_all_metrics(args.input_dir, args.version)
    md = render_markdown(report)

    if args.output_json:
        args.output_json.parent.mkdir(parents=True, exist_ok=True)
        args.output_json.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    if args.output_md:
        args.output_md.parent.mkdir(parents=True, exist_ok=True)
        args.output_md.write_text(md, encoding="utf-8")

    print(md)


if __name__ == "__main__":
    main()
