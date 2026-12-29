FROM nginx:alpine
COPY public/ /usr/share/nginx/html/
COPY notices/ /usr/share/nginx/html/notices/
COPY nginx.conf /etc/nginx/conf.d/default.conf
