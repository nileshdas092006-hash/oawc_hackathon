FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils python3 openssl libgmp10 libsodium23 libstdc++6 && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/mp
RUN curl -fLsS https://github.com/data61/MP-SPDZ/releases/download/v0.4.4/mp-spdz-0.4.4.tar.xz -o /tmp/mp.tar.xz && echo '73d6473526101b4433999fc4f7521fdfdc53ddf018e5f64480518d6293f62760  /tmp/mp.tar.xz' | sha256sum -c - && tar -xJf /tmp/mp.tar.xz --strip-components=1 && rm /tmp/mp.tar.xz
COPY calendar.mpc Programs/Source/calendar.mpc
RUN ./compile.py calendar && chown -R ubuntu:ubuntu /opt/mp
RUN test -x bin/Linux-adx/mascot-party.x && ln -s bin/Linux-adx/mascot-party.x mascot-party.x
USER ubuntu
COPY verify.py /opt/mp/verify.py
CMD ["python3","verify.py"]
