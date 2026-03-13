import crypto from 'crypto';
import { cookies } from 'next/headers';

const SESSION_COOKIE = 'participant_session';
const ADMIN_COOKIE = 'admin_session';
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-session-secret';

export type ParticipantSession = {
  participantId: string;
  sessionId: string;
  nickname: string;
};

function base64UrlEncode(input: string) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=+$/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string) {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '==='.slice((normalized.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signValue(value: string) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(value).digest('hex');
}

function encodeSession(payload: ParticipantSession) {
  const json = JSON.stringify(payload);
  const encoded = base64UrlEncode(json);
  const signature = signValue(encoded);
  return `${encoded}.${signature}`;
}

function decodeSession(value: string): ParticipantSession | null {
  const [encoded, signature] = value.split('.');
  if (!encoded || !signature) return null;
  if (signValue(encoded) !== signature) return null;
  try {
    return JSON.parse(base64UrlDecode(encoded)) as ParticipantSession;
  } catch {
    return null;
  }
}

export async function setParticipantSession(payload: ParticipantSession) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, encodeSession(payload), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

export async function clearParticipantSession() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getParticipantSession(): Promise<ParticipantSession | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(SESSION_COOKIE)?.value;
  if (!value) return null;
  return decodeSession(value);
}

export async function verifyAdminPasscode(passcode: string) {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected) return false;
  if (passcode.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(passcode), Buffer.from(expected));
}

export async function setAdminSession() {
  const cookieStore = await cookies();
  const token = base64UrlEncode(crypto.randomUUID());
  const signature = signValue(token);
  cookieStore.set(ADMIN_COOKIE, `${token}.${signature}`, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function isAdminAuthed() {
  const cookieStore = await cookies();
  const value = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!value) return false;
  const [token, signature] = value.split('.');
  if (!token || !signature) return false;
  return signValue(token) === signature;
}
