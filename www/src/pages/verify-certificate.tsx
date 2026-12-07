import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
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
            <div className="mx-auto max-w-2xl px-4 py-12">
                <h1 className="text-3xl font-bold text-gray-900">
                    Verify Proof-of-Attendance Certificate
                </h1>
                <p className="mt-2 text-sm text-gray-600">
                    Cryptographically signed with HMAC-SHA256 upon verified
                    venue check-in.
                </p>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        verify(code);
                    }}
                    className="mt-6 flex gap-2"
                >
                    <input
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Enter certificate code (e.g. CERT-A1B2C3D4)"
                        className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm"
                    />
                    <button
                        type="submit"
                        className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
                    >
                        Verify
                    </button>
                </form>

                {error && (
                    <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {valid !== null && cert && (
                    <div
                        className={`mt-6 rounded-xl border p-6 ${
                            valid
                                ? "border-emerald-300 bg-emerald-50"
                                : "border-red-300 bg-red-50"
                        }`}
                    >
                        <div className="text-sm font-bold uppercase tracking-wide text-emerald-800">
                            {valid
                                ? "✓ Cryptographically Verified Authentic"
                                : "✗ Signature Verification Failed"}
                        </div>
                        <div className="mt-4 space-y-2 text-sm text-gray-800">
                            <div>
                                <strong>Certificate Code:</strong> {cert.cert_code}
                            </div>
                            <div>
                                <strong>Attendee:</strong> {cert.attendee_name}
                            </div>
                            <div>
                                <strong>Event:</strong> {cert.event_title}
                            </div>
                            <div>
                                <strong>Issued At:</strong>{" "}
                                {new Date(cert.issued_at).toLocaleString()}
                            </div>
                            <div className="break-all font-mono text-xs text-gray-600">
                                <strong>HMAC-SHA256:</strong> {cert.signature}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </Layout>
    );
}
