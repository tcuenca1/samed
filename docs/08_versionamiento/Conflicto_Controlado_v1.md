# Evidencia de conflicto de integración controlado — SAMed

ID: `CI-816` · Evidencia: `EVI-GC-002` · Versión: `v1` · Fecha: `2026-12-15` · Responsable: `Terry` · Rama destino: `develop`

---

## 1. Contexto y ramas participantes (`Plan_GC_v1.md` §5)

Se generó un conflicto de integración real sobre el archivo compartido `packages/shared/src/permisos.ts` (`CI-604`) partiendo del mismo ancestro común en `develop` (`2c241d8`):

| Rama | Autor | Commit | Cambio introducido |
|---|---|---|---|
| `feat/permisos-seguridad` (PR #27, fusionada primero en `develop` `b070bea`) | Neyls (`@TheBat849`) | `fb94ebd` | Agrega helper `esRolClinico(rol)` para reforzar separación de datos clínicos (`RNF-108`). |
| `feat/permisos-auditoria` | Terry (`@tcuenca1`) | `46f3bf5` | Agrega `'prescriptions:read'` al rol `AUDITOR` (`RF-017`) y helper `listarPermisos(rol)`. |

---

## 2. Salida literal del conflicto (`git merge develop` y `git status`)

```text
Auto-merging packages/shared/src/permisos.ts
CONFLICT (content): Merge conflict in packages/shared/src/permisos.ts
Automatic merge failed; fix conflicts and then commit the result.

On branch feat/permisos-auditoria
You have unmerged paths.
  (fix conflicts and run "git commit")
  (use "git merge --abort" to abort the merge)

Unmerged paths:
  (use "git add <file>..." to mark resolution)
	both modified:   packages/shared/src/permisos.ts
```

### Marcadores literales capturados en `packages/shared/src/permisos.ts`

```ts
/**
<<<<<<< HEAD
 * Devuelve copia inmutable de los permisos asignados a un rol (RF-003, RF-017).
 */
export function listarPermisos(rol: Role): readonly PermisoAccion[] {
  return [...(PERMISOS_POR_ROL[rol] ?? [])];
=======
 * Determina si el rol puede consultar datos clinicos del paciente (RNF-108).
 * ADMINISTRADOR y AUDITOR estan excluidos de datos clinicos mutables.
 */
export function esRolClinico(rol: Role): boolean {
  return rol === Role.MEDICO || rol === Role.FARMACEUTICO || rol === Role.ENFERMERIA;
>>>>>>> develop
}
```

---

## 3. Resolución aplicada (preservando ambos aportes)

Sin descartar ningún cambio ni forzar sobrescritura, se conservaron:
1. `'prescriptions:read'` en `PERMISOS_POR_ROL[Role.AUDITOR]` y `listarPermisos(rol)` (`RF-017`).
2. `esRolClinico(rol)` (`RNF-108`).

---

## 4. Verificación posterior a la resolución

- `npm run build` en `packages/shared/`: compila sin errores (`dist/` actualizado).
- `npm test` en `apps/api/`: 5 suites, 18/18 pruebas en verde (`TC-110..118`, `TC-201..208`, `core.spec.ts`).
- Integración limpia mediante Pull Request a `develop` sin pérdida de historial.
