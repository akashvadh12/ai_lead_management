import { AppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { OrgProvider } from '@/features/organizations/OrgContext';

export function App() {
  return (
    <AuthProvider>
      <OrgProvider>
        <AppRouter />
      </OrgProvider>
    </AuthProvider>
  );
}

export default App;
