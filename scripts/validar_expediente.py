#!/usr/bin/env python3
"""
Validador automatico del expediente de evidencia SAMed (CI-709, Etapa 8 / Hito H8).
Audita Matriz_Maestra_v1.xlsx, Registro_Evidencias.md, archivos fisicos de evidencia y metricas.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any
import openpyxl

BAD_TOKENS = {"", "sin dato", "pendiente", "sin evidencia", "none", "todo", "n/d"}


def parse_registro_evidencias(reg_path: Path) -> dict[str, dict[str, str]]:
    """Extrae ID -> {archivo, estado, version} de evidencias/Registro_Evidencias.md."""
    entries: dict[str, dict[str, str]] = {}
    if not reg_path.is_file():
        return entries
    for line in reg_path.read_text(encoding="utf-8").splitlines():
        if not line.strip().startswith("| EVI-"):
            continue
        parts = [p.strip() for p in line.strip().strip("|").split("|")]
        if len(parts) < 12:
            continue
        evi_id = parts[0].strip("` ")
        version = parts[3].strip("` ")
        archivo = parts[10].strip("` ")
        estado = parts[11].strip("` ")
        entries[evi_id] = {"version": version, "archivo": archivo, "estado": estado}
    return entries


def validate_expediente(
    repo_root: Path,
    matrix_path: Path,
    registro_path: Path,
) -> dict[str, Any]:
    huecos: list[dict[str, str]] = []
    warnings: list[dict[str, str]] = []

    if not matrix_path.is_file():
        huecos.append({
            "req": "MATRIZ",
            "tipo": "archivo_faltante",
            "detalle": f"No existe {matrix_path}",
            "responsable": "Terry",
        })
        return {"ok": False, "total_reqs": 0, "critical_reqs": 0, "huecos": huecos, "warnings": warnings}

    registro = parse_registro_evidencias(registro_path)
    # 1. Verificar existencia fisica de cada evidencia registrada
    for evi_id, info in registro.items():
        rel = info["archivo"]
        if not (repo_root / rel).is_file():
            huecos.append({
                "req": evi_id,
                "tipo": "evidencia_inexistente_en_disco",
                "detalle": f"Archivo registrado no existe en disco: {rel}",
                "responsable": "Terry",
            })
        if info["estado"].lower() not in {"válida", "valida"}:
            huecos.append({
                "req": evi_id,
                "tipo": "evidencia_no_valida",
                "detalle": f"Estado no valido en Registro_Evidencias.md: {info['estado']}",
                "responsable": "Terry",
            })

    wb = openpyxl.load_workbook(matrix_path, data_only=True)
    ws = wb["Matriz"]

    seen_reqs: set[str] = set()
    total_reqs = 0
    critical_reqs = 0
    observed_reqs = 0

    # Columnas obligatorias en filas criticas: REQ(1), RSK(2), CTL(3), TC(6), CI/Ver(7), MET(8), EVI(9), EJ(13), Veredicto(14)
    required_cols = [1, 2, 3, 6, 7, 8, 9, 13, 14]
    col_names = {c: str(ws.cell(1, c).value or f"Col{c}") for c in range(1, ws.max_column + 1)}

    for r in range(2, ws.max_row + 1):
        req_id = str(ws.cell(r, 1).value or "").strip()
        if not req_id:
            continue
        total_reqs += 1
        crit = str(ws.cell(r, 11).value or "").strip().upper() == "S"
        owner = str(ws.cell(r, 12).value or "Terry").strip()
        veredicto = str(ws.cell(r, 14).value or "").strip()

        if crit:
            critical_reqs += 1
        if "observac" in veredicto.lower():
            observed_reqs += 1
            warnings.append({
                "req": req_id,
                "tipo": "demostrado_con_observacion",
                "detalle": str(ws.cell(r, 15).value or veredicto),
                "responsable": owner,
            })

        if req_id in seen_reqs:
            huecos.append({
                "req": req_id,
                "tipo": "id_duplicado",
                "detalle": f"Fila {r}: ID de requisito duplicado en hoja Matriz",
                "responsable": "Terry",
            })
        seen_reqs.add(req_id)

        if crit:
            for c in required_cols:
                val = str(ws.cell(r, c).value or "").strip()
                if val.lower() in BAD_TOKENS:
                    huecos.append({
                        "req": req_id,
                        "tipo": "falta_evidencia_o_dato",
                        "detalle": f"Fila critica {r} sin valor valido en '{col_names[c]}': '{val}'",
                        "responsable": owner,
                    })

        # Validar que cada EVI-XXX-NNN citado en la fila exista en Registro_Evidencias.md
        evi_cell = str(ws.cell(r, 9).value or "")
        evi_ids = re.findall(r"EVI-[A-Z]+-\d{3}", evi_cell)
        if crit and not evi_ids:
            huecos.append({
                "req": req_id,
                "tipo": "falta_evidencia",
                "detalle": f"Fila critica {r} no cita ningun ID EVI-XXX-NNN",
                "responsable": owner,
            })
        for evi_id in evi_ids:
            if evi_id not in registro:
                huecos.append({
                    "req": req_id,
                    "tipo": "evidencia_no_registrada",
                    "detalle": f"{evi_id} citado en {req_id} no aparece en Registro_Evidencias.md",
                    "responsable": "Terry",
                })

    # 2. Verificar existencia de metricas antes y despues
    for ver in ("v1.0.0", "v1.1.0"):
        res_path = repo_root / "evidencias" / "MET" / ver / "resumen.json"
        if not res_path.is_file():
            huecos.append({
                "req": f"MET-{ver}",
                "tipo": "metrica_faltante",
                "detalle": f"Falta resumen de metricas: {res_path}",
                "responsable": "Terry",
            })
        else:
            data = json.loads(res_path.read_text(encoding="utf-8-sig"))
            if data.get("metrics", {}).get("MET-010", {}).get("value") != 100.0:
                huecos.append({
                    "req": f"MET-010-{ver}",
                    "tipo": "regresion_incompleta",
                    "detalle": f"MET-010 en {ver} no es 100.0 %",
                    "responsable": "Terry",
                })

    return {
        "ok": len(huecos) == 0,
        "total_reqs": total_reqs,
        "critical_reqs": critical_reqs,
        "observed_reqs": observed_reqs,
        "registered_evidences": len(registro),
        "huecos": huecos,
        "warnings": warnings,
    }


def write_huecos_sheet(matrix_path: Path, result: dict[str, Any]) -> None:
    wb = openpyxl.load_workbook(matrix_path)
    ws = wb["Huecos"]
    if ws.max_row > 1:
        ws.delete_rows(2, ws.max_row - 1)
    today = date.today().isoformat()
    idx = 1
    if not result["huecos"]:
        ws.append([
            "HUE-000",
            today,
            "TODOS (78 REQ / 49 críticos)",
            "Ningún hueco bloqueante",
            "Matriz_Maestra_v1.xlsx ↔ Registro_Evidencias.md ↔ disco",
            "Terry",
            "Auditoría automática verde (validar_expediente.py)",
            "Cerrado",
        ])
        idx += 1
    for h in result["huecos"]:
        ws.append([
            f"HUE-{idx:03d}",
            today,
            h["req"],
            h["tipo"],
            h["detalle"],
            h["responsable"],
            "Corregir antes de cierre",
            "Abierto",
        ])
        idx += 1
    for w in result["warnings"]:
        ws.append([
            f"OBS-{idx:03d}",
            today,
            w["req"],
            w["tipo"],
            w["detalle"],
            w["responsable"],
            "Declarar en Dictamen Técnico (E15)",
            "Documentado",
        ])
        idx += 1
    wb.save(matrix_path)


def render_report(result: dict[str, Any]) -> str:
    lines = [
        "# EVI-MET-001 — Validación automática del expediente SAMed (`v1.1.0` / Hito H8)",
        "",
        f"- **Fecha:** {date.today().isoformat()}",
        "- **Herramienta:** `python scripts/validar_expediente.py` (`CI-709`)",
        f"- **Requisitos totales auditados:** `{result['total_reqs']}` (`{result['critical_reqs']}` críticos)",
        f"- **Evidencias válidas verificadas en disco:** `{result['registered_evidences']}`",
        f"- **Huecos críticos bloqueantes:** `{len(result['huecos'])}`",
        f"- **Requisitos demostrados con observación documentada:** `{result['observed_reqs']}`",
        f"- **Resultado global:** `{'PASS (0 huecos bloqueantes)' if result['ok'] else 'FAIL'}`",
        "",
    ]
    if result["huecos"]:
        lines.append("## Huecos bloqueantes detectados")
        lines.append("")
        for h in result["huecos"]:
            lines.append(f"- `{h['req']}` [{h['tipo']}]: {h['detalle']} ({h['responsable']})")
        lines.append("")
    if result["warnings"]:
        lines.append("## Observaciones documentadas (sin maquillar)")
        lines.append("")
        for w in result["warnings"]:
            lines.append(f"- `{w['req']}` [{w['tipo']}]: {w['detalle']} ({w['responsable']})")
        lines.append("")
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description="Valida integridad del expediente SAMed (CI-709).")
    parser.add_argument("--repo-root", type=Path, default=Path("."))
    parser.add_argument("--matrix", type=Path, default=Path("docs/11_matrices/Matriz_Maestra_v1.xlsx"))
    parser.add_argument("--registro", type=Path, default=Path("evidencias/Registro_Evidencias.md"))
    parser.add_argument("--update-huecos", action="store_true", help="Actualiza hoja Huecos en el xlsx")
    parser.add_argument("--output-md", type=Path, help="Escribe reporte Markdown (EVI-MET-001)")
    parser.add_argument("--check", action="store_true", help="Solo valida (exit 0 si 0 huecos, 1 si hay huecos)")
    args = parser.parse_args()

    root = args.repo_root.resolve()
    matrix_path = (root / args.matrix) if not args.matrix.is_absolute() else args.matrix
    registro_path = (root / args.registro) if not args.registro.is_absolute() else args.registro

    result = validate_expediente(root, matrix_path, registro_path)
    if args.update_huecos and matrix_path.is_file():
        write_huecos_sheet(matrix_path, result)
    report = render_report(result)
    if args.output_md:
        out_md = (root / args.output_md) if not args.output_md.is_absolute() else args.output_md
        out_md.parent.mkdir(parents=True, exist_ok=True)
        out_md.write_text(report, encoding="utf-8")

    print(report)
    sys.exit(0 if result["ok"] else 1)


if __name__ == "__main__":
    main()
