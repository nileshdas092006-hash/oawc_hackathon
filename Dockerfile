FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/demo && echo "anoncreds==0.2.3 --hash=sha256:5fe3172d37a88640a0af65e16a1f6da74f9dbac9d962e77b288dcacbb1c10cfc" >/tmp/requirements.txt && /opt/demo/bin/pip install --no-cache-dir --only-binary=:all: --require-hashes -r /tmp/requirements.txt
ENV PATH="/opt/demo/bin:$PATH"
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN node check.mjs
USER node
CMD ["node","server.mjs"]
