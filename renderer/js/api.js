/**
 * api.js — Centralised fetch wrapper for all API calls.
 *
 * Usage:
 *   import { api } from './api.js';
 *   const data = await api.get('/students/');
 *   const created = await api.post('/students/', { ... });
 */

const BASE_URL = "http://127.0.0.1:5000/api";

/**
 * Core fetch wrapper. Throws a structured error on non-2xx responses.
 *
 * @param {string} endpoint  — relative path, e.g. "/students/"
 * @param {RequestInit} options — fetch options (method, body, etc.)
 * @returns {Promise<any>}   — the `data` field from the response
 */
async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;

  const defaultHeaders = {
    "Content-Type": "application/json",
    "Accept":       "application/json",
  };

  const config = {
    credentials: "include",    // send session cookie (if browser allows)
    ...options,
    headers: {
      ...defaultHeaders,
      ...(options.headers || {}),
    },
  };

  // Auth Header Fallback for Electron (file:// -> 127.0.0.1)
  const userJson = localStorage.getItem("educore-currentUser");
  if (userJson) {
    const user = JSON.parse(userJson);
    if (user && user.id) {
      config.headers["X-educore-User-Id"] = user.id.toString();
    }
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch (networkError) {
    const err = new Error("Network error: cannot reach the educore API server.");
    err.type = "network";
    throw err;
  }

  // For PDF/binary endpoints, return the response object directly
  const contentType = response.headers.get("Content-Type") || "";
  if (contentType.includes("application/pdf") || contentType.includes("application/octet-stream") || contentType.includes("application/x-sqlite3") || contentType.includes("application/vnd.sqlite3")) {
    if (!response.ok) {
      throw new Error(`Server error ${response.status}`);
    }
    return response;   // caller handles blob()
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Server returned non-JSON response (${response.status})`);
  }

  if (!response.ok) {
    const err = new Error(body.error || `Request failed (${response.status})`);
    err.status  = response.status;
    err.type    = "api";
    err.details = body;
    throw err;
  }

  return body.data;
}

// ─── Convenience methods ──────────────────────────────────────────────────────

export const api = {
  /** HTTP GET */
  get(endpoint, queryParams = {}) {
    const params = new URLSearchParams(
      Object.fromEntries(
        Object.entries(queryParams).filter(([, v]) => v !== undefined && v !== null && v !== "")
      )
    ).toString();
    const url = params ? `${endpoint}?${params}` : endpoint;
    return request(url, { method: "GET" });
  },

  /** HTTP POST with JSON body */
  post(endpoint, body = {}) {
    return request(endpoint, {
      method: "POST",
      body:   JSON.stringify(body),
    });
  },

  /** HTTP PUT with JSON body */
  put(endpoint, body = {}) {
    return request(endpoint, {
      method: "PUT",
      body:   JSON.stringify(body),
    });
  },

  /** HTTP DELETE */
  delete(endpoint) {
    return request(endpoint, { method: "DELETE" });
  },

  /**
   * Download a PDF from a GET endpoint.
   * Triggers a browser save-file dialog via a temporary anchor.
   *
   * @param {string} endpoint
   * @param {object} queryParams
   * @param {string} filename
   */
  async downloadPdf(endpoint, queryParams = {}, filename = "report.pdf") {
    const params = new URLSearchParams(
      Object.fromEntries(
        Object.entries(queryParams).filter(([, v]) => v !== undefined && v !== null && v !== "")
      )
    ).toString();
    const url = params ? `${endpoint}?${params}` : endpoint;

    const response = await request(url, { method: "GET" });
    const blob     = await response.blob();
    const anchor   = document.createElement("a");
    anchor.href    = URL.createObjectURL(blob);
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(anchor.href);
  },

  /**
   * Download — returns a Blob so the caller controls file name and trigger.
   * @param {string} endpoint  e.g. '/reports/transcript/42'
   * @returns {Promise<Blob>}
   */
  async download(endpoint) {
    const response = await request(endpoint, { method: "GET" });
    return response.blob();
  },
};


