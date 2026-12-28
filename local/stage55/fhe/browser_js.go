package main

import "syscall/js"

func main() {
	x := new(party)
	js.Global().Set("threshold", js.FuncOf(func(_ js.Value, args []js.Value) (v any) {
		defer func() {
			if recover() != nil {
				x = nil
				v = "failed"
			}
		}()
		phase := args[0].Int()
		if phase == 0 {
			return x.start(args[1].Int(), args[2].String(), uint64(args[3].Int()))
		}
		all := make([]string, x.n)
		require(args[1].Length() == x.n)
		for i := range all {
			all[i] = args[1].Index(i).String()
		}
		return x.advance(phase, all)
	}))
	select {}
}
