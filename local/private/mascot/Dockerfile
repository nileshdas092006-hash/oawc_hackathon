FROM node:24.24.0-bookworm-slim AS verifier
FROM dd-openfhe:1 AS fhe
FROM desk-mascot:0.4.4
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3-gmpy2 && rm -rf /var/lib/apt/lists/*
USER ubuntu
COPY poseidon.json ./
COPY desk.mpc Programs/Source/desk.mpc
RUN ./compile.py -P 21888242871839275222246405745257275088548364400416034343698204186575808495617 desk
RUN sed 's/^preflight = False/preflight = True/' Programs/Source/desk.mpc > Programs/Source/desk-pre.mpc && grep -q '^preflight = True' Programs/Source/desk-pre.mpc && ./compile.py -P 21888242871839275222246405745257275088548364400416034343698204186575808495617 desk-pre
COPY --from=fhe /opt/env /opt/env
USER root
RUN /opt/env/bin/pip install --no-cache-dir --only-binary=:all: anoncreds==0.2.3
USER ubuntu
COPY holder.py ./
COPY --from=fhe /usr/lib/x86_64-linux-gnu/libgomp.so.1* /usr/lib/x86_64-linux-gnu/
ENV OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
RUN /opt/env/bin/python -c 'import openfhe'
COPY --from=verifier /usr/local/bin/node /usr/local/bin/node
COPY verify-calendar.cjs dual-vk.json snark.cjs ./
RUN node -e "if(!require('./snark.cjs').groth16)process.exit(1)"
COPY party.py threshold.py ./
CMD ["sleep","420"]
