import { createBrowserRouter, RouterProvider } from 'react-router';
import { routes } from './routes';

const router = createBrowserRouter(routes);

/** Raíz de la app: el router con las rutas de design §9 (T-010). */
export function App() {
  return <RouterProvider router={router} />;
}
