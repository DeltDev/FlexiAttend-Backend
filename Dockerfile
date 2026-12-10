# FlexiAttend backend image.
#
# One image serves both NestJS apps. The compose file chooses the app:
#   docker compose build                -> APP=auth-employee | attendance
#   docker build --build-arg APP=attendance -t flexiattend-attendance .
#
# The build step also works before the app is split into a monorepo:
#   apps/<APP>/src  -> pnpm exec nest build <APP>  -> dist/apps/<APP>/main.js
#   src/            -> pnpm exec nest build        -> dist/main.js
# so `docker compose up` keeps working while Epic 1 is still in progress.

ARG NODE_VERSION=24-bookworm-slim

# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN npm install -g pnpm@10.33.2
WORKDIR /app

# ---------------------------------------------------------------------------
# Dependencies: install from the lockfile only, so the layer caches well.
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# Build: TypeScript to JavaScript for the app named in APP.
FROM deps AS build
ARG APP
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY . .
RUN if [ -f "apps/$APP/src/main.ts" ]; then \
      pnpm exec nest build "$APP"; \
    else \
      pnpm exec nest build; \
    fi

# ---------------------------------------------------------------------------
# Runtime: production dependencies and the compiled output only.
FROM base AS runtime
ARG APP
ENV NODE_ENV=production
ENV APP=$APP
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod && pnpm store prune
COPY --from=build /app/dist ./dist
# Attendance uploads land here; the compose volume takes over this path.
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
USER node
EXPOSE 3001 3002
# Pick the monorepo output when it exists, else the single-app output.
CMD ["sh", "-c", "exec node \"$(ls dist/apps/$APP/main.js 2>/dev/null || echo dist/main.js)\""]
