package matchmaking

import "testing"

func TestComputeCompatibility(t *testing.T) {
	pct, shared := ComputeCompatibility(
		[]string{"Go", "React", "AI"},
		[]string{"Hackathons", "Systems"},
		[]string{"go", "Python"},
		[]string{"ai", "Hackathons"},
	)

	if pct <= 0 || pct > 100 {
		t.Fatalf("unexpected compatibility percentage: %d", pct)
	}
	if len(shared) != 3 {
		t.Fatalf("expected 3 shared tags (ai, go, hackathons), got %v", shared)
	}
}
