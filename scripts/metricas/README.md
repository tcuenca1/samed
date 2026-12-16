# Scripts de métricas SAMed (`CI-704`)

Calcula las 12 métricas oficiales (`MET-001` a `MET-012`, `Catalogo_Metricas_v1.md`) a partir de salidas reales de pruebas y monitoreo, sin inventar cifras (`"Sin dato"` si falta una entrada).

## Uso

```bash
python scripts/metricas/calcular_metricas.py \
  --input-dir evidencias/MET/v1.0.0 \
  --version v1.0.0 \
  --output-json evidencias/MET/v1.0.0/resumen.json \
  --output-md evidencias/MET/v1.0.0/resumen.md
```

## Pruebas unitarias del script

```bash
python -m unittest discover -s scripts/metricas
```
