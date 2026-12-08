// Package singleflight collapses concurrent calls for the same key into one
// execution so cache misses cannot stampede an upstream service.
package singleflight

import (
	"context"
	"fmt"
	"sync"
)

type call[V any] struct {
	done  chan struct{}
	value V
	err   error
}

type Group[V any] struct {
	mu    sync.Mutex
	calls map[string]*call[V]
}

// Do runs fn once per key while calls overlap; waiters receive the same result.
// A waiter whose context ends returns ctx.Err() without cancelling the leader.
func (g *Group[V]) Do(ctx context.Context, key string, fn func() (V, error)) (V, error) {
	g.mu.Lock()
	if g.calls == nil {
		g.calls = map[string]*call[V]{}
	}
	if pending, ok := g.calls[key]; ok {
		g.mu.Unlock()
		select {
		case <-pending.done:
			return pending.value, pending.err
		case <-ctx.Done():
			var zero V
			return zero, ctx.Err()
		}
	}
	pending := &call[V]{done: make(chan struct{})}
	g.calls[key] = pending
	g.mu.Unlock()

	// Release the key even when fn panics so later requests are not poisoned.
	defer func() {
		if recovered := recover(); recovered != nil {
			pending.err = fmt.Errorf("singleflight panic: %v", recovered)
			g.finish(key, pending)
			panic(recovered)
		}
		g.finish(key, pending)
	}()

	pending.value, pending.err = fn()
	return pending.value, pending.err
}

func (g *Group[V]) finish(key string, pending *call[V]) {
	g.mu.Lock()
	delete(g.calls, key)
	close(pending.done)
	g.mu.Unlock()
}
