"""One ephemeral BFV participant. Only authenticated peers receive serialized public material.
All four fusions stay padded. The second MASCOT computation checks them privately.
"""
from concurrent.futures import ThreadPoolExecutor
from functools import reduce
from hashlib import sha256
from pathlib import Path
from secrets import randbelow, token_bytes
import subprocess, socket, ssl, struct, time
import openfhe as fhe

Q = 65537
N = 90
BASE = Path('Player-Data')
PEERS = range(3)
LIMIT = 48 * 1024 * 1024

def require(condition):
    if not condition:
        raise ValueError('threshold protocol stopped')

def read(sock, n):
    require(0 <= n <= LIMIT)
    buf = bytearray()
    while len(buf) < n:
        chunk = sock.recv(min(262144,n-len(buf)))
        require(chunk)
        buf.extend(chunk)
    return bytes(buf)

def channel(role, peer, host, listener):
    # Pair-specific ports, mutual TLS plus an exact leaf pin in both directions.
    server = role < peer
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER if server else ssl.PROTOCOL_TLS_CLIENT)
    context.minimum_version = ssl.TLSVersion.TLSv1_3
    if not server:
        context.check_hostname = False
    cert = BASE / f'P{peer}.pem'
    context.load_verify_locations(cafile=str(cert))
    context.verify_mode = ssl.CERT_REQUIRED
    context.load_cert_chain(BASE/f'P{role}.pem',BASE/f'P{role}.key')
    if server:
        sock = listener.accept()[0]
    else:
        deadline = time.monotonic()+20
        while True:
            try:
                sock = socket.create_connection((host[:-1]+str(peer),19200+role),timeout=4)
                break
            except OSError:
                if time.monotonic()>=deadline: raise
                time.sleep(.1)
    sock.settimeout(45)
    tls = context.wrap_socket(sock,server_side=server)
    require(tls.getpeercert(True)==ssl.PEM_cert_to_DER_cert(cert.read_text()))
    return tls

class Mesh:
    def __init__(self,role,host,session,manifest):
        self.role = role
        self.log = sha256(b'DD-001/BFV/v1'+session+manifest).digest()
        self.sockets = {}
        self.pool = ThreadPoolExecutor(2)
        listeners = {}
        try:
            for j in PEERS:
                if j>role:
                    listener = socket.socket()
                    listener.settimeout(25)
                    listener.bind(('',19200+j))
                    listener.listen(1)
                    listeners[j] = listener
            jobs = {j:self.pool.submit(channel,role,j,host,listeners.get(j)) for j in PEERS if j!=role}
            self.sockets = {j:job.result() for j,job in jobs.items()}
        finally:
            for listener in listeners.values(): listener.close()
    def close(self):
        for s in self.sockets.values(): s.close()
        self.pool.shutdown()
    def exchange(self,value):
        def pair(j):
            s = self.sockets[j]
            def send():
                s.sendall(struct.pack('!I',len(value)))
                s.sendall(value)
            if self.role<j: send()
            message = read(s,struct.unpack('!I',read(s,4))[0])
            if self.role>j: send()
            return message
        jobs = {j:self.pool.submit(pair,j) for j in self.sockets}
        return [value if j==self.role else jobs[j].result() for j in PEERS]
    def agree(self,tag,data):
        self.log=sha256(self.log+tag.encode()+data).digest()
        require(all(t==self.log for t in self.exchange(self.log)))
    def collect(self,tag,payload):
        # Commit before receiving peers' contributions. Reject divergent views
        # before deserializing, generating a decryption share or moving on.
        def digest(i,v):
            return sha256(self.log+tag.encode()+bytes([i])+v).digest()
        body=token_bytes(32)+payload
        hashes=self.exchange(digest(self.role,body))
        require(all(len(x)==32 for x in hashes))
        values=self.exchange(body)
        require(all(len(v)>=32 and hashes[i]==digest(i,v) for i,v in enumerate(values)))
        self.agree(tag,b''.join(hashes))
        return [v[32:] for v in values]

def dump(v):
    return fhe.Serialize(v,fhe.BINARY)

def contributions(mesh,label,statement,payload):
    # Bind the exact serialized object at its source, before mesh transport.
    # This detects routing errors. A dishonest sender can still mislabel data.
    context=sha256(b'DD-001/contribution/v1'+mesh.log+label.encode()+statement).digest()
    def binding(sender,body):
        return sha256(context+bytes([sender])+body).digest()
    packet=binding(mesh.role,payload)+payload
    packets=mesh.collect(label,packet)
    for sender,v in enumerate(packets):
        require(len(v)>32 and v[:32]==binding(sender,v[32:]))
    return [v[32:] for v in packets]

def evaluate(mesh,days,commitments):
    require(len(commitments)==96)
    approved=tuple(days)
    require(len(approved)==N and all(x in (0,1) for x in approved))
    role=mesh.role
    params=fhe.CCParamsBFVRNS()
    params.SetPlaintextModulus(Q)
    params.SetMultiplicativeDepth(2)
    params.SetMultipartyMode(fhe.NOISE_FLOODING_MULTIPARTY)
    ctx=fhe.GenCryptoContext(params)
    for feature in (fhe.PKE,fhe.KEYSWITCH,fhe.LEVELEDSHE,fhe.ADVANCEDSHE,fhe.MULTIPARTY):
        ctx.Enable(feature)
    pk=None
    for i in PEERS:
        if role==i:
            local=ctx.KeyGen() if i==0 else ctx.MultipartyKeyGen(pk)
            sk=local.secretKey
            wire=dump(local.publicKey)
        else: wire=b''
        parts=mesh.collect('joint-key'+str(i),wire)
        require(all(bool(part)==(j==i) for j,part in enumerate(parts)))
        pk=fhe.DeserializePublicKeyString(parts[i],fhe.BINARY)
    key_context=sha256(parts[-1]+commitments).digest()
    mesh.agree('key-and-approved-inputs',key_context)
    tag=pk.GetKeyTag()
    def eval_key(v):
        return fhe.DeserializeEvalKeyString(v,fhe.BINARY)
    base=mesh.collect('switch-base',dump(ctx.KeySwitchGen(sk,sk)) if role==0 else b'')
    require(not any(base[1:]))
    joint=eval_key(base[0])
    extras=mesh.collect('switch-shares',dump(ctx.MultiKeySwitchGen(sk,sk,joint)) if role else b'')
    require(not extras[0])
    for x in extras[1:]:
        joint=ctx.MultiAddEvalKeys(joint,eval_key(x),tag)
    factors=mesh.collect('multiplication',dump(ctx.MultiMultEvalKey(sk,joint,tag)))
    ctx.InsertEvalMultKey([reduce(lambda a,b:ctx.MultiAddEvalMultKeys(a,b,tag),map(eval_key,factors))])
    def encrypt(row):
        return dump(ctx.Encrypt(pk,ctx.MakePackedPlaintext(row)))
    def receive(raw):
        c=fhe.DeserializeCiphertextString(raw,fhe.BINARY)
        require(c.GetKeyTag()==tag and len(c.GetElements())==2)
        return c
    def encrypt_input(row):
        require(tuple(row)==approved)
        return encrypt(list(approved))
    inputs=list(map(receive,contributions(mesh,'input',key_context,encrypt_input(days))))
    # Every player evaluates the ordered inputs locally. Stop before masking
    # or issuing any decryption shares if one evaluation diverges.
    require(ctx.GetRingDimension()==16384)
    result=reduce(ctx.EvalMult,inputs)
    mesh.agree('evaluated-product-v3',sha256(dump(result)).digest())
    pads=[]
    masked=[]
    for i,c in enumerate(inputs+[result]):
        pad=[randbelow(Q) for _ in range(N)]
        pads.extend(pad)
        enc=contributions(mesh,'blind'+str(i),sha256(dump(c)).digest(),encrypt(pad))
        masked.append(reduce(ctx.EvalAdd,map(receive,enc),c))
    # No API accepts an arbitrary ciphertext for partial decryption.
    targets=tuple(sha256(dump(c)).digest() for c in masked)
    require(len(set(targets))==4)
    mesh.agree('authorized-masked-targets',b''.join(targets))
    pending=dict(enumerate(targets))
    def partial(index,c):
        require(pending.pop(index)==sha256(dump(c)).digest())
        decrypt=ctx.MultipartyDecryptLead if role==0 else ctx.MultipartyDecryptMain
        return dump(decrypt([c],sk)[0])
    values=[]
    for i,c in enumerate(masked):
        shares=contributions(mesh,'share'+str(i),targets[i],partial(i,c))
        partials=[fhe.DeserializeCiphertextString(v,fhe.BINARY) for v in shares]
        require(len(partials)==3 and all(len(v.GetElements())==1 for v in partials))
        fused=ctx.MultipartyDecryptFusion(partials)
        fused.SetLength(N)
        row=[x%Q for x in fused.GetPackedValue()]
        require(len(row)==N)
        values.extend(row)
    mesh.agree('fusion',b''.join(struct.pack('!I',x) for x in values))
    return pads+values

def threshold(role,host,session,manifest,days,commitments,proof):
    mesh=Mesh(role,host,session,manifest)
    try:
        # All players independently verify every role against their preflight vector.
        proofs=mesh.collect('calendar-groth16-v2',proof)
        require(all(len(p)==288 for p in proofs))
        check=subprocess.run(['node','verify-calendar.cjs'],input=commitments+session+b''.join(proofs),
                             stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20)
        if check.returncode:raise SystemExit(43)
        mesh.agree('calendar-proofs-verified',commitments)
        return evaluate(mesh,days,commitments)
    finally:
        mesh.close()

