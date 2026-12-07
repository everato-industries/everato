import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import Layout from "../../components/layout";
import { useAuth } from "../../hooks/useAuth";

interface RegisterFormData {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    confirmPassword: string;
}

export default function RegisterPage() {
    const { register } = useAuth();
    const navigate = useNavigate();

    const [formData, setFormData] = useState<RegisterFormData>({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
<<<<<<< HEAD
    const navigate = useNavigate();
||||||| a5b493c
    const navigate = useNavigate();
=======
>>>>>>> f378c14
    const [searchParams] = useSearchParams();
    const redirectPath = searchParams.get("redirect");

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
        if (error) setError(null);
    };

    const validateForm = (): boolean => {
        if (formData.firstName.trim().length < 2) {
            setError("First name must be at least 2 characters");
            return false;
        }
        if (formData.lastName.trim().length < 2) {
            setError("Last name must be at least 2 characters");
            return false;
        }
        if (formData.password !== formData.confirmPassword) {
            setError("Passwords do not match");
            return false;
        }
        if (formData.password.length < 8) {
            setError("Password must be at least 8 characters long");
            return false;
        }
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        if (!validateForm()) {
            setLoading(false);
            return;
        }

        try {
<<<<<<< HEAD
            await api.post("/auth/register", {
                first_name: formData.firstName.trim(),
                last_name: formData.lastName.trim(),
||||||| a5b493c
            await api.post("/auth/register", {
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
=======
            await register({
                firstName: formData.firstName.trim(),
                lastName: formData.lastName.trim(),
>>>>>>> f378c14
                email: formData.email.trim(),
                password: formData.password,
            });

            setSuccess(true);
            setTimeout(() => {
                navigate(
                    redirectPath
                        ? `/auth/login?redirect=${
                            encodeURIComponent(redirectPath)
                        }`
                        : "/auth/login",
                );
            }, 1500);
        } catch (err) {
            let errorMessage = "An error occurred during registration";
            if (axios.isAxiosError(err)) {
<<<<<<< HEAD
                errorMessage = err.response?.data?.message ||
                    err.response?.data?.error || err.message;
||||||| a5b493c
                errorMessage = err.response?.data?.message || err.message;
=======
                errorMessage =
                    err.response?.data?.message ??
                    err.response?.data?.error ??
                    err.message;
>>>>>>> f378c14
            } else if (err instanceof Error) {
                errorMessage = err.message;
            }
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <Layout showNavbar={false} showFooter={false}>
                <div className="flex justify-center items-center bg-gradient-to-br from-[#faf8f5] via-[#f3efea] to-[#efeae2] px-4 min-h-screen">
                    <div className="w-full max-w-md text-center card p-8">
                        <div className="flex justify-center items-center bg-emerald-100 mx-auto mb-4 rounded-full w-14 h-14 text-emerald-600 text-2xl">
                            ✓
                        </div>
                        <h2 className="mb-2 font-bold text-stone-900 text-2xl">
                            Account Created!
                        </h2>
                        <p className="text-stone-600 text-sm">
                            Your account is ready. Redirecting you to sign in...
                        </p>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout showNavbar={false} showFooter={false}>
            <div className="flex justify-center items-center bg-gradient-to-br from-[#faf8f5] via-[#f3efea] to-[#efeae2] px-4 sm:px-6 lg:px-8 py-12 min-h-screen">
                <div className="w-full max-w-md">
                    <div className="card p-8">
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
                                Create your account
                            </h2>
                            <p className="mt-2 text-stone-500 text-sm">
                                Already registered?{" "}
                                <Link
                                    to="/auth/login"
                                    className="font-semibold text-emerald-800 hover:text-emerald-900"
                                >
                                    Sign in
                                </Link>
                            </p>
                        </div>

                        <form className="space-y-4" onSubmit={handleSubmit}>
                            {error && (
                                <div className="bg-rose-50 px-4 py-3 border border-rose-200 rounded-xl text-rose-700 text-sm">
                                    {error}
                                </div>
                            )}

                            <div className="gap-4 grid grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="firstName"
                                        className="block mb-1.5 font-medium text-stone-700 text-sm"
                                    >
                                        First Name
                                    </label>
                                    <input
                                        id="firstName"
                                        name="firstName"
                                        type="text"
                                        required
                                        className="input-field"
                                        placeholder="Jane"
                                        value={formData.firstName}
                                        onChange={handleInputChange}
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="lastName"
                                        className="block mb-1.5 font-medium text-stone-700 text-sm"
                                    >
                                        Last Name
                                    </label>
                                    <input
                                        id="lastName"
                                        name="lastName"
                                        type="text"
                                        required
                                        className="input-field"
                                        placeholder="Doe"
                                        value={formData.lastName}
                                        onChange={handleInputChange}
                                    />
                                </div>
                            </div>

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
                                    placeholder="jane@example.com"
                                    value={formData.email}
                                    onChange={handleInputChange}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="password"
                                    className="block mb-1.5 font-medium text-stone-700 text-sm"
                                >
                                    Password (min. 8 characters)
                                </label>
                                <input
                                    id="password"
                                    name="password"
                                    type="password"
                                    required
                                    className="input-field"
                                    placeholder="••••••••"
                                    value={formData.password}
                                    onChange={handleInputChange}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="confirmPassword"
                                    className="block mb-1.5 font-medium text-stone-700 text-sm"
                                >
                                    Confirm Password
                                </label>
                                <input
                                    id="confirmPassword"
                                    name="confirmPassword"
                                    type="password"
                                    required
                                    className="input-field"
                                    placeholder="••••••••"
                                    value={formData.confirmPassword}
                                    onChange={handleInputChange}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="mt-2 w-full btn-primary"
                            >
                                {loading ? "Creating account..." : "Create Account"}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </Layout>
    );
}
