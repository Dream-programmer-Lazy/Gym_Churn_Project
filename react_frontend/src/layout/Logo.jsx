/** Logo chữ + dấu nhịp tim đơn giản (không dùng hình ảnh). markOnly: chỉ ô vuông, không có chữ. */
export default function Logo({ size = 22, markOnly = false }) {
  const mark = (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="7" fill="var(--accent)" />
      <path d="M8 20.5h4l2.5-7 3 11 2.5-8h4" fill="none" stroke="var(--on-accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (markOnly) return mark;
  return (
    <span className="inline-flex items-center gap-2">
      {mark}
      <span className="text-[15px] font-bold tracking-tight text-foreground">Power Gym<span className="text-muted">.AI</span></span>
    </span>
  );
}
