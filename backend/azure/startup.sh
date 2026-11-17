#!/bin/bash
cp /home/site/wwwroot/azure/nginx-default /etc/nginx/sites-available/default
service nginx reload
