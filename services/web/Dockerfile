FROM nginxinc/nginx-unprivileged:1.30-alpine-slim

# The base image pins nginx 1.30.6-r1, which has CRITICAL CVEs fixed in 1.30.7+.
# Patch OS packages and lift the pin. Remove the nginx line once the base image catches up.
USER root
RUN apk upgrade --no-cache && apk add --no-cache 'nginx>=1.30.7'
USER 101

COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:101 html/ /usr/share/nginx/html/

EXPOSE 8080