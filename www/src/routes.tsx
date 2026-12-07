import { Route, Routes } from "react-router-dom";
import HomePage from "./pages/home";
import LoginPage from "./pages/auth/login";
import RegisterPage from "./pages/auth/register";
import EventsPage from "./pages/events";
import EventDetailPage from "./pages/event-detail";
import DashboardPage from "./pages/dashboard";
import AdminPage from "./pages/admin";
import CheckoutPage from "./pages/checkout";
import CreateEventPage from "./pages/create-event";
import EditEventPage from "./pages/edit-event";
import BookingPage from "./pages/booking";
import MyTicketsPage from "./pages/my-tickets";
import AICopilotPage from "./pages/ai-copilot";
import LivePulsePage from "./pages/live-pulse";
import VerifyCertificatePage from "./pages/verify-certificate";
import ProtectedRoute from "./components/protected-route";

export default function AppRoutes() {
    return (
        <Routes>
            {/* Public routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:slug" element={<EventDetailPage />} />
            <Route path="/events/:slug/live" element={<LivePulsePage />} />
            <Route path="/ai-copilot" element={<AICopilotPage />} />
            <Route path="/verify" element={<VerifyCertificatePage />} />
            <Route path="/verify/:certCode" element={<VerifyCertificatePage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/auth/login" element={<LoginPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />

            {/* Protected user routes */}
            <Route
                path="/events/:slug/book"
                element={
                    <ProtectedRoute>
                        <BookingPage />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/my-tickets"
                element={
                    <ProtectedRoute>
                        <MyTicketsPage />
                    </ProtectedRoute>
                }
            />

            {/* Admin routes - protected */}
            <Route path="/admin" element={<AdminPage />} />
            <Route
                path="/create-event"
                element={
                    <ProtectedRoute allowAdmin>
                        <CreateEventPage />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/edit-event/:slug"
                element={
                    <ProtectedRoute allowAdmin>
                        <EditEventPage />
                    </ProtectedRoute>
                }
            />

            {/* Placeholder routes for other pages mentioned in navigation */}
            <Route
                path="/about"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            About Page - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/contact"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            Contact Page - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/careers"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            Careers Page - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/press"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            Press Page - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/help"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            Help Center - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/privacy"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            Privacy Policy - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/terms"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            Terms of Service - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/faq"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            FAQ - Coming Soon
                        </h1>
                    </div>
                }
            />

            <Route
                path="/organizer"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            For Organizers - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/pricing"
                element={
                    <div className="p-8 text-center">
                        <h1 className="font-bold text-2xl">
                            Pricing - Coming Soon
                        </h1>
                    </div>
                }
            />
            <Route
                path="/checkout"
                element={<CheckoutPage />}
            />

            <Route
                path="*"
                element={
                    <div className="flex justify-center items-center min-h-screen">
                        <div className="text-center">
                            <h1 className="mb-4 font-bold text-black text-6xl">
                                404
                            </h1>
                            <p className="mb-6 text-gray-600 text-xl">
                                Page not found
                            </p>
                            <a href="/" className="btn-primary">
                                Go Home
                            </a>
                        </div>
                    </div>
                }
            />
        </Routes>
    );
}
