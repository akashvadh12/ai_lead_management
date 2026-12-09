import { ThemeProvider } from '@/app/theme';
import { AppRouter } from '@/app/router';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider } from '@/features/auth/AuthContext';
import { OrgProvider } from '@/features/organizations/OrgContext';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <OrgProvider>
            <AppRouter />
          </OrgProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
