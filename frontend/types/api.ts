/** Error body returned by the backend for failed requests. */
export interface ApiErrorBody {
  statusCode: number;
  error?: string;
  message: string;
  code?: string;
  details?: unknown;
}

export interface Envelope<T> {
  data: T;
}

export interface HealthStatus {
  status: "ok";
  database: "up";
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
