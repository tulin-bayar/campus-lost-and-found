# AWS frontend deployment

The frontend runs on a separate EC2 instance and proxies /api/ requests to the API over its private IPv4 address.

Before building, update proxy_pass in frontend/nginx.aws.conf if the API private IP changes.

Build from the repository root:

    docker build --build-arg NGINX_CONFIG=nginx.aws.conf -t campus-frontend:aws ./frontend

Run on the frontend EC2 instance after transferring and loading the image:

    sudo docker run -d --name campus-frontend --restart unless-stopped -p 80:80 campus-frontend:aws

The default build uses nginx.conf for local Docker Compose.
The AWS configuration allows request bodies up to 6 MB.
The Dockerfile sets directory permissions to 755 and file permissions to 644 so Nginx can read static assets.

Security groups:
- Frontend: HTTP 80 from the internet; SSH 22 from the administrator IP.
- API: TCP 8080 from the frontend security group.
- RDS: PostgreSQL 5432 from the API security group.

Photos are stored in the private S3 bucket campus-lost-found-tulin-2026.
The API uses the campus-api-s3-role EC2 IAM role to access items/*.
Do not commit passwords, private keys, or environment files.
