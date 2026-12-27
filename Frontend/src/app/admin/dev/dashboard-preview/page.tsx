import { notFound } from 'next/navigation';
import { DashboardDevPreviewClient } from './DashboardDevPreviewClient';

export default function DashboardDevPreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <DashboardDevPreviewClient />;
}
