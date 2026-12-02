/** Logo chữ + dấu nhịp tim đơn giản (không dùng hình ảnh) */
export default function Logo({ size = 22 }) {
  return (
    <span className="logo">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="7" fill="var(--accent)" />
        <path d="M8 20.5h4l2.5-7 3 11 2.5-8h4" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="logo-text">Power Gym<span className="logo-dot">.AI</span></span>
    </span>
  );
}
