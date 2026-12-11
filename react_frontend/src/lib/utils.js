import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Ghép class Tailwind, class sau ghi đè class trước cùng loại (quy ước shadcn/ui) */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
