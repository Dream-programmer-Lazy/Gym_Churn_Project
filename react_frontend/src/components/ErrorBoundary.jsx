import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { usePrefs } from '@/lib/prefs';
import { Button } from '@/ui';

function Fallback({ onReset }) {
  const { t } = usePrefs();
  return (
    <div className="grid min-h-[60vh] place-items-center p-6">
      <div className="flex max-w-md flex-col items-center gap-3 text-center">
        <div className="grid size-12 place-items-center rounded-xl bg-high-soft text-high-text"><AlertTriangle size={22} aria-hidden /></div>
        <h1 className="text-lg font-semibold">{t('errorPage.title')}</h1>
        <p className="text-sm text-muted">{t('errorPage.text')}</p>
        <div className="mt-2 flex gap-2">
          <Button variant="primary" icon={RotateCcw} onClick={() => window.location.reload()}>{t('errorPage.reload')}</Button>
          <Button onClick={onReset}>{t('errorPage.back')}</Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Bắt lỗi khi vẽ giao diện: thay vì cả trang trắng, hiện thông báo dễ hiểu và nút tải lại.
 * resetKey đổi (vd. đổi trang) thì tự xóa lỗi.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, key: props.resetKey };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error, info) {
    console.error('Lỗi giao diện:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) return <Fallback onReset={() => { this.setState({ error: null }); window.history.back(); }} />;
    return this.props.children;
  }
}
