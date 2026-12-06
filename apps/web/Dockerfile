FROM node:24-alpine AS build
WORKDIR /workspace
COPY contracts/package.json contracts/package-lock.json ./contracts/
RUN npm --prefix contracts ci
COPY contracts/ ./contracts/
RUN npm --prefix contracts run bundle && npm --prefix contracts run generate
COPY apps/web/package.json apps/web/package-lock.json ./apps/web/
RUN npm --prefix apps/web ci
COPY apps/web/ ./apps/web/
RUN npm --prefix apps/web run build:demo

FROM nginx:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/web/dist/web/browser/ /usr/share/nginx/html/
EXPOSE 80
