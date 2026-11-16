// An error whose message is safe to show the client. `code` is a stable machine-readable string.
export class HttpError extends Error {
  constructor(status, message, code, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
    this.expose = true
  }
}
