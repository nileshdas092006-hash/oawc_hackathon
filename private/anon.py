"""Demo issuer and verifier. The three holders run in separate processes."""
import hashlib, json, secrets, sys, subprocess, re
from pathlib import Path
from anoncreds import (Schema, CredentialDefinition, CredentialOffer, CredentialRequest,
                       Credential, Presentation)

issuer = 'did:example:dd-demo'
sid, cid = issuer+'/schema/1', issuer+'/cred/1'
schema = Schema.create('Desk', '1.0', issuer, ['role','binding','staff'])
definition, private, correct = CredentialDefinition.create(sid, schema, issuer, 'demo','CL')
schemas, definitions = {sid:schema}, {cid:definition}

def request(binding):
    nonce = int(hashlib.sha256(binding.encode()).hexdigest()[:20],16)
    return dict(name='DD-001', version='1.0', nonce=str(nonce),
                requested_attributes={k:dict(name=k) for k in ('role','binding')},
                requested_predicates={})

def present(role,binding,container):
    if container is None:
        command=[sys.executable,str(Path(__file__).with_name('mascot')/'holder.py'),role]
    else:
        command=['docker','exec','-i',container,'/opt/env/bin/python','holder.py',role]
    offer=CredentialOffer.create(sid,cid,correct)
    hidden='staff-'+secrets.token_hex(16)
    with subprocess.Popen(command,stdin=subprocess.PIPE,stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL,text=True) as holder:
        def send(obj):
            holder.stdin.write(json.dumps(obj)+'\n')
            holder.stdin.flush()
        try:
            send(dict(role=role,binding=binding,sid=sid,cid=cid,schema=schema.to_dict(),
                      definition=definition.to_dict(),offer=offer.to_dict()))
            req=CredentialRequest.load(holder.stdout.readline(262144))
            cred=Credential.create(definition,private,offer,req,
                                   dict(role=role,binding=binding,staff=hidden))
            send(cred.to_dict())
            raw=holder.stdout.readline(262144)
            if hidden in raw or holder.wait(timeout=15)!=0:raise ValueError('Invalid holder response')
            return Presentation.load(raw)
        finally:
            if holder.poll() is None: holder.kill()

def verify(proof,role,binding):
    if not proof.verify(request(binding),schemas,definitions): return False
    values = proof.to_dict()['requested_proof']['revealed_attrs']
    if set(values) != {'role','binding'}: return False
    for name,value in dict(role=role,binding=binding).items():
        attr = values[name]
        if attr['raw'] != value or attr['encoded'] != str(int(hashlib.sha256(value.encode()).hexdigest(),16)):
            return False
    return True

def check(entries,containers=None):
    if containers is not None:
        if len(containers)!=3 or not all(re.fullmatch(r"dd-[a-f0-9-]{36}-"+str(i),name) for i,name in enumerate(containers)): raise ValueError()
        if len({name[:-1] for name in containers})!=1:raise ValueError()
    if len(entries)!=3: raise ValueError()
    for i,(role,binding) in enumerate(entries):
        if role!=['bank-a','disclosure','fund-c'][i] or len(binding)!=64: raise ValueError()
        proof = present(role,binding,containers[i] if containers else None)
        if not verify(proof,role,binding): raise ValueError('invalid presentation')
        if '--test' in sys.argv:
            if verify(proof,'other',binding) or verify(proof,role,'0'*64): raise ValueError('replay')
            bad=proof.to_dict()
            bad['requested_proof']['revealed_attrs']['role']['raw']='other'
            if verify(Presentation.load(bad),'other',binding): raise ValueError('raw substitution')
    return entries

if '--stage55' in sys.argv:
    entries=json.load(sys.stdin)
    if not 3<=len(entries)<=5: raise ValueError()
    for i,(role,binding) in enumerate(entries):
        if role!=['Disclosure','Bank A','Fund C','Bank B','Fund D'][i] or not re.fullmatch(r'[a-f0-9]{64}',binding): raise ValueError()
        if not verify(present(role,binding,None),role,binding): raise ValueError()
    print(json.dumps(entries))
elif '--test' in sys.argv:
    print('Verified roles, hidden staff, freshness and substitution',len(check([[r,secrets.token_hex(32)] for r in ['bank-a','disclosure','fund-c']])))
else:
    packet=json.load(sys.stdin)
    if '--device' in sys.argv:
        if not packet.get('containers'):raise ValueError()
        print(json.dumps(check(packet['entries'],packet['containers'])))
    else:
        print(json.dumps(check(packet)))

