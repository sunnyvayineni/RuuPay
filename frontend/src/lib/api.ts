export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export async function api<T>(path: string, options: { method?: 'POST' | 'PUT' | 'DELETE'; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: options.method ?? (options.body ? 'POST' : 'GET'),
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError('You seem to be offline. Check your connection and try again.', 0);
  }
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;

  if (response.status === 401) {
    window.location.assign('/login');
  }
  const reason = data?.error && data.error !== 'Bad Request' ? data.error : null;
  throw new ApiError(
    reason ?? (response.status >= 500 ? 'Something is not working right now. Please try again.' : 'Please check what you entered.'),
    response.status
  );
}

/** After a clear no, the next try is a new request. Otherwise the first one may have worked. */
export const wasRefused = (error: unknown) => error instanceof ApiError && error.status === 400;

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');
