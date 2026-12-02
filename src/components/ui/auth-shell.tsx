export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="container-x grid min-h-[70vh] place-items-center py-16">
      <div className="w-full max-w-md">
        <h1 className="text-d-2">{title}</h1>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
