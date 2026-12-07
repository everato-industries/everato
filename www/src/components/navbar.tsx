import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../lib/api";
import {
    clearUserAuth,
    getRegularUser,
    isAuthenticated as isAdminAuthenticated,
    isUserAuthenticated,
} from "../lib/auth";

export default function Navbar() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [serverInfo, setServerInfo] = useState<Record<string, string> | null>(
        null,
    );
    const location = useLocation();
    const navigate = useNavigate();

    const userLoggedIn = isUserAuthenticated();
    const adminLoggedIn = isAdminAuthenticated();
    const currentUser = getRegularUser();

    const navLinks = [
        { href: "/", label: "Discover" },
        { href: "/events", label: "All Events" },
        { href: "/verify", label: "Verify Cert" },
        ...(userLoggedIn
            ? [
                  { href: "/dashboard", label: "My Passes" },
                  { href: "/my-tickets", label: "My Tickets" },
              ]
            : []),
    ];

    useEffect(() => {
        api.get("/dashboard/info")
            .then((response) => {
                setServerInfo(response.data);
            })
            .catch(() => {});
    }, []);

    const handleUserLogout = () => {
        clearUserAuth();
        setIsMenuOpen(false);
        navigate("/");
    };

    return (
        <nav className="top-0 z-40 sticky bg-[#faf8f5]/90 backdrop-blur-md border-[#e7e2da] border-b">
            <div className="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
                <div className="flex justify-between items-center h-18 py-3">
                    {/* Brand Masthead */}
                    <Link
                        to="/"
                        className="flex items-center space-x-3 group"
                    >
                        <div className="flex justify-center items-center bg-[#1b4332] group-hover:bg-[#143326] shadow-sm rounded-xl w-10 h-10 font-display font-bold text-[#faf8f5] text-xl transition-colors">
                            E
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-display font-bold text-stone-900 text-xl tracking-tight">
                                    {serverInfo?.org_name || "Everato"}
                                </span>
                                <span className="hidden sm:inline-flex items-center gap-1 bg-emerald-900/10 px-2 py-0.5 rounded-full font-mono font-medium text-[10px] text-emerald-900 uppercase tracking-wider">
                                    <span className="bg-emerald-700 rounded-full w-1.5 h-1.5 animate-pulse" />
                                    Self-Hosted
                                </span>
                            </div>
                        </div>
                    </Link>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center bg-[#f3efea] p-1 border border-[#e7e2da] rounded-full">
                        {navLinks.map((link) => {
                            const active = location.pathname === link.href;
                            return (
                                <Link
                                    key={link.href}
                                    to={link.href}
                                    className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-150 ${
                                        active
                                            ? "bg-white text-stone-900 shadow-sm"
                                            : "text-stone-600 hover:text-stone-900"
                                    }`}
                                >
                                    {link.label}
                                </Link>
                            );
                        })}
                        <Link
                            to="/admin"
                            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-150 ${
                                location.pathname === "/admin"
                                    ? "bg-[#1b4332] text-[#faf8f5] shadow-sm"
                                    : "text-stone-600 hover:text-emerald-900"
                            }`}
                        >
                            {adminLoggedIn ? "Console" : "Host Admin"}
                        </Link>
                    </div>

                    {/* Desktop Auth Actions */}
                    <div className="hidden md:flex items-center space-x-3">
                        {userLoggedIn && currentUser
                            ? (
                                <div className="flex items-center space-x-3">
                                    <Link
                                        to="/dashboard"
                                        className="flex items-center space-x-2 bg-white hover:bg-[#f3efea] px-3 py-1.5 border border-[#e7e2da] rounded-full text-stone-800 text-sm transition-colors"
                                    >
                                        <span className="flex justify-center items-center bg-[#1b4332] rounded-full w-6 h-6 font-semibold text-[#faf8f5] text-xs">
                                            {currentUser.firstName?.[0] || "U"}
                                        </span>
                                        <span className="font-medium">
                                            {currentUser.firstName}
                                        </span>
                                    </Link>
                                    <button
                                        onClick={handleUserLogout}
                                        className="font-medium text-stone-500 hover:text-rose-700 text-sm transition-colors cursor-pointer"
                                    >
                                        Sign out
                                    </button>
                                </div>
                            )
                            : (
                                <>
                                    <Link
                                        to="/auth/login"
                                        className="px-3.5 py-2 rounded-xl font-medium text-stone-700 hover:text-stone-900 text-sm transition-colors"
                                    >
                                        Sign In
                                    </Link>
                                    <Link
                                        to="/auth/register"
                                        className="px-4 py-2 text-sm btn-primary"
                                    >
                                        Create Account
                                    </Link>
                                </>
                            )}
                    </div>

                    {/* Mobile menu button */}
                    <div className="md:hidden">
                        <button
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className="p-2 rounded-xl text-stone-700 hover:bg-[#f3efea] transition-colors"
                            aria-label="Toggle Menu"
                        >
                            <svg
                                className="w-6 h-6"
                                fill="none"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                {isMenuOpen
                                    ? <path d="M6 18L18 6M6 6l12 12" />
                                    : <path d="M4 6h16M4 12h16M4 18h16" />}
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Mobile Navigation */}
                {isMenuOpen && (
                    <div className="md:hidden py-4 border-[#e7e2da] border-t">
                        <div className="flex flex-col space-y-2">
                            {navLinks.map((link) => (
                                <Link
                                    key={link.href}
                                    to={link.href}
                                    className={`px-3 py-2 rounded-xl font-medium text-sm ${
                                        location.pathname === link.href
                                            ? "bg-emerald-900/10 text-emerald-900"
                                            : "text-stone-700 hover:bg-[#f3efea]"
                                    }`}
                                    onClick={() => setIsMenuOpen(false)}
                                >
                                    {link.label}
                                </Link>
                            ))}
                            <Link
                                to="/admin"
                                onClick={() => setIsMenuOpen(false)}
                                className="px-3 py-2 rounded-xl font-medium text-stone-700 hover:bg-[#f3efea] text-sm"
                            >
                                Host Console
                            </Link>
                            <div className="flex flex-col space-y-2 pt-3 border-[#e7e2da] border-t">
                                {userLoggedIn
                                    ? (
                                        <button
                                            onClick={handleUserLogout}
                                            className="px-3 py-2 rounded-xl font-medium text-rose-700 hover:bg-rose-50 text-sm text-left"
                                        >
                                            Sign Out
                                        </button>
                                    )
                                    : (
                                        <>
                                            <Link
                                                to="/auth/login"
                                                onClick={() =>
                                                    setIsMenuOpen(false)}
                                                className="px-3 py-2 rounded-xl font-medium text-stone-700 hover:bg-[#f3efea] text-sm"
                                            >
                                                Sign In
                                            </Link>
                                            <Link
                                                to="/auth/register"
                                                onClick={() =>
                                                    setIsMenuOpen(false)}
                                                className="text-sm text-center btn-primary"
                                            >
                                                Create Account
                                            </Link>
                                        </>
                                    )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </nav>
    );
}
