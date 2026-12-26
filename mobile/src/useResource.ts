import { useEffect, useState } from 'react';
import type { FinanceApi } from './api';
import { errorMessage } from './ui';

export function useResource<T>(
  api: FinanceApi,
  path: string | null,
  revision = 0,
) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!path) return;
    let active = true;
    api
      .get<T>(path)
      .then((data) => {
        if (active) setResult({ path, data });
      })
      .catch((error: unknown) => {
        if (active) setResult({ path, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [api, path, version, revision]);
  return {
    data: result?.path === path ? result?.data : undefined,
    error: (result?.path === path ? result?.error : undefined) ?? '',
    reload: () => setVersion((current) => current + 1),
  };
}
