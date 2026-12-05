# Build from the repository root: docker build -f apps/gateway/Dockerfile .
FROM node:24-slim AS build
RUN npm install --global pnpm@12.23.0
WORKDIR /src
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @essaim/gateway... \
 && pnpm --filter @essaim/gateway... build \
 && pnpm --filter @essaim/gateway deploy --prod --legacy /out \
 && mkdir /ledger

FROM gcr.io/distroless/nodejs24-debian12:nonroot
WORKDIR /app
COPY --from=build /out .
# distroless has no shell to chown at runtime; the volume inherits this.
COPY --from=build --chown=65532:65532 /ledger /var/lib/essaim
ENV NODE_ENV=production \
    ESSAIM_CONFIG=/etc/essaim/essaim.json \
    LEDGER_PATH=/var/lib/essaim/ledger.db
VOLUME /var/lib/essaim
EXPOSE 8080
CMD ["dist/server.js"]
