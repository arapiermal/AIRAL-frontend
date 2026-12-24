import { RouterProvider } from 'react-router-dom';
import { router } from '@/app/router';
import { AppProviders } from '@/app/providers';
import { ThemeProvider } from '@/shared/hooks/ThemeProvider';

export const App = () => (
  <ThemeProvider>
    <AppProviders>
      <RouterProvider router={router} future={{ v7_startTransition: true }} />
    </AppProviders>
  </ThemeProvider>
);
