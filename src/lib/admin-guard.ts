export interface AdminSessionUser {
    id: string;
    email: string;
    fullName?: string | null;
    role: string;
    status: string;
  }
  
  export function hasAdminAccess(role?: string | null): boolean {
    return role === 'SUPER_ADMIN' || role === 'ADMIN_L1';
  }
  
  export async function requestAdminApi<T>(
    url: string,
    init?: RequestInit
  ): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        credentials: 'same-origin',
        ...init,
        headers: {
          ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
          ...(init?.headers || {}),
        },
      });
  
      const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data,
          error: data?.error || `Yêu cầu thất bại (${res.status})`,
        };
      }
  
      return { ok: true, status: res.status, data };
    } catch {
      return {
        ok: false,
        status: 0,
        data: null,
        error: 'Không thể kết nối tới máy chủ.',
      };
    }
  }
  
  export function clearAdminCookies(): void {
    document.cookie = 'tax_portal_session=; Max-Age=0; path=/';
    document.cookie = 'vn_cn_tax_session=; Max-Age=0; path=/';
  }
  
  export function buildSafeMemberPayload(params: {
    email: string;
    fullName: string;
    password: string;
    role: string;
    status: string;
    validUntil: string;
    maxDevices: number;
    isSuperAdmin: boolean;
  }) {
    const safeMaxDevices = params.isSuperAdmin
      ? Math.min(20, Math.max(1, Number(params.maxDevices) || 1))
      : 1;
  
    return {
      email: params.email.trim(),
      fullName: params.fullName.trim() || undefined,
      password: params.password || undefined,
      role: params.role,
      status: params.status,
      validUntil: params.validUntil || null,
      maxDevices: safeMaxDevices,
    };
  }