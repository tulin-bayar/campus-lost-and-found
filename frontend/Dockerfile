FROM nginx:stable-alpine
ARG NGINX_CONFIG=nginx.conf
COPY . /usr/share/nginx/html
COPY ${NGINX_CONFIG} /etc/nginx/conf.d/default.conf
COPY config.docker.js /usr/share/nginx/html/js/config.js
RUN find /usr/share/nginx/html -type d -exec chmod 755 {} + \
    && find /usr/share/nginx/html -type f -exec chmod 644 {} +
