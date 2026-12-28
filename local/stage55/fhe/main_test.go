package main

import (
	"strings"
	"testing"
)

func TestThreshold(t *testing.T) {
	for n := 3; n <= 5; n++ {
		for _, bit := range []uint64{0, 1} {
			ps := make([]party, n)
			msgs := make([]string, n)
			for i := range ps {
				b := uint64(1)
				if i == n-1 {
					b = bit
				}
				msgs[i] = ps[i].start(n, strings.Repeat("a", 64), b)
			}
			for phase := 1; phase <= 3; phase++ {
				next := make([]string, n)
				for i := range ps {
					next[i] = ps[i].advance(phase, msgs)
				}
				msgs = next
			}
			for _, v := range msgs {
				if (v == "yes") != (bit == 1) {
					t.Fatal(n, bit, v)
				}
			}
			t.Log(n, bit, msgs[0])
		}
	}
}

func TestInvalidRound(t *testing.T) {
	for _, size := range []int{3, 4, 5} {
		var p party
		first := p.start(size, strings.Repeat("d", 64), 1)
		checkFailure := func(f func()) {
			defer func() {
				if recover() == nil {
					t.Error("incomplete or invalid round accepted")
				}
			}()
			f()
		}
		checkFailure(func() { p.advance(1, []string{first}) })
		checkFailure(func() { p.advance(1, make([]string, size)) })
		checkFailure(func() { p.advance(3, make([]string, size)) })
	}
}
