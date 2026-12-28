"""Synthetic three-share BFV feasibility benchmark. No production inputs."""
from openfhe import *
from time import perf_counter
from functools import reduce
from itertools import combinations
import json

start=perf_counter()
p=CCParamsBFVRNS()
p.SetPlaintextModulus(65537)
p.SetMultiplicativeDepth(2)
p.SetMultipartyMode(NOISE_FLOODING_MULTIPARTY)
cc=GenCryptoContext(p)
for feature in [PKE,KEYSWITCH,LEVELEDSHE,ADVANCEDSHE,MULTIPARTY]: cc.Enable(feature)
keys=[cc.KeyGen()]
for _ in range(2): keys.append(cc.MultipartyKeyGen(keys[-1].publicKey))
pub=keys[-1].publicKey
tag=pub.GetKeyTag()
sk=[k.secretKey for k in keys]
base=cc.KeySwitchGen(sk[0],sk[0])
combined=base
for s in sk[1:]:
    combined=cc.MultiAddEvalKeys(combined,cc.MultiKeySwitchGen(s,s,base),tag)
partials=[cc.MultiMultEvalKey(s,combined,tag) for s in sk]
cc.InsertEvalMultKey([reduce(lambda a,b:cc.MultiAddEvalMultKeys(a,b,tag),partials)])
print(json.dumps(dict(setup_ms=round(1000*(perf_counter()-start)),ring=cc.GetRingDimension())))
for end in [60,59]:
    start=perf_counter()
    rows=[[int(day>=55) for day in range(1,91)],[int(day<=end) for day in range(1,91)],[int(day>=60) for day in range(1,91)]]
    ct=reduce(cc.EvalMult,[cc.Encrypt(pub,cc.MakePackedPlaintext(row)) for row in rows])
    parts=[(cc.MultipartyDecryptLead if i==0 else cc.MultipartyDecryptMain)([ct],s)[0] for i,s in enumerate(sk)]
    expected=[int(all(t)) for t in zip(*rows)]
    def decode(pieces):
        result=cc.MultipartyDecryptFusion(pieces)
        result.SetLength(90)
        return result.GetPackedValue()
    if decode(parts)!=expected: raise ValueError('Threshold result mismatch')
    for pair in combinations(parts,2):
        try: out=decode(list(pair))
        except RuntimeError: continue
        if out==expected: raise ValueError('Unexpected recovery with two shares')
    print(json.dumps(dict(overlap=any(expected),partial_pairs_checked=3,total_ms=round((perf_counter()-start)*1000))))

