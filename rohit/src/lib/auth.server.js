import { deleteCookie, getCookie, setCookie, setResponseStatus } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";

const COOKIE_NAME = "trustchain_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const LOCAL_USER = { id: "local-user", email: "local@trustchain.test", full_name: "Local user" };
const encoder = new TextEncoder();

const toBase64Url = (bytes) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const fromBase64Url = (value) => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(bytes, (character) => character.charCodeAt(0));
};

const sessionKey = async () => {
  const secret = env.SESSION_SECRET || (import.meta.env.DEV ? "local-development-session-key" : "");
  if (!secret || (!import.meta.env.DEV && secret.length < 32)) {
    throw new Error("Set a SESSION_SECRET with at least 32 characters before enabling production sign-in.");
  }
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
};

async function createSession(user) {
  const payload = toBase64Url(encoder.encode(JSON.stringify({ ...user, exp: Date.now() + SESSION_TTL_SECONDS * 1000 })));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await sessionKey(), encoder.encode(payload)));
  return `${payload}.${toBase64Url(signature)}`;
}

async function readSession() {
  const token = getCookie(COOKIE_NAME);
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const key = await sessionKey();
  try {
    const valid = await crypto.subtle.verify("HMAC", key, fromBase64Url(signature), encoder.encode(payload));
    if (!valid) return null;
    const user = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (!user.id || !user.exp || user.exp < Date.now()) return null;
    delete user.exp;
    return user;
  } catch {
    return null;
  }
}

export async function currentUser() {
  if (!env.APP_PASSWORD && import.meta.env.DEV) return LOCAL_USER;
  if (!env.APP_PASSWORD) return null;
  return readSession();
}

export async function signIn(password) {
  if (!env.APP_PASSWORD && import.meta.env.DEV) return LOCAL_USER;
  if (!env.APP_PASSWORD) throw new Error("APP_PASSWORD must be configured before production sign-in is enabled.");
  const supplied = encoder.encode(password);
  const expected = encoder.encode(env.APP_PASSWORD);
  let mismatch = supplied.length ^ expected.length;
  for (let i = 0; i < Math.max(supplied.length, expected.length); i++) {
    mismatch |= (supplied[i] || 0) ^ (expected[i] || 0);
  }
  if (mismatch !== 0) {
    setResponseStatus(401);
    throw new Error("Incorrect password.");
  }

  const user = { id: "workspace-owner", email: "owner@trustchain.local", full_name: "Workspace owner" };
  setCookie(COOKIE_NAME, await createSession(user), {
    httpOnly: true,
    secure: !import.meta.env.DEV,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return user;
}

export function signOut() {
  deleteCookie(COOKIE_NAME, { path: "/" });
}

export function setUnauthorizedStatus() {
  setResponseStatus(401);
}
