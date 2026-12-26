"""gunicorn config.wsgi -c config/gunicorn.py"""

bind = "0.0.0.0:8000"
workers = 3
timeout = 30
graceful_timeout = 30
max_requests = 2000
max_requests_jitter = 200
# RequestLogMiddleware writes the access log; gunicorn's would include signed links.
accesslog = None
