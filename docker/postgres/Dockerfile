FROM postgres:16-alpine

# Default values for local development (can be overridden at runtime)
ENV POSTGRES_USER=instagram_user
ENV POSTGRES_PASSWORD=instagram_password
ENV POSTGRES_DB=instagram_downloader

EXPOSE 5432

HEALTHCHECK --interval=10s --timeout=5s --retries=5 CMD pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
