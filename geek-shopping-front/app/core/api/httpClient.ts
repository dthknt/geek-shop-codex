import axios from 'axios';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const api = axios.create({ baseURL: '/api', timeout: 10000 });

api.interceptors.request.use((config) => {
  config.headers.set('Accept', 'application/json', false);
  return config;
});

api.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isCancel(error) || !axios.isAxiosError(error)) throw error;
  if (!error.response) throw new ApiError('Não foi possível conectar à API.');

  const { status, data } = error.response;
  if (status >= 500) throw new ApiError('O servidor não conseguiu concluir a solicitação.', status);

  const message = [data?.message, data?.detail].find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  );
  throw new ApiError(message ?? 'Não foi possível concluir a solicitação.', status);
});
