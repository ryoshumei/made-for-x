import { IdCard, Mail, Package, Stamp, type LucideProps } from 'lucide-react';
import type { ToolEntry } from './tools';

const ICONS = { mail: Mail, visa: Stamp, shipping: Package, card: IdCard } as const;

export default function ToolIcon({ name, ...props }: { name: ToolEntry['icon'] } & LucideProps) {
  const Icon = ICONS[name];
  return <Icon strokeWidth={2} aria-hidden="true" {...props} />;
}
