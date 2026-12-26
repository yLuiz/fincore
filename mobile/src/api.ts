import { Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { getItemAsync, setItemAsync, deleteItemAsync } from 'expo-secure-store';

const sessionKey = 'fincore.session';
const baseUrl = (
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000')
).replace(/\/+$/, '');

export const sessionStorage = {
  get: () => getItemAsync(sessionKey),
  save: (token: string) => setItemAsync(sessionKey, token),
  clear: () => deleteItemAsync(sessionKey),
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  options: {
    token?: string;
    method?: 'GET' | 'POST' | 'PATCH';
    body?: object;
    key?: string;
  } = {},
): Promise<T> {
  if (!__DEV__ && !baseUrl.startsWith('https://')) {
    throw new ApiError(
      0,
      'Configure uma URL HTTPS para a API nesta versão do app.',
    );
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.key) headers['Idempotency-Key'] = options.key;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timeZone) headers['X-Time-Zone'] = timeZone;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(baseUrl + path, {
      method: options.method,
      headers,
      signal: controller.signal,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (response.status === 204) return undefined as T;
    const payload = (await response.json()) as { message?: string | string[] };
    if (!response.ok) {
      const message = Array.isArray(payload.message)
        ? payload.message.join(' ')
        : payload.message;
      throw new ApiError(
        response.status,
        message ?? 'Não foi possível concluir a operação.',
      );
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      0,
      'Não foi possível obter resposta da API. Confira a conexão e tente novamente.',
    );
  } finally {
    clearTimeout(timeout);
  }
}

export type FinanceApi = {
  get: <T>(path: string) => Promise<T>;
  write: <T>(
    path: string,
    method: 'POST' | 'PATCH',
    body: object,
  ) => Promise<T>;
};

export function financeApi(
  token: string,
  onSessionExpired: () => void,
): FinanceApi {
  const pending = new Map<string, string>();
  async function authenticated<T>(
    path: string,
    options: Parameters<typeof request>[1] = {},
  ) {
    try {
      return await request<T>('/finance' + path, { ...options, token });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onSessionExpired();
      throw error;
    }
  }
  return {
    get: <T>(path: string) => authenticated<T>(path),
    async write<T>(
      path: string,
      method: 'POST' | 'PATCH',
      body: object,
    ): Promise<T> {
      const signature = JSON.stringify([path, method, body]);
      const key = pending.get(signature) ?? randomUUID();
      pending.set(signature, key);
      try {
        const result = await authenticated<T>(path, { method, body, key });
        pending.delete(signature);
        return result;
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        )
          pending.delete(signature);
        throw error;
      }
    },
  };
}
