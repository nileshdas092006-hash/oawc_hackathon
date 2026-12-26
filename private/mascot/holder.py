"""Per-role holder. The link secret and blinding metadata never leave this process."""
import sys, json, secrets, hashlib
from anoncreds import (CredentialDefinition, Schema, CredentialOffer, CredentialRequest,
                       Credential, PresentCredentials, Presentation, create_link_secret)

def presentation_request(binding):
    nonce = int(hashlib.sha256(binding.encode()).hexdigest()[:20],16)
    return dict(name='DD-001', version='1.0', nonce=str(nonce),
                requested_attributes={k:dict(name=k) for k in ('role','binding')},
                requested_predicates={})

def receive():
    return json.loads(sys.stdin.readline(262144))

def main():
    role=sys.argv[1]
    setup=receive()
    if setup['role']!=role: raise ValueError('Role mismatch')
    schema=Schema.load(setup['schema'])
    public=CredentialDefinition.load(setup['definition'])
    offer=CredentialOffer.load(setup['offer'])
    binding=setup['binding']
    secret=create_link_secret()
    req,meta=CredentialRequest.create(secrets.token_hex(32),None,public,secret,'master',offer)
    print(req.to_json(),flush=True)
    cred=Credential.load(receive()).process(meta,secret,public)
    selected=PresentCredentials()
    selected.add_attributes(cred,'role','binding',reveal=True)
    proof=Presentation.create(presentation_request(binding),selected,{},secret,
                              {setup['sid']:schema},{setup['cid']:public})
    value=proof.to_json()
    if secret in value: raise ValueError('Unexpected holder output')
    print(value,flush=True)

if __name__=='__main__':
    main()

