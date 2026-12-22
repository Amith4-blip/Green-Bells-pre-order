const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/+$/, "");
const TOKEN_KEY = "gb_admin_token";
const USER_KEY = "gb_admin_user";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setSession(token: string, user: unknown): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser<T>(): T | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 401 && path !== "/auth/admin/login") {
    clearSession();
    window.dispatchEvent(new Event("gb:unauthorized"));
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = Array.isArray(body.message)
      ? body.message.join(", ")
      : body.message || body.error || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return (await res.json()) as T;
}

export async function uploadProductPhotoToS3(productId: string, file: File): Promise<void> {
  const presign = await apiFetch<{ s3Key: string; uploadUrl: string; publicUrl: string }>(
    `/admin/products/${productId}/images/presign`,
    {
      method: "POST",
      body: JSON.stringify({ contentType: file.type }),
    },
  );

  const putRes = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error("Failed to upload image to S3");
  }

  await apiFetch(`/admin/products/${productId}/images`, {
    method: "POST",
    body: JSON.stringify({
      s3Key: presign.s3Key,
      url: presign.publicUrl,
      isPrimary: true,
    }),
  });
}
