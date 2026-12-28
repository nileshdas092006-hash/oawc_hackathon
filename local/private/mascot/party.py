# Only the owner container sees the decrypted input. All per-round files live on tmpfs.
import hashlib, hmac, sys, subprocess, pathlib, re, os
P=21888242871839275222246405745257275088548364400416034343698204186575808495617
root=pathlib.Path('Player-Data')
def call(args, data=None):
    return subprocess.run(args, input=data, stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True,timeout=180).stdout
def main():
    os.umask(0o077)
    role=int(sys.argv[1])
    if role not in range(3): raise ValueError()
    envelope=sys.stdin.buffer.read(769)
    if len(envelope)!=768:raise ValueError()
    unwrap=['openssl','pkeyutl','-decrypt','-inkey','Player-Data/input.key','-pkeyopt','rsa_padding_mode:oaep','-pkeyopt','rsa_oaep_md:sha256','-pkeyopt','rsa_mgf1_md:sha256']
    data=call(unwrap,envelope[:384])
    label=hashlib.sha256(envelope[:384]).hexdigest()
    proof=call(unwrap+['-pkeyopt','rsa_oaep_label:'+label],envelope[384:])
    if len(proof)!=288:raise ValueError()
    if len(data)!=213 or data[212]>1: raise ValueError()
    packed=int.from_bytes(data[:12],'big')
    salt=int.from_bytes(data[12:36],'big')
    sid=int.from_bytes(data[36:52],'big')
    commitments=[int.from_bytes(data[i:i+32],'big') for i in range(52,148,32)]
    if packed>=2**90 or packed.bit_count()<5 or any(x>=P for x in commitments):raise ValueError()
    if data[36:52].hex()!=sys.argv[3]:raise ValueError()
    inputs=[(packed>>j)&1 for j in range(90)]+[salt,sid]+commitments+[data[212]]
    path=root/f'Input-P{role}-0'
    def run(program,row,port):
        with path.open('x') as f:
            f.write(' '.join(map(str,row))+'\n')
        try:
            output=call(['./mascot-party.x',str(role),program,'-N','3','-e','-OF','.','-h',sys.argv[2],'-pn',str(port),'-P',str(P)])
        finally:
            path.unlink(missing_ok=True)
        hits=re.findall(rb'DDRES=([0-9]+)',output)
        if hits==[b'2']:sys.exit(42)
        if len(hits)!=1 or int(hits[0]) not in ([0,*range(3,93)] if program=='desk' and data[212] else [0,1]): raise ValueError()
        return int(hits[0])
    if run('desk-pre',inputs,18280)!=0:raise ValueError()
    from threshold import threshold
    extra=threshold(role,sys.argv[2],data[36:52],data[148:180],inputs[:90],data[52:148],proof)
    if len(extra)!=720:raise ValueError()
    bit=run('desk',inputs+extra,18380)
    # No plaintext result crosses the relay. The worker checks all authorized result codes.
    sys.stdout.buffer.write(hmac.digest(data[180:212],data[148:180]+bytes([role,bit]),'sha256'))
try:
    main()
except Exception as exc:
    import traceback
    for frame in traceback.extract_tb(exc.__traceback__):
        if frame.filename.endswith(('threshold.py','party.py')):
            print('stage',frame.name,frame.lineno,type(exc).__name__,file=sys.stderr)
    sys.exit(1)
