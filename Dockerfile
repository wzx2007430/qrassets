FROM php:8.3-apache

RUN docker-php-ext-install mysqli \
    && a2enmod rewrite headers

ENV APACHE_DOCUMENT_ROOT=/var/www/html \
    TZ=Asia/Shanghai

RUN echo "date.timezone = Asia/Shanghai" > /usr/local/etc/php/conf.d/timezone.ini

WORKDIR /var/www/html

COPY . /var/www/html/

RUN chown -R www-data:www-data /var/www/html

EXPOSE 80