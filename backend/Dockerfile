FROM python:3.15-slim@sha256:0f67aa500f18586fe4e9bb124c4431661e28e5254fddab76027fc8b8fc751b8a

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --require-hashes -r requirements.txt

COPY . .
# Collecting static files needs settings to load, not real values.
RUN DEBUG=true SECRET_KEY=build DATABASE_URL=postgres://u:p@localhost/x \
    python manage.py collectstatic --noinput \
    && useradd --system --uid 10001 app \
    && mkdir -p private_media && chown app private_media

USER app
EXPOSE 8000
# The same image runs the worker and the scheduler:
#   celery -A config worker     celery -A config beat -s /tmp/beat
# Run `python manage.py migrate` once per release, before starting new containers.
CMD ["gunicorn", "config.wsgi", "-c", "config/gunicorn.py"]
