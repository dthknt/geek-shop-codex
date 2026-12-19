/* Restringe a rota de cadastro de produtos ao ambiente de desenvolvimento. */
import { notFound } from 'next/navigation';
import ProductRegistration from '@/components/feature/ProductRegistration/ProductRegistration';

export default function ProductRegistrationPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <ProductRegistration />;
}
