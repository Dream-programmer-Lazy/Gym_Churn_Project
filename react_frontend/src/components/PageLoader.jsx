import { Loader2 } from 'lucide-react';

/** Hiện trong lúc tải phần code của một trang (React.lazy + Suspense) */
export default function PageLoader({ full = false }) {
  return (
    <div className={full ? 'grid min-h-screen place-items-center' : 'grid min-h-[50vh] place-items-center'} aria-busy="true">
      <Loader2 size={22} className="animate-spin text-subtle" aria-hidden />
    </div>
  );
}
