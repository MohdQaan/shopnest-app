FROM nginxinc/nginx-unprivileged:1.30-alpine

COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:101 html/ /usr/share/nginx/html/

USER 101:101

EXPOSE 8080
