FROM nginx:alpine
COPY nginx.conf /etc/nginx/store.conf.template
COPY docker-entrypoint.d/40-store-config.sh /docker-entrypoint.d/40-store-config.sh
RUN chmod +x /docker-entrypoint.d/40-store-config.sh && rm -f /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
EXPOSE 80
