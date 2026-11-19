import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
} from "node:crypto";

export function newSqliteSecret(): string {
  const { privateKey } = generateKeyPairSync("ed25519");
  return privateKey
    .export({ format: "der", type: "pkcs8" })
    .toString("base64url");
}

export const hasSqliteSecret = (value: string) =>
  /^[A-Za-z0-9_-]{64}$/.test(value) &&
  Buffer.from(value, "base64url").length === 48;

const privateKeyOf = (secret: string) =>
  createPrivateKey({
    key: Buffer.from(secret, "base64url"),
    format: "der",
    type: "pkcs8",
  });

export function sqliteJwtKey(secret: string): string {
  const spki = createPublicKey(privateKeyOf(secret)).export({
    format: "der",
    type: "spki",
  });
  return spki.subarray(spki.length - 32).toString("base64url");
}

export function sqliteToken(secret: string): string {
  const part = (v: unknown) =>
    Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = part({ alg: "EdDSA", typ: "JWT" });
  const body = part({ a: "rw", iat: now, exp: now + 60 });
  const sig = sign(
    null,
    Buffer.from(`${head}.${body}`),
    privateKeyOf(secret),
  ).toString("base64url");
  return `${head}.${body}.${sig}`;
}
