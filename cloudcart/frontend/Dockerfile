FROM node:22-alpine AS build
WORKDIR /app
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
ARG VITE_PRODUCT_API_URL=/product-api
ARG VITE_ORDER_API_URL=/order-api
ARG VITE_CUSTOMER_API_URL=/customer-api
ENV VITE_PRODUCT_API_URL=$VITE_PRODUCT_API_URL
ENV VITE_ORDER_API_URL=$VITE_ORDER_API_URL
ENV VITE_CUSTOMER_API_URL=$VITE_CUSTOMER_API_URL
RUN npm run build

FROM nginxinc/nginx-unprivileged:alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
