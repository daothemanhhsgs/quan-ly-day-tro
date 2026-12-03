import { Card } from 'antd';

export default function PortalPage({ title, description, icon, children }) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex items-start gap-4">
          {icon && (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-xl text-blue-700">
              {icon}
            </div>
          )}
          <div>
            <h1 className="mb-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              {title}
            </h1>
            <p className="m-0 text-slate-500">{description}</p>
          </div>
        </header>
        <Card className="rounded-2xl border-0 shadow-sm">{children}</Card>
      </div>
    </main>
  );
}
