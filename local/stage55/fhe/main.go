// A single ephemeral party per worker. No caller-specified decryption target.
package main

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"github.com/tuneinsight/lattigo/v6/core/rlwe"
	"github.com/tuneinsight/lattigo/v6/multiparty"
	"github.com/tuneinsight/lattigo/v6/ring"
	"github.com/tuneinsight/lattigo/v6/schemes/bgv"
	"github.com/tuneinsight/lattigo/v6/utils/sampling"
)

type packet struct {
	A string
	B string
}
type binary interface{ MarshalBinary() ([]byte, error) }
type decoder interface {
	UnmarshalBinary([]byte) error
	BinarySize() int
}

func check(err error) {
	if err != nil {
		panic(err)
	}
}
func require(ok bool) {
	if !ok {
		panic(errors.New("invalid round"))
	}
}
func pack(x binary) string {
	v, e := x.MarshalBinary()
	check(e)
	return base64.StdEncoding.EncodeToString(v)
}
func read(x decoder, s string) {
	v, e := base64.StdEncoding.DecodeString(s)
	check(e)
	require(len(v) == x.BinarySize())
	check(x.UnmarshalBinary(v))
}
func encode(a, b string) string { v, e := json.Marshal(packet{a, b}); check(e); return string(v) }

type party struct {
	n, stage int
	p        bgv.Parameters
	bit      uint64
	sk, tmp  *rlwe.SecretKey
	gen      multiparty.PublicKeyGenProtocol
	rel      multiparty.RelinearizationKeyGenProtocol
	crp      multiparty.PublicKeyGenCRP
	first    multiparty.RelinearizationKeyGenShare
	pk       *rlwe.PublicKey
	product  *rlwe.Ciphertext
	sw       multiparty.KeySwitchProtocol
}

func (x *party) start(n int, seed string, bit uint64) string {
	require(x.stage == 0 && n >= 3 && n <= 5 && len(seed) == 64 && bit <= 1)
	x.stage = 1
	x.n = n
	x.bit = bit
	p, e := bgv.NewParametersFromLiteral(bgv.ParametersLiteral{LogN: 13, LogQ: []int{50, 40, 40, 40}, LogP: []int{45}, PlaintextModulus: 65537})
	check(e)
	x.p = p
	crs, e := sampling.NewKeyedPRNG([]byte(seed))
	check(e)
	x.sk = rlwe.NewKeyGenerator(p).GenSecretKeyNew()
	x.gen = multiparty.NewPublicKeyGenProtocol(p)
	x.rel = multiparty.NewRelinearizationKeyGenProtocol(p)
	x.crp = x.gen.SampleCRP(crs)
	a := x.gen.AllocateShare()
	x.gen.GenShare(x.sk, x.crp, &a)
	t, b, _ := x.rel.AllocateShare()
	x.tmp = t
	x.rel.GenShareRoundOne(x.sk, x.rel.SampleCRP(crs), t, &b)
	return encode(pack(a), pack(b))
}
func (x *party) step(stage int, all []string) string {
	require(stage == x.stage && len(all) == x.n)
	x.stage++
	items := make([]packet, x.n)
	for i, v := range all {
		check(json.Unmarshal([]byte(v), &items[i]))
	}
	p := x.p
	switch stage {
	case 1:
		joint := x.gen.AllocateShare()
		_, x.first, _ = x.rel.AllocateShare()
		for _, v := range items {
			a := x.gen.AllocateShare()
			read(&a, v.A)
			x.gen.AggregateShares(a, joint, &joint)
			_, b, _ := x.rel.AllocateShare()
			read(&b, v.B)
			x.rel.AggregateShares(b, x.first, &x.first)
		}
		x.pk = rlwe.NewPublicKey(p)
		x.gen.GenPublicKey(joint, x.crp, x.pk)
		_, _, second := x.rel.AllocateShare()
		x.rel.GenShareRoundTwo(x.tmp, x.sk, x.first, &second)
		return encode(pack(second), "")
	case 2:
		_, _, joint := x.rel.AllocateShare()
		for _, v := range items {
			_, _, s := x.rel.AllocateShare()
			read(&s, v.A)
			x.rel.AggregateShares(s, joint, &joint)
		}
		rk := rlwe.NewRelinearizationKey(p)
		x.rel.GenRelinearizationKey(x.first, joint, rk)
		ops := bgv.NewEvaluator(p, rlwe.NewMemEvaluationKeySet(rk), true)
		cts := make([]*rlwe.Ciphertext, x.n)
		for i, v := range items {
			ct := bgv.NewCiphertext(p, 1, p.MaxLevel())
			read(ct, v.B)
			cts[i] = ct
		}
		for len(cts) > 1 {
			var next []*rlwe.Ciphertext
			for i := 0; i < len(cts); i += 2 {
				if i+1 == len(cts) {
					next = append(next, cts[i])
					continue
				}
				c := bgv.NewCiphertext(p, 2, p.MaxLevel())
				check(ops.Mul(cts[i], cts[i+1], c))
				check(ops.Relinearize(c, c))
				next = append(next, c)
			}
			cts = next
		}
		x.product = cts[0]
		var e error
		x.sw, e = multiparty.NewKeySwitchProtocol(p, ring.DiscreteGaussian{Sigma: 1 << 30, Bound: 6 * (1 << 30)})
		check(e)
		s := x.sw.AllocateShare(x.product.Level())
		x.sw.GenShare(x.sk, rlwe.NewSecretKey(p), x.product, &s)
		return encode(pack(s), "")
	case 3:
		agg := x.sw.AllocateShare(x.product.Level())
		for _, v := range items {
			s := x.sw.AllocateShare(x.product.Level())
			read(&s, v.A)
			check(x.sw.AggregateShares(s, agg, &agg))
		}
		out := bgv.NewCiphertext(p, 1, x.product.Level())
		x.sw.KeySwitch(x.product, agg, out)
		decoded := make([]uint64, p.MaxSlots())
		check(bgv.NewEncoder(p).Decode(rlwe.NewDecryptor(p, rlwe.NewSecretKey(p)).DecryptNew(out), decoded))
		for _, v := range decoded[1:] {
			require(v == 0)
		}
		require(decoded[0] <= 1)
		if decoded[0] == 1 {
			return "yes"
		}
		return "no"
	}
	panic("stage")
}
func (x *party) advance(stage int, all []string) string {
	result := x.step(stage, all)
	if stage != 1 {
		return result
	}
	pt := bgv.NewPlaintext(x.p, x.p.MaxLevel())
	values := make([]uint64, x.p.MaxSlots())
	values[0] = x.bit
	check(bgv.NewEncoder(x.p).Encode(values, pt))
	ct, e := rlwe.NewEncryptor(x.p, x.pk).EncryptNew(pt)
	check(e)
	var msg packet
	check(json.Unmarshal([]byte(result), &msg))
	return encode(msg.A, pack(ct))
}
