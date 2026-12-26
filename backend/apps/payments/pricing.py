"""All money arithmetic. Integers in paisa only; rounding favours the worker."""

BPS = 10_000


def _ceil_div(numerator, denominator):
    return -(-numerator // denominator)


def student_hourly_paisa(hourly_rate_paisa, commission_bps):
    return hourly_rate_paisa - _ceil_div(hourly_rate_paisa * commission_bps, BPS)


def booking_amounts(hourly_rate_paisa, minutes, commission_bps):
    """Return (price, commission). The student receives price - commission."""
    price = _ceil_div(hourly_rate_paisa * minutes, 60)
    return price, price * commission_bps // BPS


def shift_wage(hourly_pay_paisa, minutes):
    return _ceil_div(hourly_pay_paisa * minutes, 60)


def shift_commission(wages_paisa, commission_bps):
    """Commission is charged on top, so a business always funds full wages."""
    return wages_paisa * commission_bps // BPS
