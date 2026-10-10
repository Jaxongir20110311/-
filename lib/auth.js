// Lokal demo-avtorizatsiya adapteri.
//
// MUHIM: bu haqiqiy xavfsiz avtorizatsiya EMAS. Parollar so'ralmaydi, saqlanmaydi va tekshirilmaydi.
// Profil faqat shu brauzerdagi ma'lumotlarni ajratish uchun kerak.
//
// Haqiqiy backend (Auth.js, Supabase, Clerk va h.k.) ulanganda shu fayldagi funksiyalarni
// API chaqiruvlari bilan almashtirish kifoya — qolgan ilova shu interfeys orqali ishlaydi:
//   listProfiles, findProfileByEmail, createProfile, updateProfile, deleteProfile,
//   getSessionProfileId, startSession, endSession, loadProfileData, saveProfileData
import { readJSON, readJSONDetailed, writeJSON, removeKey, uid } from './storage';

export const DEMO_PROFILE_ID = 'demo';
const PROFILES_KEY = 'profiles';
const SESSION_KEY = 'session';
const dataKey = (profileId) => `data:${profileId}`;

function isProfile(p) {
  return p && typeof p.id === 'string' && typeof p.name === 'string';
}

export function listProfiles() {
  const list = readJSON(PROFILES_KEY, []);
  return Array.isArray(list) ? list.filter(isProfile) : [];
}

export function getProfile(id) {
  return listProfiles().find((p) => p.id === id) || null;
}

export function findProfileByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  return listProfiles().find((p) => (p.email || '').toLowerCase() === normalized) || null;
}

export function createProfile({ id, name, email = '', isDemo = false }) {
  const profiles = listProfiles();
  const profile = {
    id: id || uid('p_'),
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    isDemo,
    createdAt: Date.now(),
  };
  const next = [...profiles.filter((p) => p.id !== profile.id), profile];
  const res = writeJSON(PROFILES_KEY, next);
  return res.ok ? { ok: true, profile } : { ok: false, error: res.error };
}

export function updateProfile(id, patch) {
  const profiles = listProfiles();
  const next = profiles.map((p) => (p.id === id ? { ...p, ...patch, id: p.id } : p));
  const res = writeJSON(PROFILES_KEY, next);
  return res.ok ? { ok: true, profile: next.find((p) => p.id === id) } : { ok: false, error: res.error };
}

export function deleteProfile(id) {
  writeJSON(
    PROFILES_KEY,
    listProfiles().filter((p) => p.id !== id),
  );
  removeKey(dataKey(id));
  if (getSessionProfileId() === id) endSession();
}

export function getSessionProfileId() {
  const s = readJSON(SESSION_KEY, null);
  return s && typeof s.profileId === 'string' ? s.profileId : null;
}

export function startSession(profileId) {
  return writeJSON(SESSION_KEY, { profileId, startedAt: Date.now() });
}

export function endSession() {
  removeKey(SESSION_KEY);
}

export function loadProfileData(profileId) {
  return readJSONDetailed(dataKey(profileId), null);
}

export function saveProfileData(profileId, data) {
  return writeJSON(dataKey(profileId), data);
}
