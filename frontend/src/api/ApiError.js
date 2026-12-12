// Error with a kind so the page can tell what went wrong:
// "network", "timeout", "server", "request" or "bad-response".
export class ApiError extends Error {
  constructor(kind, message, status = null) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}
