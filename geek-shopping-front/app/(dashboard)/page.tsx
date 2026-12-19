/* Abre a Home e habilita o acesso ao cadastro durante o desenvolvimento. */
import Home from '@/components/feature/Home';

export default function HomePage() {
  return <Home showProductRegistration={process.env.NODE_ENV === 'development'} />;
}
