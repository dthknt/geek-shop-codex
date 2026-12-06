import type { Metadata } from 'next';
import Contact from '@/components/feature/Contact';

export const metadata: Metadata = { title: 'Contato | Geek Shopping' };

export default function ContactPage() {
  return <Contact />;
}
