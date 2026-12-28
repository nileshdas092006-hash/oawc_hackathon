FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/env && /opt/env/bin/pip install --no-cache-dir --only-binary=:all: openfhe==1.6.1.0.24.4
USER ubuntu
ENV OMP_NUM_THREADS=2
ENTRYPOINT ["/opt/env/bin/python","-B","-"]

