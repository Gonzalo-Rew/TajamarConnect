import type { ReactNode } from 'react';

interface FeaturePlaceholderProps {
  title: string;
  description: string;
  icon: ReactNode;
}

export function FeaturePlaceholder({ title, description, icon }: FeaturePlaceholderProps) {
  return (
    <section className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center space-y-3">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-300">
        {icon}
      </div>
      <h1 className="font-display text-2xl font-bold text-slate-50">{title}</h1>
      <p className="text-sm text-slate-400 max-w-xl mx-auto">{description}</p>
      <p className="font-mono-tabular text-[11px] text-slate-500">
        TODO: sustituir este stub por la implementación de la feature.
      </p>
    </section>
  );
}
