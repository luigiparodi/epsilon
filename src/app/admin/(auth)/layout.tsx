import type { ReactNode } from 'react';

export default function AuthAdminLayout({ children }: { children: ReactNode }) {
  return <div className="admin-theme flex min-h-dvh flex-col">{children}</div>;
}
