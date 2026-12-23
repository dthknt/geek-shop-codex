/* Valida o envio, a confirmação e os erros visíveis do formulário de cadastro. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct } from '@/app/core/api/catalog';
import { ApiError } from '@/app/core/api/httpClient';
import type { Product } from '@/app/core/models/product';
import ProductRegistration from '../ProductRegistration';

vi.mock('@/app/core/api/catalog');

const created = { id: 7, name: 'Caneca geek', description: 'Caneca de cerâmica', price: 49.9 };
const NativeFormData = FormData;

class FormDataWithSelectedFile extends NativeFormData {
  constructor(form?: HTMLFormElement) {
    super(form);
    const input = form?.elements.namedItem('image');
    const selected = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
    // O JSDOM não transfere os arquivos simulados por fireEvent ao FormData do formulário.
    if (selected) this.set('image', selected);
  }
}

function renderRegistration() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ProductRegistration />
    </QueryClientProvider>,
  );
  return queryClient;
}

function submitRegistration(image?: File) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Nome' }), { target: { value: created.name } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Descrição' }), { target: { value: created.description } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Preço (R$)' }), { target: { value: '49,90' } });
  const input = screen.getByLabelText<HTMLInputElement>('Imagem');
  if (image) fireEvent.change(input, { target: { files: [image] } });
  if (!input.form) throw new Error('Campo de imagem sem formulário associado.');
  // A validação nativa do JSDOM não enxerga o arquivo atribuído por fireEvent.
  fireEvent.submit(input.form);
}

beforeEach(() => {
  vi.mocked(createProduct).mockReset();
  vi.stubGlobal('FormData', FormDataWithSelectedFile);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProductRegistration', () => {
  it('shows progress, confirms creation and invalidates the recent and legacy queries', async () => {
    const request = Promise.withResolvers<Product>();
    vi.mocked(createProduct).mockReturnValueOnce(request.promise);
    const queryClient = renderRegistration();
    queryClient.setQueryData(['products', 'recent'], []);
    queryClient.setQueryData(['products'], []);
    const image = new File(['foto'], 'caneca.png', { type: 'image/png' });

    submitRegistration(image);

    expect(await screen.findByRole('button', { name: 'Cadastrando…' })).toBeDisabled();
    expect(createProduct).toHaveBeenCalledTimes(1);
    expect(vi.mocked(createProduct).mock.calls[0][0]).toEqual({
      name: created.name,
      description: created.description,
      price: '49,90',
      image,
    });
    request.resolve(created);

    expect(await screen.findByRole('status')).toHaveTextContent('Produto Caneca geek cadastrado com sucesso.');
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Cadastrar produto' })).toBeEnabled();
    expect(queryClient.getQueryState(['products', 'recent'])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['products'])?.isInvalidated).toBe(true);
  });

  it('associates API validation messages with their fields and preserves the entered data', async () => {
    vi.mocked(createProduct).mockRejectedValueOnce(
      new ApiError('Falha na validação da imagem', 400, {
        image: 'Envie uma imagem válida no formato JPEG, PNG ou WebP.',
      }),
    );
    renderRegistration();

    submitRegistration(new File(['dados inválidos'], 'caneca.png', { type: 'image/png' }));

    expect(await screen.findByText('Falha na validação da imagem')).toBeVisible();
    expect(screen.getByLabelText('Imagem')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Imagem')).toHaveAccessibleDescription(/Envie uma imagem válida/);
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue(created.name);
    expect(screen.getByRole('button', { name: 'Cadastrar produto' })).toBeEnabled();
  });

  it('requires an image and prevents submission when none is selected', () => {
    renderRegistration();
    const image = screen.getByLabelText<HTMLInputElement>('Imagem');
    expect(image).toBeRequired();
    expect(image.validity.valueMissing).toBe(true);

    submitRegistration();

    expect(screen.getByRole('alert')).toHaveTextContent('Selecione uma imagem para o produto.');
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('shows a field error and leaves the form available when an image exceeds 5 MB', () => {
    renderRegistration();

    submitRegistration(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' }));

    expect(screen.getByRole('alert')).toHaveTextContent('A imagem deve ter no máximo 5 MB.');
    expect(screen.getByLabelText('Imagem')).toHaveAccessibleDescription(/A imagem deve ter no máximo 5 MB/);
    expect(createProduct).not.toHaveBeenCalled();
  });
});
