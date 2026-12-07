package ticket

import (
	"testing"
	"time"
)

func TestRotatingQRTokenValidAndAntiScreenshotExpiry(t *testing.T) {
	secret := "test-hmac-secret"
	now := time.Unix(1700000010, 0)

	token, expiresIn := GenerateRotatingQRToken("ticket-123", "event-456", secret, now)
	if expiresIn <= 0 || expiresIn > RotatingQRWindowSeconds {
		t.Fatalf("unexpected expiresIn: %d", expiresIn)
	}

	// Valid at current time
	tid, eid, err := VerifyRotatingQRToken(token, secret, now)
	if err != nil {
		t.Fatalf("expected valid token, got error: %v", err)
	}
	if tid != "ticket-123" || eid != "event-456" {
		t.Fatalf("unexpected ids: %s, %s", tid, eid)
	}

	// Valid 1 window later (grace period)
	if _, _, err := VerifyRotatingQRToken(token, secret, now.Add(30*time.Second)); err != nil {
		t.Fatalf("expected grace window to succeed, got: %v", err)
	}

	// Rejected 90 seconds later (screenshot expired!)
	if _, _, err := VerifyRotatingQRToken(token, secret, now.Add(90*time.Second)); err == nil {
		t.Fatalf("expected expired screenshot token to be rejected")
	}

	// Rejected with wrong secret
	if _, _, err := VerifyRotatingQRToken(token, "wrong-secret", now); err == nil {
		t.Fatalf("expected tampered/wrong secret token to be rejected")
	}
}
