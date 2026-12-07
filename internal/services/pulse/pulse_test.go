package pulse

import "testing"

func TestCalculateSurgeMultiplier(t *testing.T) {
	tests := []struct {
		name           string
		total          int32
		available      int32
		recentBookings int64
		wantTier       string
		minMult        float64
	}{
		{"normal demand", 100, 90, 1, "NORMAL", 1.0},
		{"warming up", 100, 45, 2, "WARMING_UP", 1.15},
		{"high demand", 100, 20, 10, "PEAK_SURGE", 1.5},
		{"capped at 2.0", 100, 5, 30, "PEAK_SURGE", 1.85},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			mult, tier := CalculateSurgeMultiplier(tc.total, tc.available, tc.recentBookings)
			if tier != tc.wantTier {
				t.Fatalf("got tier %s, want %s (mult=%.2f)", tier, tc.wantTier, mult)
			}
			if mult < tc.minMult || mult > 2.0 {
				t.Fatalf("unexpected multiplier %.2f", mult)
			}
		})
	}
}

func TestHubBroadcast(t *testing.T) {
	hub := NewHub()
	ch := hub.Subscribe("evt-1")
	defer hub.Unsubscribe("evt-1", ch)

	hub.Broadcast("evt-1", "seat_locked", map[string]string{"seat": "A-1"})

	select {
	case msg := <-ch:
		if msg.Type != "seat_locked" || msg.EventID != "evt-1" {
			t.Fatalf("unexpected pulse event: %+v", msg)
		}
	default:
		t.Fatalf("expected message on subscribed channel")
	}
}
