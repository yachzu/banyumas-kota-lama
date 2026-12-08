package singleflight

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestDoRunsOncePerKey(t *testing.T) {
	var group Group[int]
	var calls atomic.Int32
	const workers = 8

	var wg sync.WaitGroup
	values := make([]int, workers)
	errs := make([]error, workers)
	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func(index int) {
			defer wg.Done()
			values[index], errs[index] = group.Do(context.Background(), "same", func() (int, error) {
				calls.Add(1)
				time.Sleep(10 * time.Millisecond)
				return 42, nil
			})
		}(i)
	}
	wg.Wait()

	if calls.Load() != 1 {
		t.Fatalf("calls = %d, want 1", calls.Load())
	}
	for i, value := range values {
		if value != 42 || errs[i] != nil {
			t.Fatalf("worker %d = (%d, %v)", i, value, errs[i])
		}
	}
}

func TestDoReleasesKeyAfterPanic(t *testing.T) {
	var group Group[int]
	func() {
		defer func() {
			if recover() == nil {
				t.Fatal("panic harus diteruskan ke pemanggil")
			}
		}()
		_, _ = group.Do(context.Background(), "key", func() (int, error) {
			panic("boom")
		})
	}()

	got, err := group.Do(context.Background(), "key", func() (int, error) {
		return 7, nil
	})
	if err != nil || got != 7 {
		t.Fatalf("retry = (%d, %v)", got, err)
	}
}

func TestDoPropagatesErrorAndReleasesKey(t *testing.T) {
	var group Group[int]
	want := errors.New("boom")
	if _, err := group.Do(context.Background(), "key", func() (int, error) {
		return 0, want
	}); !errors.Is(err, want) {
		t.Fatalf("err = %v", err)
	}

	got, err := group.Do(context.Background(), "key", func() (int, error) {
		return 7, nil
	})
	if err != nil || got != 7 {
		t.Fatalf("retry = (%d, %v)", got, err)
	}
}
