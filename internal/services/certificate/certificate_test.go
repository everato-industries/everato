package certificate

import "testing"

func TestCertificateSignatureVerification(t *testing.T) {
	secret := "cert-secret"
	sig := SignCertificate("CERT-1234", "t-1", "e-1", "u-1", secret)

	if !VerifyCertificateSignature("CERT-1234", "t-1", "e-1", "u-1", sig, secret) {
		t.Fatalf("expected valid certificate signature")
	}
	if VerifyCertificateSignature("CERT-1234", "t-1", "e-1", "u-2", sig, secret) {
		t.Fatalf("expected tampered user ID to fail verification")
	}
}
