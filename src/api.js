const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const SESSION_KEY = "chirpy-session";

export function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function saveSession(session) {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

function endpoint(path) {
  return `${API_BASE_URL}${path}`;
}

async function decodeResponse(response) {
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data;
}

async function refreshAccessToken() {
  const session = readSession();
  if (!session?.refreshToken) return null;

  const response = await fetch(endpoint("/api/refresh"), {
    method: "POST",
    headers: { Authorization: `Bearer ${session.refreshToken}` },
  });
  if (!response.ok) {
    saveSession(null);
    window.dispatchEvent(new CustomEvent("chirpy:session-expired"));
    return null;
  }
  const data = await decodeResponse(response);
  const updated = { ...session, token: data.token };
  saveSession(updated);
  return updated.token;
}

export async function request(
  path,
  { method = "GET", body, auth = true, retry = true, bearerToken } = {},
) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const session = readSession();
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  } else if (auth && session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const options = { method, headers };
  if (body !== undefined) options.body = JSON.stringify(body);

  let response = await fetch(endpoint(path), options);
  if (
    response.status === 401 &&
    auth &&
    retry &&
    path !== "/api/refresh" &&
    session?.refreshToken
  ) {
    const token = await refreshAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
      response = await fetch(endpoint(path), options);
    }
  }
  return decodeResponse(response);
}
