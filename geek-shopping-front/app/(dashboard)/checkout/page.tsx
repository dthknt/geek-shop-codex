import type { Metadata } from 'next';
import Checkout from '@/components/feature/Checkout';

export const metadata: Metadata = { title: 'Checkout | Geek Shopping' };

export default function CheckoutPage() {
  return <Checkout />;
}
