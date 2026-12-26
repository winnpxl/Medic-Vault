// File transfer and JSON requests both carry the HTTP status back to the chart.
export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function accessLost(error: unknown) {
  return error instanceof RequestError && [401, 403, 404].includes(error.status);
}
