import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type PropsWithChildren, useState } from 'react';
import { SelectionContext, useSelection } from './selection';

type Props = PropsWithChildren<{ clock?: () => number }>;
function Selection({ children, clock = Date.now }: Props) {
  const selection = useSelection(clock);
  return <SelectionContext.Provider value={selection}>{children}</SelectionContext.Provider>;
}
export function AppProviders(props: Props) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: Infinity,
            gcTime: 120000,
            refetchOnWindowFocus: false
          }
        }
      })
  );
  return (
    <QueryClientProvider client={client}>
      <Selection {...props} />
    </QueryClientProvider>
  );
}
