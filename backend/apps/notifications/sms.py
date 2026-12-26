import logging

logger = logging.getLogger(__name__)


class ConsoleSmsBackend:
    """Development backend: writes the message to the log instead of sending it.

    A production backend is any class with this `send` method. Point the
    SMS_BACKEND setting at it.
    """

    def send(self, phone, text):
        logger.info("SMS to %s: %s", phone, text)
