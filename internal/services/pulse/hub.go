// Package pulse provides real-time event streaming (SSE), seat locking,
// dynamic surge pricing, live session Q&A, and gamified booth passport services.
package pulse

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"
)

// PulseEvent represents a real-time event pushed over SSE to connected clients.
type PulseEvent struct {
	Type      string `json:"type"`
	EventID   string `json:"event_id"`
	Payload   any    `json:"payload"`
	Timestamp string `json:"timestamp"`
}

// Hub manages SSE client subscriptions grouped by eventID.
type Hub struct {
	mu      sync.RWMutex
	clients map[string]map[chan PulseEvent]struct{}
}

// GlobalHub is the shared singleton SSE hub across the server.
var GlobalHub = NewHub()

// NewHub creates an initialized Hub.
func NewHub() *Hub {
	return &Hub{
		clients: make(map[string]map[chan PulseEvent]struct{}),
	}
}

// Subscribe registers a listener channel for an eventID.
func (h *Hub) Subscribe(eventID string) chan PulseEvent {
	ch := make(chan PulseEvent, 32)
	h.mu.Lock()
	defer h.mu.Unlock()
	if _, ok := h.clients[eventID]; !ok {
		h.clients[eventID] = make(map[chan PulseEvent]struct{})
	}
	h.clients[eventID][ch] = struct{}{}
	return ch
}

// Unsubscribe removes a listener channel and closes it.
func (h *Hub) Unsubscribe(eventID string, ch chan PulseEvent) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if subs, ok := h.clients[eventID]; ok {
		if _, exists := subs[ch]; exists {
			delete(subs, ch)
			close(ch)
		}
		if len(subs) == 0 {
			delete(h.clients, eventID)
		}
	}
}

// Broadcast publishes an event to all subscribers of eventID without blocking.
func (h *Hub) Broadcast(eventID, eventType string, payload any) {
	evt := PulseEvent{
		Type:      eventType,
		EventID:   eventID,
		Payload:   payload,
		Timestamp: time.Now().UTC().Format(time.RFC3339),
	}

	h.mu.RLock()
	defer h.mu.RUnlock()
	subs, ok := h.clients[eventID]
	if !ok {
		return
	}
	for ch := range subs {
		select {
		case ch <- evt:
		default:
			// Drop if slow consumer
		}
	}
}

// ServeSSE streams real-time PulseEvents over HTTP Server-Sent Events.
func (h *Hub) ServeSSE(w http.ResponseWriter, r *http.Request, eventID string) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "Streaming unsupported", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")

	ch := h.Subscribe(eventID)
	defer h.Unsubscribe(eventID, ch)

	// Initial connected ping
	fmt.Fprintf(w, "event: connected\ndata: {\"event_id\":%q}\n\n", eventID)
	flusher.Flush()

	heartbeat := time.NewTicker(15 * time.Second)
	defer heartbeat.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case <-heartbeat.C:
			fmt.Fprintf(w, ": heartbeat\n\n")
			flusher.Flush()
		case evt, open := <-ch:
			if !open {
				return
			}
			b, err := json.Marshal(evt)
			if err != nil {
				continue
			}
			fmt.Fprintf(w, "event: %s\ndata: %s\n\n", evt.Type, string(b))
			flusher.Flush()
		}
	}
}
