export interface LoginGuardUser {
    id: string;
    email: string;
    status?: string | null;
    expiresAt?: Date | string | null;
    validUntil?: Date | string | null;
    maxDevices?: number | null;
  }
  
  export interface ActiveSessionDevice {
    sessionId: string;
    deviceId: string;
    lastActiveAt: Date | string;
  }
  
  export interface LoginGuardOptions {
    /** Nếu true: khi vượt maxDevices trên thiết bị mới, trả về danh sách session cũ nhất để thu hồi thay vì chặn */
    evictOldestOnOverflow?: boolean;
    /** Danh sách phiên đang hoạt động (bắt buộc nếu evictOldestOnOverflow = true) */
    activeSessions?: ActiveSessionDevice[];
  }
  
  export interface LoginGuardResult {
    allowed: boolean;
    error?: string;
    /** Danh sách sessionId cũ nhất cần xóa/thu hồi nếu dùng chế độ tự động đẩy thiết bị cũ */
    evictSessionIds?: string[];
  }
  
  export type ActorRole = 'SUPER_ADMIN' | 'ADMIN' | 'ADMIN_L1' | 'USER' | 'USER_L2' | string;
  
  function normalizeRole(role?: string | null): 'SUPER_ADMIN' | 'ADMIN' | 'USER' {
    const upper = String(role || 'USER').toUpperCase();
    if (upper === 'SUPER_ADMIN') return 'SUPER_ADMIN';
    if (upper === 'ADMIN' || upper === 'ADMIN_L1') return 'ADMIN';
    return 'USER';
  }
  
  /**
   * Kiểm tra trạng thái hoạt động, thời gian hiệu lực và số thiết bị tối đa trước khi cấp session.
   */
  export function evaluateLoginAccess(
    user: LoginGuardUser,
    activeDeviceCount = 0,
    currentDeviceId?: string,
    knownDeviceIds: string[] = [],
    options: LoginGuardOptions = {}
  ): LoginGuardResult {
    const normalizedStatus = String(user.status || 'ACTIVE').toUpperCase();
    if (
      normalizedStatus === 'INACTIVE' ||
      normalizedStatus === 'SUSPENDED' ||
      normalizedStatus === 'REJECTED'
    ) {
      return {
        allowed: false,
        error: 'Tài khoản hiện đang ở trạng thái Inactive hoặc chưa được kích hoạt.',
      };
    }
  
    const rawExpiry = user.expiresAt ?? user.validUntil;
    if (rawExpiry) {
      const expiryDate = new Date(rawExpiry);
      if (!Number.isNaN(expiryDate.getTime())) {
        const endOfExpiryDay = new Date(expiryDate);
        endOfExpiryDay.setHours(23, 59, 59, 999);
        if (Date.now() > endOfExpiryDay.getTime()) {
          return {
            allowed: false,
            error: 'Tài khoản đã hết thời gian hiệu lực.',
          };
        }
      }
    }
  
    const maxDevices = Math.max(1, Number(user.maxDevices ?? 1));
    const isExistingDevice =
      Boolean(currentDeviceId) && knownDeviceIds.includes(String(currentDeviceId));
  
    if (!isExistingDevice && activeDeviceCount >= maxDevices) {
      if (options.evictOldestOnOverflow && Array.isArray(options.activeSessions)) {
        const sortedOldestFirst = [...options.activeSessions].sort(
          (a, b) => new Date(a.lastActiveAt).getTime() - new Date(b.lastActiveAt).getTime()
        );
        const slotsToFree = activeDeviceCount - maxDevices + 1;
        const evictSessionIds = sortedOldestFirst
          .slice(0, Math.max(0, slotsToFree))
          .map((s) => s.sessionId);
  
        return {
          allowed: true,
          evictSessionIds,
        };
      }
  
      return {
        allowed: false,
        error: `Tài khoản đã đạt số thiết bị đăng nhập tối đa (${maxDevices} thiết bị).`,
      };
    }
  
    return { allowed: true, evictSessionIds: [] };
  }
  
  /**
   * Kiểm tra actor có quyền tạo/quản lý tài khoản mang targetRole hay không.
   * - SUPER_ADMIN: tạo được ADMIN và USER
   * - ADMIN: chỉ tạo được USER
   */
  export function canManageRole(actorRole?: string | null, targetRole?: string | null): boolean {
    const actor = normalizeRole(actorRole);
    const target = normalizeRole(targetRole);
  
    if (actor === 'SUPER_ADMIN') {
      return target === 'ADMIN' || target === 'USER';
    }
    if (actor === 'ADMIN') {
      return target === 'USER';
    }
    return false;
  }
  
  /**
   * Chuẩn hóa số thiết bị tối đa theo quyền người thao tác.
   * - Chỉ SUPER_ADMIN mới được tùy chỉnh > 1; các cấp khác luôn bị ép về 1.
   */
  export function resolveMaxDevicesByActor(
    actorRole?: string | null,
    requestedMaxDevices?: number | null
  ): number {
    const actor = normalizeRole(actorRole);
    if (actor === 'SUPER_ADMIN') {
      return Math.max(1, Number(requestedMaxDevices ?? 1) || 1);
    }
    return 1;
  }