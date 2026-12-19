FROM nginx:alpine

COPY nginx.conf /etc/nginx/store.conf.template
COPY 40-store-config.sh /docker-entrypoint.d/40-store-config.sh
RUN chmod +x /docker-entrypoint.d/40-store-config.sh && rm -f /etc/nginx/conf.d/default.conf

WORKDIR /usr/share/nginx/html
COPY index.html .
COPY styles.css assets/css/
COPY Vazirmatn-Bold.woff2 Vazirmatn-Regular.woff2 assets/fonts/
COPY logo.webp assets/img/
COPY al.webp ca.webp de.webp fr.webp gb.webp nl.webp pl.webp tr.webp ua.webp us.webp assets/img/flags/
COPY api.js app.js config.js runtime-config.js assets/js/

EXPOSE 80
