import shutil
import tempfile
import unittest
from pathlib import Path
import sys
import openpyxl

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "scripts"))
import validar_expediente as ve  # noqa: E402


class TestValidarExpediente(unittest.TestCase):
    def test_expediente_real_sin_huecos_bloqueantes(self) -> None:
        matrix = REPO_ROOT / "docs" / "11_matrices" / "Matriz_Maestra_v1.xlsx"
        registro = REPO_ROOT / "evidencias" / "Registro_Evidencias.md"
        res = ve.validate_expediente(REPO_ROOT, matrix, registro)
        self.assertTrue(res["ok"], f"Se encontraron huecos bloqueantes: {res['huecos']}")
        self.assertGreaterEqual(res["total_reqs"], 78)
        self.assertGreaterEqual(res["critical_reqs"], 49)

    def test_detecta_fila_critica_sin_evidencia(self) -> None:
        src = REPO_ROOT / "docs" / "11_matrices" / "Matriz_Maestra_v1.xlsx"
        registro = REPO_ROOT / "evidencias" / "Registro_Evidencias.md"
        with tempfile.TemporaryDirectory() as tmp:
            copy_xlsx = Path(tmp) / "Matriz_bad.xlsx"
            shutil.copy2(src, copy_xlsx)
            wb = openpyxl.load_workbook(copy_xlsx)
            ws = wb["Matriz"]
            ws.cell(2, 9, "Sin dato")
            wb.save(copy_xlsx)

            res = ve.validate_expediente(REPO_ROOT, copy_xlsx, registro)
            self.assertFalse(res["ok"])
            self.assertTrue(any(h["tipo"] in {"falta_evidencia_o_dato", "falta_evidencia"} for h in res["huecos"]))


if __name__ == "__main__":
    unittest.main()
