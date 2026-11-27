# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install
COPY . .
# Ads are configured at build time (Vite bakes VITE_* into the bundle). Pass with --build-arg.
ARG VITE_ADSENSE_CLIENT=""
ARG VITE_ADSENSE_SLOT_HOME=""
ARG VITE_ADSENSE_SLOT_LIBRARY=""
ARG VITE_ADSENSE_SLOT_DETAIL=""
ENV VITE_ADSENSE_CLIENT=$VITE_ADSENSE_CLIENT VITE_ADSENSE_SLOT_HOME=$VITE_ADSENSE_SLOT_HOME \
    VITE_ADSENSE_SLOT_LIBRARY=$VITE_ADSENSE_SLOT_LIBRARY VITE_ADSENSE_SLOT_DETAIL=$VITE_ADSENSE_SLOT_DETAIL
ARG VITE_SITE_NAME=""
ARG VITE_OPERATOR_NAME=""
ARG VITE_CONTACT_EMAIL=""
ENV VITE_SITE_NAME=$VITE_SITE_NAME VITE_OPERATOR_NAME=$VITE_OPERATOR_NAME VITE_CONTACT_EMAIL=$VITE_CONTACT_EMAIL
RUN pnpm build

# ---- serve ----
FROM nginx:1.27-alpine
# docker-compose / Kubernetes: fixed upstream "backend:8080" on port 80.
# Render and other hosts: set BACKEND_URL (and PORT) and the template below is used instead.
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx.conf.template /etc/nginx/templates-render/default.conf.template
COPY docker-entrypoint-goielts.sh /docker-entrypoint.d/05-goielts.sh
RUN chmod +x /docker-entrypoint.d/05-goielts.sh
ENV PORT=80
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
