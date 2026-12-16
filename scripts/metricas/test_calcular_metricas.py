import json
import tempfile
import unittest
from pathlib import Path

from calcular_metricas import compute_all_metrics, render_markdown


class TestCalcularMetricas(unittest.TestCase):
    def test_missing_inputs_return_sin_dato(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            report = compute_all_metrics(Path(tmp), "v1.0.0")
            for idx in range(1, 13):
                met = report["metrics"][f"MET-{idx:03d}"]
                self.assertEqual(met["value"], "Sin dato")
                self.assertIsNone(met["pass"])

    def test_valid_fixture_computes_all_12_metrics(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            lines = ["timestamp_iso,status_code,interval_sec"] + [
                "2026-12-15T12:00:00Z,200,5" for _ in range(720)
            ]
            (d / "health_probes.csv").write_text("\n".join(lines), encoding="utf-8")
            (d / "k6_summary.json").write_text(
                json.dumps({"p95_ms": 182.4, "error_rate_pct": 0.0}), encoding="utf-8"
            )
            (d / "defects.json").write_text(
                json.dumps(
                    {
                        "found_before_release": 9,
                        "escaped_after_release": 1,
                        "critical_escaped": 0,
                        "cleanroom_defects": 0,
                        "rest_defects": 4,
                    }
                ),
                encoding="utf-8",
            )
            (d / "cloc.json").write_text(
                json.dumps({"cleanroom_loc": 450, "rest_loc": 2500}), encoding="utf-8"
            )
            (d / "cleanroom_cert.json").write_text(
                json.dumps({"passed": 100, "total": 100}), encoding="utf-8"
            )
            (d / "security_summary.json").write_text(
                json.dumps({"open_high_risks": 0}), encoding="utf-8"
            )
            (d / "requirements_trace.json").write_text(
                json.dumps({"covered": 37, "total": 37}), encoding="utf-8"
            )

            report = compute_all_metrics(d, "v1.0.0")
            self.assertEqual(report["metrics"]["MET-001"]["value"], 100.0)
            self.assertTrue(report["metrics"]["MET-001"]["pass"])
            self.assertEqual(report["metrics"]["MET-005"]["value"], 182.4)
            self.assertEqual(report["metrics"]["MET-007"]["value"], 90.0)
            self.assertTrue(report["metrics"]["MET-009"]["pass"])
            self.assertEqual(report["metrics"]["MET-010"]["value"], 100.0)
            md = render_markdown(report)
            self.assertIn("MET-001", md)
            self.assertIn("MET-012", md)


if __name__ == "__main__":
    unittest.main()
