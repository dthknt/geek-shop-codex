/* Coordena as consultas da Home e a mutação de cadastro de produtos. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createProduct, listProductPage, listRecentProducts } from '@/app/core/api/catalog';
import type { ProductPage } from '@/app/core/models/catalog';

export function useRecentProducts() {
  return useQuery({
    queryKey: ['products', 'recent'],
    queryFn: ({ signal }) => listRecentProducts(signal),
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProduct,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

interface LoadedPage {
  page: ProductPage;
  receivedAt: number;
}

export function useCatalogPages() {
  const sectionRef = useRef<HTMLElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [loaded, setLoaded] = useState<LoadedPage>();
  const [failedPage, setFailedPage] = useState<number>();
  const [isLoading, setLoading] = useState(false);

  const loadPage = useCallback(async (page: number) => {
    if (requestRef.current) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setFailedPage(undefined);
    try {
      const result = await listProductPage(page, controller.signal);
      if (!controller.signal.aborted) {
        setLoaded({ page: result, receivedAt: Date.now() });
      }
    } catch {
      if (!controller.signal.aborted) {
        setFailedPage(page);
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let started = false;
    const observer = new IntersectionObserver((entries) => {
      if (!started && entries.some((entry) => entry.isIntersecting)) {
        started = true;
        observer.disconnect();
        void loadPage(0);
      }
    });

    observer.observe(section);
    return () => {
      started = true;
      observer.disconnect();
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [loadPage]);

  return { sectionRef, loaded, failedPage, isLoading, loadPage };
}
