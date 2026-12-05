import type { ReactNode } from 'react';
import { AudioWaveform } from 'lucide-react';
import { brand } from '@/config/brand';
import { Card, CardBody } from './ui/primitives';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><AudioWaveform className="size-5" /></span>
          <p className="font-semibold">{brand.name}</p>
        </div>
        <Card><CardBody className="space-y-4 pt-6"><div><h1 className="text-lg font-semibold">{title}</h1>{subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}</div>{children}</CardBody></Card>
      </div>
    </div>
  );
}
