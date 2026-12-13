// Authentication utility functions for admin panel & regular users

export interface AdminUser {
    id: string;
    name: string;
    email: string;
    username: string;
    role: string;
    permissions: string[];
}

export interface RegularUser {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    verified?: boolean;
}

export interface AuthTokens {
    token: string;
    expiresAt?: string;
}

export interface AuthResponse {
    token: string;
    user: AdminUser;
    message: string;
}

// Storage keys
const STORAGE_KEYS = {
    TOKEN: "everato_admin_token",
    USER: "everato_admin_user",
    SESSION: "everato_admin_session",
    USER_TOKEN: "everato_user_token",
    USER_INFO: "everato_user_info",
} as const;

// Cookie settings
const COOKIE_OPTIONS = {
    secure: import.meta.env.PROD,
    sameSite: "strict" as const,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
} as const;

export function setCookie(
    name: string,
    value: string,
    options: Record<string, unknown> = {},
): void {
    const opts = { ...COOKIE_OPTIONS, ...options };
    let cookieString = `${name}=${encodeURIComponent(value)}`;

    if (opts.maxAge) {
        const expires = new Date(Date.now() + Number(opts.maxAge));
        cookieString += `; expires=${expires.toUTCString()}`;
    }

    cookieString += `; path=/`;

    if (opts.secure) {
        cookieString += `; secure`;
    }

    if (opts.sameSite) {
        cookieString += `; samesite=${opts.sameSite}`;
    }

    document.cookie = cookieString;
}

export function getCookie(name: string): string | null {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) {
        const cookieValue = parts.pop()?.split(";").shift();
        return cookieValue ? decodeURIComponent(cookieValue) : null;
    }
    return null;
}

export function removeCookie(name: string): void {
    document.cookie =
        `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}

// ========================
// Regular User Auth
// ========================

export function saveUserAuth(token: string, user: RegularUser): void {
    localStorage.setItem(STORAGE_KEYS.USER_TOKEN, token);
    localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(user));
    setCookie(STORAGE_KEYS.USER_TOKEN, token);
}

export function getUserToken(): string | null {
    return (
        localStorage.getItem(STORAGE_KEYS.USER_TOKEN) ||
        getCookie(STORAGE_KEYS.USER_TOKEN) ||
        localStorage.getItem("token")
    );
}

export function getRegularUser(): RegularUser | null {
    try {
        const str = localStorage.getItem(STORAGE_KEYS.USER_INFO);
        return str ? JSON.parse(str) : null;
    } catch {
        return null;
    }
}

export function isUserAuthenticated(): boolean {
    return !!(getUserToken() && getRegularUser());
}

export function clearUserAuth(): void {
    localStorage.removeItem(STORAGE_KEYS.USER_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_INFO);
    localStorage.removeItem("token");
    removeCookie(STORAGE_KEYS.USER_TOKEN);
}

// ========================
// Admin Auth
// ========================

export function saveAuthData(authResponse: AuthResponse): void {
    try {
        localStorage.setItem(STORAGE_KEYS.TOKEN, authResponse.token);
        localStorage.setItem(
            STORAGE_KEYS.USER,
            JSON.stringify(authResponse.user),
        );

        setCookie(STORAGE_KEYS.TOKEN, authResponse.token);
        setCookie(STORAGE_KEYS.USER, JSON.stringify(authResponse.user));

        const sessionData = {
            loginTime: new Date().toISOString(),
            lastActivity: new Date().toISOString(),
        };
        localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(sessionData));
        setCookie(STORAGE_KEYS.SESSION, JSON.stringify(sessionData));
    } catch (error) {
        console.error("Error saving auth data:", error);
        throw new Error("Failed to save authentication data");
    }
}

export function getAuthToken(): string | null {
    return (
        localStorage.getItem(STORAGE_KEYS.TOKEN) ||
        getCookie(STORAGE_KEYS.TOKEN)
    );
}

export function getAdminUser(): AdminUser | null {
    try {
        const userStr =
            localStorage.getItem(STORAGE_KEYS.USER) ||
            getCookie(STORAGE_KEYS.USER);
        return userStr ? JSON.parse(userStr) : null;
    } catch {
        return null;
    }
}

export function isAuthenticated(): boolean {
    const token = getAuthToken();
    const user = getAdminUser();
    return !!(token && user);
}

export function clearAuthData(): void {
    try {
        localStorage.removeItem(STORAGE_KEYS.TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER);
        localStorage.removeItem(STORAGE_KEYS.SESSION);

        removeCookie(STORAGE_KEYS.TOKEN);
        removeCookie(STORAGE_KEYS.USER);
        removeCookie(STORAGE_KEYS.SESSION);
    } catch (error) {
        console.error("Error clearing auth data:", error);
    }
}

export function updateLastActivity(): void {
    try {
        const existingSession = localStorage.getItem(STORAGE_KEYS.SESSION);
        if (existingSession) {
            const sessionData = JSON.parse(existingSession);
            sessionData.lastActivity = new Date().toISOString();

            localStorage.setItem(
                STORAGE_KEYS.SESSION,
                JSON.stringify(sessionData),
            );
            setCookie(STORAGE_KEYS.SESSION, JSON.stringify(sessionData));
        }
    } catch {
        // ignore
    }
}

export function hasPermission(permission: string): boolean {
    const user = getAdminUser();
    if (!user) return false;
    if (user.role === "SUPER_ADMIN") return true;
    return user.permissions?.includes(permission) || false;
}

export function getPermissions(): string[] {
    const user = getAdminUser();
    return user?.permissions || [];
}

export function getDisplayName(): string {
    const user = getAdminUser();
    if (!user) return "Unknown Admin";
    return user.name || user.username || user.email || "Admin User";
}
