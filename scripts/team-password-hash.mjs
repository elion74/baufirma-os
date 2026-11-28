#!/usr/bin/env node
/**
 * Erzeugt TEAM_PASSWORD_HASH (scrypt$N$r$p$saltB64$hashB64) für den Team-Bereich.
 * Liest das Passwort von stdin und gibt NUR den Hash aus (kein Echo des Passworts).
 *
 *   printf '%s' 'mein-passwort' | node scripts/team-password-hash.mjs
 *   node scripts/team-password-hash.mjs < passwort.txt
 *
 * Interaktiv (Eingabe sichtbar im Terminal!) besser: read -rs PW; printf '%s' "$PW" | node scripts/team-password-hash.mjs
 */
import { randomBytes, scrypt } from "node:crypto";

const N = 2 ** 15;
const r = 8;
const p = 1;

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const password = Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");

if (password.length < 12) {
  console.error("Das Passwort muss mindestens 12 Zeichen lang sein.");
  process.exit(1);
}

const salt = randomBytes(16);
scrypt(password.normalize("NFC"), salt, 32, { N, r, p, maxmem: 256 * N * r + 1024 * 1024 }, (error, hash) => {
  if (error) {
    console.error("Hash konnte nicht erzeugt werden:", error.message);
    process.exit(1);
  }
  process.stdout.write(`scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${hash.toString("base64")}\n`);
});
