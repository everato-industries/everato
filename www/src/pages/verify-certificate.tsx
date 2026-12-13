import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import Layout from "../components/layout";
import { certificateAPI } from "../lib/api";

interface CertificateData {
    cert_code: string;
    attendee_name: string;
    event_title: string;
    signature: string;
    issued_at: string;
}

export default function VerifyCertificatePage() {
    const { certCode: paramCode } = useParams<{ certCode: string }>();
    const [code, setCode] = useState(paramCode || "");
    const [valid, setValid] = useState<boolean | null>(null);
    const [cert, setCert] = useState<CertificateData | null>(null);
    const [error, setError] = useState("");

    const verify = async (targetCode: string) => {
        if (!targetCode.trim()) return;
        setError("");
        setValid(null);
        setCert(null);
        try {
            const res = await certificateAPI.verifyCertificate(targetCode.trim());
            setValid(Boolean(res.data?.valid));
            setCert(res.data?.data || null);
        } catch {
            setValid(false);
            setError("Certificate not found or invalid.");
        }
    };

    useEffect(() => {
        if (paramCode) {
            verify(paramCode);
        }
    }, [paramCode]);

    return (
        <Layout>
            <div className="bg-[#faf8f5] min-h-screen py-12">
                <div className="mx-auto max-w-2xl px-4">
                    <div className="card space-y-6">
                        <div>
                            <span className="font-mono text-[10px] uppercase tracking-widest text-[#1b4332] bg-emerald-900/10 px-2.5 py-1 rounded-full font-semibold">
                                HMAC-SHA256 Proof of Attendance
                            </span>
                            <h1 className="mt-3 font-display text-3xl font-bold text-stone-900">
                                Verify Attendance Certificate
                            </h1>
                            <p className="mt-1 text-sm text-stone-600">
                                Certificates are cryptographically signed and auto-issued only when an attendee is verified at the event gate.
                            </p>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                verify(code);
                            }}
                            className="flex flex-col sm:flex-row gap-2"
                        >
                            <input
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="Enter certificate code (e.g. CERT-6F387497)"
                                className="flex-1 rounded-xl border border-[#d6cfc4] bg-[#faf8f5] px-4 py-2.5 font-mono text-sm focus:border-[#1b4332] focus:outline-none"
                            />
                            <button
                                type="submit"
                                className="btn-primary px-6 py-2.5 text-sm"
                            >
                                Verify
                            </button>
                        </form>

                        {error && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                                {error}
                            </div>
                        )}

                        {valid !== null && cert && (
                            <div
                                className={`rounded-2xl border p-6 ${
                                    valid
                                        ? "border-emerald-300 bg-emerald-50"
                                        : "border-rose-300 bg-rose-50"
                                }`}
                            >
                                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1b4332]">
                                    {valid ? (
                                        <>
                                            <ShieldCheck className="w-4 h-4" />
                                            <span>Cryptographically Verified Authentic</span>
                                        </>
                                    ) : (
                                        <>
                                            <ShieldAlert className="w-4 h-4 text-rose-700" />
                                            <span className="text-rose-700">Signature Verification Failed</span>
                                        </>
                                    )}
                                </div>
                                <div className="mt-4 space-y-2 text-sm text-stone-800">
                                    <div>
                                        <span className="text-stone-500">Certificate Code:</span>{" "}
                                        <span className="font-mono font-bold">{cert.cert_code}</span>
                                    </div>
                                    <div>
                                        <span className="text-stone-500">Attendee:</span>{" "}
                                        <span className="font-semibold">{cert.attendee_name}</span>
                                    </div>
                                    <div>
                                        <span className="text-stone-500">Event:</span>{" "}
                                        <span className="font-semibold">{cert.event_title}</span>
                                    </div>
                                    <div>
                                        <span className="text-stone-500">Issued At:</span>{" "}
                                        {new Date(cert.issued_at).toLocaleString()}
                                    </div>
                                    <div className="pt-2 border-t border-emerald-200/70 break-all font-mono text-[11px] text-stone-600">
                                        HMAC-SHA256: {cert.signature}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Layout>
    );
}
