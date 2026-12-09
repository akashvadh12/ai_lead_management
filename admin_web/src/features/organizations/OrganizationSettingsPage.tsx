import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrg } from './useOrg';

export function OrganizationSettingsPage() {
  const { organization } = useOrg();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Organization Settings</h1>
        <p className="text-sm text-slate-500">Active workspace configuration and metadata.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{organization?.name || 'Organization'}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-700">
          <div>
            <span className="font-medium text-slate-500">Organization ID: </span>
            <span className="font-mono">{organization?.id || '—'}</span>
          </div>
          <div>
            <span className="font-medium text-slate-500">Industry: </span>
            {organization?.industry || '—'}
          </div>
          <div>
            <span className="font-medium text-slate-500">Website: </span>
            {organization?.website || '—'}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
