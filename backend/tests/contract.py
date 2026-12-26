"""Checks every successful response in the test suite against the OpenAPI schema."""

import json
import re
from functools import cache

from drf_spectacular.generators import SchemaGenerator
from jsonschema import Draft202012Validator
from rest_framework.utils.encoders import JSONEncoder


def _convert(node):
    """Translate OpenAPI 3.0 `nullable` into JSON Schema."""
    if isinstance(node, list):
        return [_convert(item) for item in node]
    if not isinstance(node, dict):
        return node
    out = {key: _convert(value) for key, value in node.items() if key != "nullable"}
    return {"anyOf": [out, {"type": "null"}]} if node.get("nullable") is True else out


@cache
def _operations():
    schema = json.loads(json.dumps(SchemaGenerator().get_schema(request=None, public=True)))
    routes = []
    for path, item in schema["paths"].items():
        pattern = re.compile(re.sub(r"{[^}]+}", "[^/]+", path) + "$")
        routes.append((path.count("{"), pattern, item))
    routes.sort(key=lambda route: route[0])
    return routes, _convert(schema["components"])


def assert_matches_schema(method, path, response):
    routes, components = _operations()
    path = path.split("?")[0]
    item = next((item for _, pattern, item in routes if pattern.match(path)), None)
    if item is None or method not in item:
        return
    documented = item[method]["responses"]
    code = str(response.status_code)
    assert code in documented, f"{method} {path}: {code} is not in the schema"
    content = documented[code].get("content", {}).get("application/json")
    if content is None:
        return
    body = json.loads(json.dumps(response.data, cls=JSONEncoder))
    schema = {**_convert(content["schema"]), "components": components}
    errors = [
        f"{list(error.absolute_path)}: {error.message}"
        for error in Draft202012Validator(schema).iter_errors(body)
    ]
    assert not errors, f"{method} {path}: {errors[:3]}"
