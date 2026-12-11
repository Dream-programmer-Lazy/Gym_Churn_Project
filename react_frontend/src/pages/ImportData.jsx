import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Upload, X } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import { fmtInt } from '../lib/format';
import { downloadTemplate, PLANS, TEMPLATE } from '../lib/member';
import { buttonVariants } from '../components/ui/button';
import { cn } from '../lib/utils';
import {
  Button, Card, Dialog, ErrorState, IconButton, KpiRow, KpiTile, PageHeader, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../ui';

/** Tiêu đề bước có số thứ tự tròn */
function StepTitle({ n, children }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="tabular grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{n}</span>
      {children}
    </span>
  );
}

const MAX_BYTES = 4 * 1024 * 1024; // khớp giới hạn ở node_backend/routes/customer.js

export default function ImportData() {
  const { t, lang, market } = usePrefs();
  const m = t(`market.${market}`);
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState(null);
  const [result, setResult] = useState(null);

  const pick = (f) => {
    setError('');
    setResult(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setError(t('importPage.notCsv')); return; }
    if (f.size > MAX_BYTES) { setError(t('importPage.tooBig')); return; }
    setFile(f);
  };

  const upload = async (onDuplicate) => {
    setBusy(true);
    setError('');
    const form = new FormData();
    form.append('file', file);
    form.append('region', market);
    if (onDuplicate) form.append('onDuplicate', onDuplicate);
    try {
      const res = await api.post('/customers/upload-csv', form);
      setResult(res.data);
      setDup(null);
      setFile(null);
    } catch (err) {
      if (err.sessionExpired) return;
      const data = err.response?.data;
      if (err.response?.status === 409 && data?.needsDecision) setDup(data);
      else if (err.response?.status === 422 && data?.rowErrors) setResult(data);
      else setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  const tpl = TEMPLATE[market];
  const guide = [
    [tpl.header[0], t('importPage.hName')],
    [tpl.header[1], t('importPage.hPhone')],
    [tpl.header[2], t('importPage.hAge')],
    [tpl.header[3], t('importPage.hPlan', { p: PLANS[market].join(', ') })],
    [tpl.header[4], t('importPage.hLeft')],
    [tpl.header[5], t('importPage.hLifetime')],
    [tpl.header[6], t('importPage.hFreqTotal')],
    [tpl.header[7], t('importPage.hFreqNow')],
    [tpl.header[8], t('importPage.hGroup')],
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader className="mb-1" title={t('nav.import')} description={t('importPage.lead')} />

      {result && (
        <Card title={t('importPage.resultTitle')}
          actions={(
            <>
              <Button size="sm" onClick={() => setResult(null)}>{t('importPage.again')}</Button>
              <Link to="/app/members" className={buttonVariants({ variant: 'primary', size: 'sm' })}>{t('importPage.goMembers')}</Link>
            </>
          )}>
          {result.message && <p className="mb-4 text-sm">{result.message}</p>}
          <KpiRow cols={4} className="shadow-none">
            <KpiTile label={t('importPage.created')} value={fmtInt(result.created || 0, lang)} tone="healthy" />
            <KpiTile label={t('importPage.updated')} value={fmtInt(result.updated || 0, lang)} />
            <KpiTile label={t('importPage.skipped')} value={fmtInt(result.skipped || 0, lang)} />
            <KpiTile label={t('importPage.failed')} value={fmtInt(result.failed || 0, lang)} tone={result.failed ? 'high' : undefined} />
          </KpiRow>
          {result.rowErrors?.length > 0 && (
            <>
              <div className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wider text-subtle">{t('importPage.errorsTitle')}</div>
              <div className="max-h-80 overflow-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-20 text-right">{t('importPage.colLine')}</TableHead>
                      <TableHead>{t('field.fullName')}</TableHead>
                      <TableHead>{t('importPage.colError')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rowErrors.map((r) => (
                      <TableRow key={`${r.line}-${r.fullName}`}>
                        <TableCell className="tabular text-right">{r.line}</TableCell>
                        <TableCell className="font-medium">{r.fullName || '–'}</TableCell>
                        <TableCell className="text-high-text">{r.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </Card>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card title={<StepTitle n={1}>{t('importPage.step1')}</StepTitle>} description={t('importPage.step1Text')}
          actions={<Button size="sm" icon={Download} onClick={() => downloadTemplate(market)}>{t('importPage.template', { m })}</Button>}
          padded={false}>
          <Table>
            <TableHeader>
              <TableRow><TableHead>{t('importPage.colName')}</TableHead><TableHead>{t('importPage.colMeaning')}</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {guide.map(([col, meaning]) => (
                <TableRow key={col}>
                  <TableCell className="whitespace-nowrap"><code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-semibold">{col}</code></TableCell>
                  <TableCell className="text-muted">{meaning}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>

        <Card className="lg:sticky lg:top-20" title={<StepTitle n={2}>{t('importPage.step2')}</StepTitle>} description={t('importPage.step2Text', { m })}>
          <div className="flex flex-col gap-4">
            {error && <ErrorState message={error} />}
            <div
              className={cn(
                'flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors',
                over ? 'border-primary bg-primary-soft' : 'border-border-strong bg-surface-2 hover:border-primary/60',
              )}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
            >
              <span className="mb-1 grid size-12 place-items-center rounded-full bg-primary-soft text-primary-text"><Upload size={20} aria-hidden /></span>
              <div className="font-semibold">{t('importPage.drop')}</div>
              <div className="text-xs text-muted">{t('importPage.dropOr')}</div>
              <Button size="sm" className="mt-1" onClick={() => inputRef.current?.click()}>{t('importPage.browse')}</Button>
              <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              <div className="mt-1 text-xs text-subtle">{t('importPage.fileLimit')}</div>
            </div>
            {file && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex min-w-0 items-center gap-2 rounded-lg border border-border bg-surface-2 py-1 pl-3 pr-1 text-[13px]">
                  <FileText size={14} className="shrink-0 text-primary-text" aria-hidden />
                  <span className="truncate font-medium">{file.name}</span>
                  <span className="tabular text-subtle">{fmtInt(file.size / 1024, lang)} KB</span>
                  <IconButton icon={X} label={t('common.cancel')} size={13} onClick={() => setFile(null)} />
                </span>
                <Button variant="primary" icon={Upload} onClick={() => upload()} loading={busy}>
                  {busy ? t('importPage.submitting') : t('importPage.submit')}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>

      {dup && (
        <Dialog open onClose={() => !busy && setDup(null)} title={t('importPage.dupTitle', { n: dup.duplicateCount })} description={t('importPage.dupText')}
          footer={(
            <>
              <Button onClick={() => upload('skip')} loading={busy}>{t('importPage.dupSkip')}</Button>
              <Button variant="primary" onClick={() => upload('update')} loading={busy}>{t('importPage.dupUpdate')}</Button>
            </>
          )}>
          <ul className="max-h-56 list-disc overflow-auto pl-5 text-[13px] text-muted">
            {(dup.duplicates || []).map((n) => <li key={n}>{n}</li>)}
          </ul>
        </Dialog>
      )}
    </div>
  );
}
