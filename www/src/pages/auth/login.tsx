import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import axios from "axios";
import Layout from "../../components/layout";
import { useAuth } from "../../hooks/useAuth";

interface LoginFormData {
    email: string;
    password: string;
}

export default function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Redirect to the page the user originally wanted, or /dashboard
    const from = (location.state as { from?: { pathname: string } })?.from
        ?.pathname ?? "/dashboard";

    const [formData, setFormData] = useState<LoginFormData>({
        email: "",
        password: "",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchParams] = useSearchParams();
    const redirectPath = searchParams.get("redirect") || from;

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
        if (error) setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            await login(formData.email, formData.password);
            navigate(redirectPath, { replace: true });
        } catch (err) {
            let errorMessage = "Invalid email or password";
            if (axios.isAxiosError(err)) {
                errorMessage =
                    err.response?.data?.message ??
                    err.response?.data?.error ??
                    err.message;
            } else if (err instanceof Error) {
                errorMessage = err.message;
            }
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout showNavbar={false} showFooter={false}>
            <div className="flex justify-center items-center bg-gradient-to-br from-[#faf8f5] via-[#f3efea] to-[#efeae2] px-4 sm:px-6 lg:px-8 py-12 min-h-screen">
                <div className="w-full max-w-md">
                    <div className="card p-8">
                        {/* Header */}
                        <div className="mb-8 text-center">
                            <Link
                                to="/"
                                className="inline-flex items-center space-x-2"
                            >
                                <div className="flex justify-center items-center bg-gradient-to-br from-emerald-900 to-emerald-700 shadow-sm rounded-xl w-10 h-10 font-bold text-white text-lg">
                                    E
                                </div>
                                <span className="font-bold text-stone-900 text-2xl">
                                    Everato
                                </span>
                            </Link>
                            <h2 className="mt-6 font-bold text-stone-900 text-2xl">
                                Welcome back
                            </h2>
                            <p className="mt-2 text-stone-500 text-sm">
                                Don't have an account?{" "}
                                <Link
                                    to={`/auth/register${
                                        redirectPath !== "/dashboard"
                                            ? `?redirect=${
                                                encodeURIComponent(redirectPath)
                                            }`
                                            : ""
                                    }`}
                                    className="font-semibold text-emerald-800 hover:text-emerald-900"
                                >
                                    Create one
                                </Link>
                            </p>
                        </div>

                        <form className="space-y-5" onSubmit={handleSubmit}>
                            {error && (
                                <div className="bg-rose-50 px-4 py-3 border border-rose-200 rounded-xl text-rose-700 text-sm">
                                    {error}
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="email"
                                    className="block mb-1.5 font-medium text-stone-700 text-sm"
                                >
                                    Email address
                                </label>
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    className="input-field"
                                    placeholder="you@example.com"
                                    value={formData.email}
                                    onChange={handleInputChange}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="password"
                                    className="block mb-1.5 font-medium text-stone-700 text-sm"
                                >
                                    Password
                                </label>
                                <input
                                    id="password"
                                    name="password"
                                    type="password"
                                    autoComplete="current-password"
                                    required
                                    className="input-field"
                                    placeholder="••••••••"
                                    value={formData.password}
                                    onChange={handleInputChange}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full btn-primary"
                            >
                                {loading ? "Signing in..." : "Sign In"}
                            </button>
                        </form>

                        <div className="mt-6 pt-5 border-stone-100 border-t text-center">
                            <Link
                                to="/admin"
                                className="text-stone-500 hover:text-emerald-800 text-xs transition-colors"
                            >
                                <span className="inline-flex items-center gap-1">
                                    <span>Event Organizer? Sign in to Admin Console</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </span>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </Layout>
    );
}
