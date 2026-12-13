import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import QRCode from "react-qr-code";
import { ArrowLeft, Check, Clock } from "lucide-react";
import axios from "axios";
import Layout from "../components/layout";
import { bookingAPI, eventAPI } from "../lib/api";
import { getRegularUser, isUserAuthenticated } from "../lib/auth";

interface SelectedTicketParam {
    ticketTypeId: string;
    quantity: number;
}

interface TicketSelectionParam {
    selectedTickets: SelectedTicketParam[];
    couponCode?: string;
    totalPrice: number;
    finalPrice: number;
}

interface TicketTypeInfo {
    id: string;
    name: string;
    price: number;
    remaining: number;
}

interface GeneratedTicket {
    id: string;
    ticket_number: string;
    qr_code: string;
    price: number;
    status: string;
}

export default function CheckoutPage() {
    const [searchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();

    const eventId = searchParams.get("event") || "";
    const ticketsRaw = searchParams.get("tickets") || "";

    const [selection, setSelection] = useState<TicketSelectionParam | null>(null);
    const [eventTitle, setEventTitle] = useState("");
    const [ticketTypes, setTicketTypes] = useState<TicketTypeInfo[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [paymentMethod, setPaymentMethod] = useState<"instant" | "upi">("instant");
    const [confirmedData, setConfirmedData] = useState<{
        bookingId: string;
        tickets: GeneratedTicket[];
        pendingVenueVerification?: boolean;
    } | null>(null);

    const loggedIn = isUserAuthenticated();
    const user = getRegularUser();

    useEffect(() => {
        try {
            if (ticketsRaw) {
                const parsed = JSON.parse(ticketsRaw);
                setSelection(parsed);
            }
        } catch {
            setError("Invalid ticket selection data.");
        }
    }, [ticketsRaw]);

    useEffect(() => {
        if (!eventId) {
            setLoading(false);
            return;
        }
        eventAPI
            .checkAvailability(eventId)
            .then((res) => {
                const data = res.data?.data;
                if (data) {
                    setEventTitle(data.event_title || "Event");
                    setTicketTypes(data.ticket_types || []);
                }
            })
            .catch(() => {
                setError("Could not load event ticket details.");
            })
            .finally(() => setLoading(false));
    }, [eventId]);

    const handleConfirmOrder = async () => {
        if (!selection || !eventId) return;
        setSubmitting(true);
        setError(null);

        try {
            const createRes = await bookingAPI.createBooking({
                event_id: eventId,
                tickets: selection.selectedTickets.map((t) => ({
                    ticket_type_id: t.ticketTypeId,
                    quantity: t.quantity,
                })),
                coupon_code: selection.couponCode || undefined,
            });

            const bookingId = createRes.data?.data?.booking?.id;
            if (!bookingId) {
                throw new Error("Booking was created without an ID");
            }

            if (paymentMethod === "upi") {
                setConfirmedData({
                    bookingId,
                    tickets: [],
                    pendingVenueVerification: true,
                });
                return;
            }

            const confirmRes = await bookingAPI.confirmBooking(bookingId);
            const tickets: GeneratedTicket[] =
                confirmRes.data?.data?.tickets || [];

            setConfirmedData({
                bookingId,
                tickets,
            });
        } catch (err) {
            let msg = "Failed to complete booking. Please try again.";
            if (axios.isAxiosError(err)) {
                msg = err.response?.data?.message ||
                    err.response?.data?.err || msg;
            } else if (err instanceof Error) {
                msg = err.message;
            }
            setError(msg);
        } finally {
            setSubmitting(false);
        }
    };

    if (!eventId || !ticketsRaw) {
        return (
            <Layout>
                <div className="mx-auto px-4 py-20 max-w-xl text-center">
                    <div className="card p-10">
                        <h1 className="mb-3 font-bold text-stone-900 text-2xl">
                            No Tickets Selected
                        </h1>
                        <p className="mb-6 text-stone-600">
                            Browse our upcoming events and select your tickets
                            to proceed to checkout.
                        </p>
                        <Link to="/events" className="btn-primary">
                            Browse Events
                        </Link>
                    </div>
                </div>
            </Layout>
        );
    }

    if (confirmedData) {
        return (
            <Layout>
                <div className="mx-auto px-4 sm:px-6 lg:px-8 py-12 max-w-4xl">
                    <div className="mb-8 text-center">
                        <div className={`flex justify-center items-center mx-auto mb-4 rounded-full w-16 h-16 text-3xl ${
                            confirmedData.pendingVenueVerification
                                ? "bg-amber-100 text-amber-700"
                                : "bg-emerald-100 text-emerald-600"
                        }`}>
                            {confirmedData.pendingVenueVerification ? <Clock className="w-8 h-8" /> : <Check className="w-8 h-8" />}
                        </div>
                        <h1 className="mb-2 font-bold text-stone-900 text-3xl">
                            {confirmedData.pendingVenueVerification
                                ? "Reservation Pending Verification"
                                : "Booking Confirmed!"}
                        </h1>
                        <p className="text-stone-600">
                            {confirmedData.pendingVenueVerification ? (
                                <>
                                    Your registration for{" "}
                                    <span className="font-semibold text-stone-900">
                                        {eventTitle}
                                    </span>{" "}
                                    is reserved (Ref:{" "}
                                    <span className="font-mono font-semibold text-stone-900">
                                        {confirmedData.bookingId.slice(0, 8)}
                                    </span>
                                    ). Settle payment at the event desk so an organizer can verify and issue your QR pass.
                                </>
                            ) : (
                                <>
                                    Your tickets for{" "}
                                    <span className="font-semibold text-stone-900">
                                        {eventTitle}
                                    </span>{" "}
                                    are ready. Present the QR code at check-in.
                                </>
                            )}
                        </p>
                    </div>

                    <div className="gap-6 grid grid-cols-1 md:grid-cols-2 mb-8">
                        {confirmedData.tickets.map((t, idx) => (
                            <div
                                key={t.id}
                                className="flex flex-col items-center p-6 text-center card"
                            >
                                <span className="bg-emerald-50 mb-3 px-3 py-1 rounded-full font-semibold text-emerald-900 text-xs">
                                    Ticket #{idx + 1}
                                </span>
                                <div className="bg-white p-4 border border-stone-200 rounded-2xl">
                                    <QRCode
                                        value={t.qr_code || t.ticket_number}
                                        size={150}
                                    />
                                </div>
                                <p className="mt-4 font-mono font-bold text-stone-900 text-lg">
                                    {t.ticket_number}
                                </p>
                                <p className="mt-1 text-stone-500 text-sm">
                                    Price: ${Number(t.price).toFixed(2)} • Status:{" "}
                                    <span className="font-medium text-emerald-600">
                                        {t.status}
                                    </span>
                                </p>
                            </div>
                        ))}
                    </div>

                    <div className="flex sm:flex-row flex-col justify-center gap-4">
                        <Link to="/dashboard" className="btn-primary">
                            View in My Tickets
                        </Link>
                        <Link to="/events" className="btn-secondary">
                            Explore More Events
                        </Link>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="mx-auto px-4 sm:px-6 lg:px-8 py-10 max-w-4xl">
                <div className="mb-8">
                    <Link
                        to="/events"
                        className="inline-flex items-center gap-1.5 font-medium text-emerald-800 hover:text-emerald-900 text-sm"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back to Events</span>
                    </Link>
                    <h1 className="mt-2 font-bold text-stone-900 text-3xl">
                        Checkout
                    </h1>
                    <p className="text-stone-500">
                        Complete your registration for{" "}
                        <span className="font-medium text-stone-800">
                            {eventTitle || "this event"}
                        </span>
                    </p>
                </div>

                {!loggedIn
                    ? (
                        <div className="p-8 text-center card">
                            <h2 className="mb-2 font-bold text-stone-900 text-xl">
                                Sign in to complete your booking
                            </h2>
                            <p className="mb-6 text-stone-600 text-sm">
                                Your tickets will be linked to your account so
                                you can access your QR passes anytime.
                            </p>
                            <div className="flex justify-center gap-4">
                                <button
                                    onClick={() =>
                                        navigate(
                                            `/auth/login?redirect=${
                                                encodeURIComponent(
                                                    location.pathname +
                                                        location.search,
                                                )
                                            }`,
                                        )}
                                    className="btn-primary"
                                >
                                    Sign In
                                </button>
                                <Link
                                    to={`/auth/register?redirect=${
                                        encodeURIComponent(
                                            location.pathname +
                                                location.search,
                                        )
                                    }`}
                                    className="btn-secondary"
                                >
                                    Create Account
                                </Link>
                            </div>
                        </div>
                    )
                    : (
                        <div className="gap-8 grid grid-cols-1 lg:grid-cols-3">
                            {/* Left: Attendee & Payment */}
                            <div className="space-y-6 lg:col-span-2">
                                {error && (
                                    <div className="bg-rose-50 px-4 py-3 border border-rose-200 rounded-xl text-rose-700 text-sm">
                                        {error}
                                    </div>
                                )}

                                <div className="card">
                                    <h2 className="mb-4 font-semibold text-stone-900 text-lg">
                                        Attendee Details
                                    </h2>
                                    <div className="gap-4 grid grid-cols-1 sm:grid-cols-2 text-sm">
                                        <div className="bg-stone-50 p-3.5 rounded-xl">
                                            <span className="block text-stone-400 text-xs">
                                                Name
                                            </span>
                                            <span className="font-medium text-stone-900">
                                                {user?.firstName} {user?.lastName}
                                            </span>
                                        </div>
                                        <div className="bg-stone-50 p-3.5 rounded-xl">
                                            <span className="block text-stone-400 text-xs">
                                                Email
                                            </span>
                                            <span className="font-medium text-stone-900">
                                                {user?.email}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="card">
                                    <h2 className="mb-4 font-semibold text-stone-900 text-lg">
                                        Payment Method
                                    </h2>
                                    <div className="space-y-3">
                                        <label
                                            className={`flex items-start space-x-3 p-4 rounded-xl border cursor-pointer transition-all ${
                                                paymentMethod === "instant"
                                                    ? "border-emerald-800 bg-emerald-50/60"
                                                    : "border-stone-200 hover:bg-stone-50"
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="paymentMethod"
                                                checked={paymentMethod === "instant"}
                                                onChange={() =>
                                                    setPaymentMethod("instant")}
                                                className="mt-1"
                                            />
                                            <div>
                                                <div className="font-semibold text-stone-900 text-sm">
                                                    Self-Hosted Instant Checkout
                                                </div>
                                                <div className="text-stone-500 text-xs">
                                                    Confirm booking immediately and
                                                    issue QR tickets.
                                                </div>
                                            </div>
                                        </label>

                                        <label
                                            className={`flex items-start space-x-3 p-4 rounded-xl border cursor-pointer transition-all ${
                                                paymentMethod === "upi"
                                                    ? "border-emerald-800 bg-emerald-50/60"
                                                    : "border-stone-200 hover:bg-stone-50"
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="paymentMethod"
                                                checked={paymentMethod === "upi"}
                                                onChange={() =>
                                                    setPaymentMethod("upi")}
                                                className="mt-1"
                                            />
                                            <div>
                                                <div className="font-semibold text-stone-900 text-sm">
                                                    Pay at Venue / Manual Reference
                                                </div>
                                                <div className="text-stone-500 text-xs">
                                                    Reserve your registration now and settle
                                                    at the event desk.
                                                </div>
                                            </div>
                                        </label>
                                    </div>
                                </div>
                            </div>

                            {/* Right: Order Summary */}
                            <div>
                                <div className="top-24 sticky card">
                                    <h2 className="mb-4 font-semibold text-stone-900 text-lg">
                                        Order Summary
                                    </h2>

                                    {loading
                                        ? (
                                            <div className="space-y-3">
                                                <div className="bg-stone-200 rounded h-5 animate-pulse" />
                                                <div className="bg-stone-200 rounded h-5 animate-pulse" />
                                            </div>
                                        )
                                        : (
                                            <div className="space-y-3 text-sm">
                                                {selection?.selectedTickets.map(
                                                    (item) => {
                                                        const tt = ticketTypes.find(
                                                            (t) =>
                                                                t.id ===
                                                                    item.ticketTypeId,
                                                        );
                                                        const price = tt?.price || 0;
                                                        return (
                                                            <div
                                                                key={item.ticketTypeId}
                                                                className="flex justify-between text-stone-700"
                                                            >
                                                                <span>
                                                                    {tt?.name ||
                                                                        "Ticket"}{" "}
                                                                    ×{" "}
                                                                    {item.quantity}
                                                                </span>
                                                                <span className="font-medium">
                                                                    $
                                                                    {(price *
                                                                        item.quantity)
                                                                        .toFixed(
                                                                            2,
                                                                        )}
                                                                </span>
                                                            </div>
                                                        );
                                                    },
                                                )}

                                                {selection?.couponCode && (
                                                    <div className="flex justify-between text-emerald-600">
                                                        <span>
                                                            Coupon (
                                                            {selection.couponCode})
                                                        </span>
                                                        <span>
                                                            -$
                                                            {(selection.totalPrice -
                                                                selection.finalPrice)
                                                                .toFixed(2)}
                                                        </span>
                                                    </div>
                                                )}

                                                <div className="flex justify-between pt-3 border-stone-200 border-t font-bold text-stone-900 text-base">
                                                    <span>Total</span>
                                                    <span>
                                                        $
                                                        {(selection?.finalPrice ??
                                                            selection?.totalPrice ??
                                                            0).toFixed(2)}
                                                    </span>
                                                </div>

                                                <button
                                                    onClick={handleConfirmOrder}
                                                    disabled={submitting}
                                                    className="mt-4 w-full btn-primary"
                                                >
                                                    {submitting
                                                        ? "Confirming..."
                                                        : "Confirm & Get Tickets"}
                                                </button>
                                            </div>
                                        )}
                                </div>
                            </div>
                        </div>
                    )}
            </div>
        </Layout>
    );
}
