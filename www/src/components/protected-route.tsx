import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { isAuthenticated as isAdminAuthenticated } from "../lib/auth";

interface ProtectedRouteProps {
    children: React.ReactNode;
    /** Allow logged-in admins in addition to regular users (e.g. /create-event). */
    allowAdmin?: boolean;
    /** Where to redirect unauthenticated users. Defaults to the user login page. */
    redirectTo?: string;
}

/**
 * ProtectedRoute — guards routes that require authentication.
 * Saves the original location so login can redirect back after success.
 */
export default function ProtectedRoute({
    children,
    allowAdmin = false,
    redirectTo = "/auth/login",
}: ProtectedRouteProps) {
    const { isAuthenticated } = useAuth();
    const location = useLocation();
    const adminAuthed = allowAdmin && isAdminAuthenticated();

    if (!isAuthenticated && !adminAuthed) {
        return (
            <Navigate
                to={allowAdmin ? "/admin" : redirectTo}
                state={{ from: location }}
                replace
            />
        );
    }

    return <>{children}</>;
}
