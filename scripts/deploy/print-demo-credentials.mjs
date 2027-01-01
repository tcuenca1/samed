#!/usr/bin/env node
/**
 * Imprime credenciales sintéticas del seed, códigos TOTP vigentes,
 * códigos de respaldo MFA (RFC-001) y códigos QR de pacientes para la sustentación.
 * Solo lectura: no modifica la base de datos ni almacena secretos reales.
 */
import { createHash, createHmac } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;

function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input) {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function deriveSeedMfaSecret(username) {
  const digest = createHash('sha256')
    .update(`samed-local-seed-mfa:${username}`)
    .digest()
    .subarray(0, 20);
  return encodeBase32(digest);
}

function deriveSeedBackupCodes(username, count = 5) {
  const codes = [];
  for (let i = 1; i <= count; i++) {
    const hex = createHash('sha256')
      .update(`samed-local-seed-backup:${username}:${i}`)
      .digest('hex')
      .toUpperCase();
    codes.push(`${hex.slice(0, 4)}-${hex.slice(4, 8)}`);
  }
  return codes;
}

function generateTotp(secretBase32, timestampMs = Date.now()) {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / TOTP_STEP_SECONDS);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return (binary % 10 ** TOTP_DIGITS).toString().padStart(TOTP_DIGITS, '0');
}

const now = Date.now();
const secondsRemaining = TOTP_STEP_SECONDS - (Math.floor(now / 1000) % TOTP_STEP_SECONDS);
const defaultPassword = process.env.SEED_DEFAULT_PASSWORD ?? 'Samed2026!';

const users = [
  { username: 'admin.samed', role: 'ADMINISTRADOR' },
  { username: 'medico.samed', role: 'MEDICO' },
  { username: 'farmacia.samed', role: 'FARMACEUTICO' },
  { username: 'enfermeria.samed', role: 'ENFERMERIA' },
  { username: 'auditor.samed', role: 'AUDITOR' },
];

console.log('=== SAMed — Hoja Rapida de Sustentacion (Datos 100% Sinteticos) ===');
console.log(`Contrasena seed por defecto: ${defaultPassword}`);
console.log(`Ventana TOTP vigente       : ${secondsRemaining}s restantes\n`);

for (const u of users) {
  const secret = deriveSeedMfaSecret(u.username);
  const totp = generateTotp(secret, now);
  const backups = deriveSeedBackupCodes(u.username);
  console.log(`[${u.role}] ${u.username}`);
  console.log(`  TOTP actual     : ${totp}`);
  console.log(`  Backup codes    : ${backups.join(', ')}`);
  console.log(`  Secreto Base32  : ${secret}\n`);
}

console.log('=== Codigos QR de Pacientes Sinteticos ===');
console.log('  SAMED-PAT-0001  -> Paciente Sintetico Uno (Alergia GRAVE a amoxicilina)');
console.log('  SAMED-PAT-0002  -> Paciente Sintetico Dos (Dosis DISPENSADA de Paracetamol 500 mg lista para administrar)');
console.log('  SAMED-PAT-0003  -> Paciente Sintetico Tres (Sin alergias conocidas)');
