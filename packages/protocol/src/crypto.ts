/**
 * Shared E2EE crypto primitives using standard Web Crypto API.
 * Runs identically in Bun (daemon/relay) and mobile browsers (iOS Safari / Android Chrome).
 *
 * Key agreement: ECDH P-256 -> HKDF-SHA256 -> AES-256-GCM
 */

export interface SerializedKeyPair {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}

export interface EncryptedPayload {
  iv: string; // base64url (12 bytes)
  ct: string; // base64url (ciphertext + 16-byte GCM tag)
}

const HKDF_INFO = new TextEncoder().encode("subvox-e2ee-v1");
const HKDF_SALT = new TextEncoder().encode("subvox-p256-salt-v1");

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function generateIdentityKeyPair(): Promise<SerializedKeyPair> {
  const kp = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const [publicKeyJwk, privateKeyJwk] = await Promise.all([
    crypto.subtle.exportKey("jwk", kp.publicKey),
    crypto.subtle.exportKey("jwk", kp.privateKey),
  ]);
  return { publicKeyJwk, privateKeyJwk };
}

export async function deriveSharedAesKey(
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey,
): Promise<CryptoKey> {
  const [myPrivateKey, peerPublicKey] = await Promise.all([
    crypto.subtle.importKey(
      "jwk",
      myPrivateKeyJwk,
      { name: "ECDH", namedCurve: "P-256" },
      false,
      ["deriveBits"],
    ),
    crypto.subtle.importKey(
      "jwk",
      peerPublicKeyJwk,
      { name: "ECDH", namedCurve: "P-256" },
      false,
      [],
    ),
  ]);

  const sharedBits = await crypto.subtle.deriveBits(
    { name: "ECDH", public: peerPublicKey },
    myPrivateKey,
    256,
  );

  const hkdfKey = await crypto.subtle.importKey("raw", sharedBits, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: HKDF_SALT, info: HKDF_INFO },
    hkdfKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptJson(sharedKey: CryptoKey, data: unknown): Promise<EncryptedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, sharedKey, plaintext),
  );
  return { iv: toBase64Url(iv), ct: toBase64Url(ciphertext) };
}

export async function decryptJson<T = unknown>(
  sharedKey: CryptoKey,
  payload: EncryptedPayload,
): Promise<T> {
  const iv = fromBase64Url(payload.iv);
  const ct = fromBase64Url(payload.ct);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    sharedKey,
    ct as BufferSource,
  );
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

export function randomToken(bytes = 16): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}
