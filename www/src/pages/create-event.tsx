import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";

import Layout from "../components/layout";
import api from "../lib/api";
import { getAdminUser } from "../lib/auth";
import { getFallbackBannerDataUrl, resolveEventBanner } from "../lib/event-image";

interface TicketType {
    name: string;
    price: number;
    available_tickets: number;
}

interface Coupon {
    code: string;
    discount_percentage: number;
    valid_from: string;
    valid_until: string;
    usage_limit: number;
}

interface EventFormData {
    title: string;
    description: string;
    start_time: string;
    end_time: string;
    location: string;
    admin_id: string;
    banner_url?: string;
    icon_url?: string;
    total_seats: number;
    available_seats: number;
    status?: string;
    ticket_types: TicketType[];
    coupons: Coupon[];
    event_type: string;
    category: string;
    tags: string;
    max_tickets_per_user: number;
    booking_start_time: string;
    booking_end_time: string;
    refund_policy: string;
    terms_and_conditions: string;
    contact_email: string;
    contact_phone: string;
    social_links: {
        website?: string;
        twitter?: string;
        linkedin?: string;
    };
    venue_details: {
        venue_name: string;
        address_line1: string;
        address_line2?: string;
        city: string;
        state: string;
        postal_code: string;
        country: string;
    };
    organizer_info: {
        organizer_name: string;
        organizer_email: string;
        organizer_phone: string;
        organization: string;
    };
}

const STEPS = [
    { id: 1, title: "Event details", subtitle: "Title, schedule, and category" },
    { id: 2, title: "Venue and cover", subtitle: "Location and cover artwork" },
    { id: 3, title: "Tickets and promos", subtitle: "Tiers, pricing, and coupons" },
    { id: 4, title: "Organizer and review", subtitle: "Host details and publish" },
] as const;

export default function CreateEventPage() {
    const navigate = useNavigate();
    const [step, setStep] = useState<number>(1);
    const [authenticated, setAuthenticated] = useState(false);
    const [loading, setLoading] = useState(true);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const defaultStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16);
    const defaultEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 4 * 3600 * 1000)
        .toISOString()
        .slice(0, 16);

    const [formData, setFormData] = useState<EventFormData>({
        title: "",
        description: "",
        start_time: defaultStart,
        end_time: defaultEnd,
        location: "",
        admin_id: "",
        banner_url: "",
        total_seats: 100,
        available_seats: 100,
        status: "CREATED",
        ticket_types: [
            {
                name: "General Admission",
                price: 0,
                available_tickets: 100,
            },
        ],
        coupons: [],
        event_type: "CONFERENCE",
        category: "TECHNOLOGY",
        tags: "",
        max_tickets_per_user: 10,
        booking_start_time: "",
        booking_end_time: "",
        refund_policy: "Full refund available up to 7 days before the event.",
        terms_and_conditions: "",
        contact_email: "",
        contact_phone: "",
        social_links: {},
        venue_details: {
            venue_name: "",
            address_line1: "",
            city: "",
            state: "",
            postal_code: "",
            country: "India",
        },
        organizer_info: {
            organizer_name: "",
            organizer_email: "",
            organizer_phone: "",
            organization: "",
        },
    });

    useEffect(() => {
        const admin = getAdminUser();
        if (!admin) {
            navigate("/admin");
            return;
        }
        setAuthenticated(true);
        setFormData((prev) => ({
            ...prev,
            admin_id: admin.id,
            organizer_info: {
                ...prev.organizer_info,
                organizer_name: prev.organizer_info.organizer_name || admin.name || "",
                organizer_email: prev.organizer_info.organizer_email || admin.email || "",
            },
        }));
        setLoading(false);
    }, [navigate]);

    const updateField = (field: keyof EventFormData, value: unknown) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const updateNestedField = (
        parentField: "social_links" | "venue_details" | "organizer_info",
        childField: string,
        value: string,
    ) => {
        setFormData((prev) => ({
            ...prev,
            [parentField]: {
                ...prev[parentField],
                [childField]: value,
            },
        }));
    };

    const addTicketType = () => {
        setFormData((prev) => ({
            ...prev,
            ticket_types: [
                ...prev.ticket_types,
                { name: "", price: 0, available_tickets: 50 },
            ],
        }));
    };

    const updateTicketType = (
        index: number,
        field: keyof TicketType,
        value: string | number,
    ) => {
        setFormData((prev) => ({
            ...prev,
            ticket_types: prev.ticket_types.map((t, i) =>
                i === index ? { ...t, [field]: value } : t,
            ),
        }));
    };

    const removeTicketType = (index: number) => {
        setFormData((prev) => ({
            ...prev,
            ticket_types: prev.ticket_types.filter((_, i) => i !== index),
        }));
    };

    const addCoupon = () => {
        setFormData((prev) => ({
            ...prev,
            coupons: [
                ...prev.coupons,
                {
                    code: "",
                    discount_percentage: 10,
                    valid_from: new Date().toISOString().slice(0, 16),
                    valid_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                        .toISOString()
                        .slice(0, 16),
                    usage_limit: 100,
                },
            ],
        }));
    };

    const updateCoupon = (
        index: number,
        field: keyof Coupon,
        value: string | number,
    ) => {
        setFormData((prev) => ({
            ...prev,
            coupons: prev.coupons.map((c, i) =>
                i === index ? { ...c, [field]: value } : c,
            ),
        }));
    };

    const removeCoupon = (index: number) => {
        setFormData((prev) => ({
            ...prev,
            coupons: prev.coupons.filter((_, i) => i !== index),
        }));
    };

    const validateStep = (targetStep: number): string | null => {
        if (targetStep === 1) {
            if (formData.title.trim().length < 2) {
                return "Event title must be at least 2 characters.";
            }
            if (formData.description.trim().length < 10) {
                return "Description must be at least 10 characters.";
            }
            if (!formData.start_time || !formData.end_time) {
                return "Start and end times are required.";
            }
            if (new Date(formData.end_time) <= new Date(formData.start_time)) {
                return "End time must be after start time.";
            }
        }
        if (targetStep === 2) {
            if (formData.location.trim().length < 2) {
                return "Location is required (e.g. city, hall, or Online).";
            }
        }
        if (targetStep === 3) {
            if (formData.ticket_types.length === 0) {
                return "Add at least one ticket tier.";
            }
            for (const t of formData.ticket_types) {
                if (!t.name.trim()) {
                    return "Every ticket tier needs a name.";
                }
                if (Number(t.available_tickets) < 1) {
                    return "Every ticket tier must have at least 1 ticket available.";
                }
            }
        }
        return null;
    };

    const handleNext = () => {
        const msg = validateStep(step);
        if (msg) {
            setError(msg);
            return;
        }
        setError("");
        setStep((s) => Math.min(4, s + 1));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        for (const s of [1, 2, 3]) {
            const msg = validateStep(s);
            if (msg) {
                setError(msg);
                setStep(s);
                return;
            }
        }

        setSubmitLoading(true);
        setError("");
        setSuccess("");

        try {
            const totalQty = formData.ticket_types.reduce(
                (sum, t) => sum + Number(t.available_tickets || 0),
                0,
            );
            const capacity = totalQty > 0 ? totalQty : formData.total_seats;

            const { social_links, venue_details, organizer_info, ...baseFormData } =
                formData;

            const submitData = {
                ...baseFormData,
                total_seats: capacity,
                available_seats: capacity,
                start_time: new Date(formData.start_time).toISOString(),
                end_time: new Date(formData.end_time).toISOString(),
                booking_start_time: formData.booking_start_time
                    ? new Date(formData.booking_start_time).toISOString()
                    : new Date().toISOString(),
                booking_end_time: formData.booking_end_time
                    ? new Date(formData.booking_end_time).toISOString()
                    : new Date(formData.start_time).toISOString(),
                tags: formData.tags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                website_url: social_links.website || "",
                twitter_url: social_links.twitter || "",
                linkedin_url: social_links.linkedin || "",
                venue_name: venue_details.venue_name || formData.location,
                address_line1: venue_details.address_line1 || "",
                address_line2: venue_details.address_line2 || "",
                city: venue_details.city || "",
                state: venue_details.state || "",
                postal_code: venue_details.postal_code || "",
                country: venue_details.country || "",
                organizer_name: organizer_info.organizer_name || "",
                organizer_email: organizer_info.organizer_email || "",
                organizer_phone: organizer_info.organizer_phone || "",
                organization: organizer_info.organization || "",
                banner_url: formData.banner_url?.trim() || "",
                coupons: formData.coupons.map((c) => ({
                    ...c,
                    valid_from: new Date(c.valid_from).toISOString(),
                    valid_until: new Date(c.valid_until).toISOString(),
                })),
            };

            const response = await api.post("/events/create", submitData);
            if (response.data) {
                setSuccess("Event created. Redirecting to Admin Console.");
                setTimeout(() => navigate("/admin"), 1200);
            }
        } catch (err: unknown) {
            const axiosError = err as {
                response?: { data?: { message?: string; error?: string; err?: string } };
            };
            const errorMessage =
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.response?.data?.err ||
                "Failed to create event. Check all fields and try again.";
            setError(errorMessage);
        } finally {
            setSubmitLoading(false);
        }
    };

    if (loading || !authenticated) {
        return (
            <Layout>
                <div className="flex justify-center items-center bg-[#faf8f5] min-h-screen">
                    <div className="border-[#1b4332] border-b-2 rounded-full w-8 h-8 animate-spin" />
                </div>
            </Layout>
        );
    }

    const inputClass =
        "w-full rounded-xl border border-[#d6cfc4] bg-white px-4 py-2.5 text-sm text-stone-900 focus:border-[#1b4332] focus:outline-none";
    const labelClass = "block mb-1.5 font-medium text-stone-700 text-xs";

    return (
        <Layout>
            <div className="bg-[#faf8f5] min-h-screen py-10">
                <div className="mx-auto px-4 max-w-4xl">
                    {/* Header */}
                    <div className="flex flex-wrap justify-between items-end gap-4 mb-8">
                        <div>
                            <Link
                                to="/admin"
                                className="inline-block mb-2 font-mono text-[#1b4332] text-xs hover:underline"
                            >
                                Back to Admin Console
                            </Link>
                            <h1 className="font-display font-bold text-stone-900 text-3xl">
                                Create a new event
                            </h1>
                            <p className="mt-1 text-stone-600 text-sm">
                                Complete the four steps below to publish your event and ticket tiers.
                            </p>
                        </div>
                        <span className="bg-[#f3efea] px-3 py-1.5 border border-[#e7e2da] rounded-full font-mono text-stone-700 text-xs">
                            Step {step} of {STEPS.length}
                        </span>
                    </div>

                    {/* Multi-Step Stepper */}
                    <div className="gap-3 grid grid-cols-2 md:grid-cols-4 mb-8">
                        {STEPS.map((s) => {
                            const active = step === s.id;
                            const done = step > s.id;
                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => {
                                        if (s.id < step || !validateStep(step)) {
                                            setError("");
                                            setStep(s.id);
                                        }
                                    }}
                                    className={`text-left p-3.5 rounded-2xl border transition ${
                                        active
                                            ? "bg-[#143326] border-[#143326] text-[#faf8f5] shadow-sm"
                                            : done
                                            ? "bg-emerald-50 border-emerald-200 text-[#1b4332]"
                                            : "bg-white border-[#e7e2da] text-stone-600 hover:border-stone-300"
                                    }`}
                                >
                                    <div className="font-mono text-[10px] uppercase tracking-widest opacity-80">
                                        {done ? `Done 0${s.id}` : `Step 0${s.id}`}
                                    </div>
                                    <div className="mt-1 font-display font-bold text-sm">
                                        {s.title}
                                    </div>
                                    <div className="mt-0.5 text-[11px] opacity-75 truncate">
                                        {s.subtitle}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {error && (
                        <div className="bg-rose-50 mb-6 p-4 border border-rose-200 rounded-xl text-rose-800 text-sm">
                            {error}
                        </div>
                    )}
                    {success && (
                        <div className="bg-emerald-50 mb-6 p-4 border border-emerald-200 rounded-xl text-emerald-900 text-sm">
                            {success}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="card space-y-6">
                        {/* Step 1: Event details */}
                        {step === 1 && (
                            <div className="space-y-5">
                                <div>
                                    <h2 className="font-display font-bold text-stone-900 text-xl">
                                        Event details
                                    </h2>
                                    <p className="text-stone-500 text-xs">
                                        Core information shown on the public event listing.
                                    </p>
                                </div>

                                <div>
                                    <label className={labelClass}>Event title *</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.title}
                                        onChange={(e) => updateField("title", e.target.value)}
                                        placeholder="Annual Design & Engineering Summit"
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>Description *</label>
                                    <textarea
                                        rows={4}
                                        required
                                        value={formData.description}
                                        onChange={(e) => updateField("description", e.target.value)}
                                        placeholder="Describe the agenda, speakers, and who should attend."
                                        className={inputClass}
                                    />
                                </div>

                                <div className="gap-4 grid md:grid-cols-2">
                                    <div>
                                        <label className={labelClass}>Event type</label>
                                        <select
                                            value={formData.event_type}
                                            onChange={(e) => updateField("event_type", e.target.value)}
                                            className={inputClass}
                                        >
                                            <option value="CONFERENCE">Conference</option>
                                            <option value="WORKSHOP">Workshop</option>
                                            <option value="SEMINAR">Seminar</option>
                                            <option value="MEETUP">Meetup</option>
                                            <option value="FESTIVAL">Festival</option>
                                            <option value="CONCERT">Concert</option>
                                            <option value="EXHIBITION">Exhibition</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelClass}>Category</label>
                                        <select
                                            value={formData.category}
                                            onChange={(e) => updateField("category", e.target.value)}
                                            className={inputClass}
                                        >
                                            <option value="TECHNOLOGY">Technology</option>
                                            <option value="BUSINESS">Business</option>
                                            <option value="EDUCATION">Education</option>
                                            <option value="ARTS">Arts</option>
                                            <option value="NETWORKING">Networking</option>
                                            <option value="ENTERTAINMENT">Entertainment</option>
                                            <option value="SPORTS">Sports</option>
                                            <option value="HEALTH">Health</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="gap-4 grid md:grid-cols-2">
                                    <div>
                                        <label className={labelClass}>Start date and time *</label>
                                        <input
                                            type="datetime-local"
                                            required
                                            value={formData.start_time}
                                            onChange={(e) => updateField("start_time", e.target.value)}
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>End date and time *</label>
                                        <input
                                            type="datetime-local"
                                            required
                                            value={formData.end_time}
                                            onChange={(e) => updateField("end_time", e.target.value)}
                                            className={inputClass}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={labelClass}>Tags (comma separated)</label>
                                    <input
                                        type="text"
                                        value={formData.tags}
                                        onChange={(e) => updateField("tags", e.target.value)}
                                        placeholder="ai, design, campus, workshop"
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Step 2: Venue and cover */}
                        {step === 2 && (
                            <div className="space-y-5">
                                <div>
                                    <h2 className="font-display font-bold text-stone-900 text-xl">
                                        Venue and cover artwork
                                    </h2>
                                    <p className="text-stone-500 text-xs">
                                        If you leave the cover URL blank, Everato assigns a clean default cover.
                                    </p>
                                </div>

                                <div className="gap-4 grid md:grid-cols-2">
                                    <div>
                                        <label className={labelClass}>Primary location *</label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.location}
                                            onChange={(e) => updateField("location", e.target.value)}
                                            placeholder="Bengaluru or Online"
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>Venue name</label>
                                        <input
                                            type="text"
                                            value={formData.venue_details.venue_name}
                                            onChange={(e) =>
                                                updateNestedField("venue_details", "venue_name", e.target.value)
                                            }
                                            placeholder="Main Auditorium"
                                            className={inputClass}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={labelClass}>Street address</label>
                                    <input
                                        type="text"
                                        value={formData.venue_details.address_line1}
                                        onChange={(e) =>
                                            updateNestedField("venue_details", "address_line1", e.target.value)
                                        }
                                        placeholder="123 MG Road"
                                        className={inputClass}
                                    />
                                </div>

                                <div className="gap-4 grid md:grid-cols-3">
                                    <div>
                                        <label className={labelClass}>City</label>
                                        <input
                                            type="text"
                                            value={formData.venue_details.city}
                                            onChange={(e) =>
                                                updateNestedField("venue_details", "city", e.target.value)
                                            }
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>State</label>
                                        <input
                                            type="text"
                                            value={formData.venue_details.state}
                                            onChange={(e) =>
                                                updateNestedField("venue_details", "state", e.target.value)
                                            }
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>Country</label>
                                        <input
                                            type="text"
                                            value={formData.venue_details.country}
                                            onChange={(e) =>
                                                updateNestedField("venue_details", "country", e.target.value)
                                            }
                                            className={inputClass}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={labelClass}>Cover image URL (optional)</label>
                                    <input
                                        type="url"
                                        value={formData.banner_url || ""}
                                        onChange={(e) => updateField("banner_url", e.target.value)}
                                        placeholder="https://images.unsplash.com/..."
                                        className={inputClass}
                                    />
                                    <div className="mt-3 border border-[#e7e2da] rounded-xl overflow-hidden max-h-48">
                                        <img
                                            src={resolveEventBanner(formData.banner_url, formData.title)}
                                            onError={(e) => {
                                                e.currentTarget.src = getFallbackBannerDataUrl(formData.title);
                                            }}
                                            alt="Cover preview"
                                            className="w-full h-44 object-cover"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step 3: Tickets and promos */}
                        {step === 3 && (
                            <div className="space-y-6">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h2 className="font-display font-bold text-stone-900 text-xl">
                                            Ticket tiers and promo codes
                                        </h2>
                                        <p className="text-stone-500 text-xs">
                                            Set price to 0 for free registrations.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addTicketType}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-secondary"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add tier</span>
                                    </button>
                                </div>

                                <div className="space-y-3">
                                    {formData.ticket_types.map((ticket, index) => (
                                        <div
                                            key={index}
                                            className="gap-3 grid md:grid-cols-12 items-end bg-[#faf8f5] p-4 border border-[#e7e2da] rounded-xl"
                                        >
                                            <div className="md:col-span-5">
                                                <label className={labelClass}>Tier name *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={ticket.name}
                                                    onChange={(e) =>
                                                        updateTicketType(index, "name", e.target.value)
                                                    }
                                                    placeholder="Student Pass"
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="md:col-span-3">
                                                <label className={labelClass}>Price ($)</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step="0.01"
                                                    value={ticket.price}
                                                    onChange={(e) =>
                                                        updateTicketType(
                                                            index,
                                                            "price",
                                                            parseFloat(e.target.value) || 0,
                                                        )
                                                    }
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="md:col-span-3">
                                                <label className={labelClass}>Quantity</label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={ticket.available_tickets}
                                                    onChange={(e) =>
                                                        updateTicketType(
                                                            index,
                                                            "available_tickets",
                                                            parseInt(e.target.value, 10) || 1,
                                                        )
                                                    }
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="md:col-span-1">
                                                {formData.ticket_types.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => removeTicketType(index)}
                                                        className="hover:bg-rose-50 px-2.5 py-2.5 rounded-lg text-rose-700 text-xs"
                                                    >
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="max-w-xs">
                                    <label className={labelClass}>Max tickets per user</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={formData.max_tickets_per_user}
                                        onChange={(e) =>
                                            updateField(
                                                "max_tickets_per_user",
                                                parseInt(e.target.value, 10) || 1,
                                            )
                                        }
                                        className={inputClass}
                                    />
                                </div>

                                <div className="pt-4 border-[#e7e2da] border-t">
                                    <div className="flex justify-between items-center mb-3">
                                        <h3 className="font-semibold text-stone-800 text-sm">
                                            Promo coupons (optional)
                                        </h3>
                                        <button
                                            type="button"
                                            onClick={addCoupon}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-secondary"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                            <span>Add coupon</span>
                                        </button>
                                    </div>
                                    {formData.coupons.map((coupon, index) => (
                                        <div
                                            key={index}
                                            className="gap-3 grid md:grid-cols-4 items-end bg-[#faf8f5] mb-2 p-3 border border-[#e7e2da] rounded-xl"
                                        >
                                            <div>
                                                <label className={labelClass}>Code</label>
                                                <input
                                                    type="text"
                                                    value={coupon.code}
                                                    onChange={(e) =>
                                                        updateCoupon(index, "code", e.target.value.toUpperCase())
                                                    }
                                                    placeholder="WELCOME20"
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelClass}>Discount %</label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={100}
                                                    value={coupon.discount_percentage}
                                                    onChange={(e) =>
                                                        updateCoupon(
                                                            index,
                                                            "discount_percentage",
                                                            parseInt(e.target.value, 10) || 10,
                                                        )
                                                    }
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelClass}>Usage limit</label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={coupon.usage_limit}
                                                    onChange={(e) =>
                                                        updateCoupon(
                                                            index,
                                                            "usage_limit",
                                                            parseInt(e.target.value, 10) || 1,
                                                        )
                                                    }
                                                    className={inputClass}
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removeCoupon(index)}
                                                className="px-3 py-2.5 text-rose-700 text-xs"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Step 4: Organizer and review */}
                        {step === 4 && (
                            <div className="space-y-6">
                                <div>
                                    <h2 className="font-display font-bold text-stone-900 text-xl">
                                        Organizer details and review
                                    </h2>
                                    <p className="text-stone-500 text-xs">
                                        Confirm contact details and review your event summary before publishing.
                                    </p>
                                </div>

                                <div className="gap-4 grid md:grid-cols-2">
                                    <div>
                                        <label className={labelClass}>Organizer name</label>
                                        <input
                                            type="text"
                                            value={formData.organizer_info.organizer_name}
                                            onChange={(e) =>
                                                updateNestedField("organizer_info", "organizer_name", e.target.value)
                                            }
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>Organizer email</label>
                                        <input
                                            type="email"
                                            value={formData.organizer_info.organizer_email}
                                            onChange={(e) =>
                                                updateNestedField("organizer_info", "organizer_email", e.target.value)
                                            }
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>Organization</label>
                                        <input
                                            type="text"
                                            value={formData.organizer_info.organization}
                                            onChange={(e) =>
                                                updateNestedField("organizer_info", "organization", e.target.value)
                                            }
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>Initial status</label>
                                        <select
                                            value={formData.status}
                                            onChange={(e) => updateField("status", e.target.value)}
                                            className={inputClass}
                                        >
                                            <option value="CREATED">Draft (Created)</option>
                                            <option value="STARTED">Published (Live)</option>
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className={labelClass}>Refund policy</label>
                                    <textarea
                                        rows={2}
                                        value={formData.refund_policy}
                                        onChange={(e) => updateField("refund_policy", e.target.value)}
                                        className={inputClass}
                                    />
                                </div>

                                <div className="bg-[#faf8f5] p-5 border border-[#e7e2da] rounded-2xl text-sm">
                                    <div className="mb-2 font-mono text-[#1b4332] text-xs uppercase tracking-widest">
                                        Summary
                                    </div>
                                    <div className="space-y-1 text-stone-700">
                                        <div>
                                            <strong>Title:</strong> {formData.title}
                                        </div>
                                        <div>
                                            <strong>When:</strong>{" "}
                                            {new Date(formData.start_time).toLocaleString()}
                                        </div>
                                        <div>
                                            <strong>Where:</strong>{" "}
                                            {formData.venue_details.venue_name || formData.location}
                                        </div>
                                        <div>
                                            <strong>Ticket tiers:</strong>{" "}
                                            {formData.ticket_types
                                                .map((t) => `${t.name} ($${t.price})`)
                                                .join(", ")}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step Navigation Footer */}
                        <div className="flex justify-between items-center pt-5 border-[#e7e2da] border-t">
                            <button
                                type="button"
                                disabled={step === 1}
                                onClick={() => {
                                    setError("");
                                    setStep((s) => Math.max(1, s - 1));
                                }}
                                className="px-5 py-2.5 text-sm btn-secondary disabled:opacity-40"
                            >
                                Back
                            </button>

                            {step < 4 ? (
                                <button
                                    type="button"
                                    onClick={handleNext}
                                    className="px-6 py-2.5 text-sm btn-primary"
                                >
                                    Continue
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={submitLoading}
                                    className="px-6 py-2.5 text-sm btn-primary disabled:opacity-50"
                                >
                                    {submitLoading ? "Creating event..." : "Publish event"}
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            </div>
        </Layout>
    );
}
