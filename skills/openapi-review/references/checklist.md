# OpenAPI review checklist

## Structure
- Every operation has a unique `operationId` in camelCase.
- Every operation has a `summary` and at least one tag.
- Reusable schemas live in `components/schemas`, not inline.

## Requests and responses
- Every operation documents at least one success response and one error response.
- Error responses share one schema (for example `Problem`, RFC 9457).
- List endpoints document pagination parameters and the response envelope.
- Every schema property has a type, and required properties are listed.

## Security
- `securitySchemes` is defined and every non-public operation references it.
- No credentials, tokens or internal hostnames appear in examples or `servers`.

## Compatibility
- No required request property was added to an existing operation.
- No response property or enum value was removed or renamed.
- Deprecated operations use `deprecated: true` and name a replacement in the description.
