"""Adds the shared error envelope to every operation in the OpenAPI schema."""

ERROR_SCHEMA = {
    "type": "object",
    "required": ["error"],
    "properties": {
        "error": {
            "type": "object",
            "required": ["code", "message", "fields"],
            "properties": {
                "code": {"type": "string"},
                "message": {"type": "string"},
                "fields": {"type": "object", "additionalProperties": {}},
            },
        }
    },
}
METHODS = {"get", "post", "patch", "put", "delete"}


def _codes(path, method, operation):
    codes = {"429": "Too many requests"}
    if operation.get("requestBody") or operation.get("parameters"):
        codes["400"] = "Invalid input"
    if operation.get("security") and {} not in operation["security"]:
        codes |= {"401": "Signed out", "403": "Wrong role"}
    elif "/auth/" in path:
        codes |= {"401": "Sign-in failed", "403": "Origin not allowed"}
    if "{" in path or (operation.get("requestBody") and "/auth/" not in path):
        codes["404"] = "Not found, or not yours"
    if method != "get" and "/auth/" not in path:
        codes["409"] = "A business rule forbids this right now"
    return codes


def add_error_responses(result, generator, request, public):
    result["components"].setdefault("schemas", {})["Error"] = ERROR_SCHEMA
    content = {"application/json": {"schema": {"$ref": "#/components/schemas/Error"}}}
    for path, item in result["paths"].items():
        for method in METHODS & item.keys():
            operation = item[method]
            for code, description in sorted(_codes(path, method, operation).items()):
                operation["responses"].setdefault(
                    code, {"description": description, "content": content}
                )
    return result
