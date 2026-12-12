/**
 * BỘ COMPONENT DÙNG CHUNG CỦA APP (Tailwind CSS + shadcn/ui + Motion)
 * - Thành phần gốc kiểu shadcn/ui nằm trong src/components/ui (button, card, dialog, dropdown-menu, input, table…).
 * - Thư mục này ghép chúng thành các thành phần nghiệp vụ (mức nguy cơ, thẻ gọi, ô số liệu…).
 * Màn hình chỉ dùng các component này và class Tailwind lấy màu từ token (bg-surface, text-muted, text-high…).
 */
export { Button, IconButton, RefreshButton, ThemeToggle, MoreMenu, CopyButton } from './buttons';
export { RiskBadge, RiskScore, ScoreTicks, OutreachPill, Tag, ResultChips, CallCard } from './risk';
export { Field, Input, Select, Textarea, Segmented, Tabs, SearchBox } from './form';
export { PageHeader, Card, KpiTile, KpiRow, EmptyState, ErrorState, Skeleton, TableSkeleton, Pagination, Avatar } from './layout';
export { Dialog, ConfirmDialog, Drawer } from './overlay';
export {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableToolbar, TableFoot, SortHead, NameCell,
} from './table';
