import { ProjectDetailPage } from '@/features/briefly/ProjectDetailPage';

export default async function ProjectDetailRoute({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <ProjectDetailPage projectId={projectId} />;
}
