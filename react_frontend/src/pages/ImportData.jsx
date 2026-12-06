import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Upload, X } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import { fmtInt } from '../lib/format';
import { downloadTemplate, PLANS, TEMPLATE } from '../lib/member';
import { Button, Card, Dialog, ErrorState, IconButton, KpiTile, PageHeader } from '../ui';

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
    [tpl.header[8], t('importPage.hAddOn')],
  ];

  return (
    <div className="stack">
      <PageHeader title={t('nav.import')} description={t('importPage.lead')} />

      {result && (
        <Card title={t('importPage.resultTitle')}
          actions={<><Button size="sm" onClick={() => setResult(null)}>{t('importPage.again')}</Button><Link to="/app/members" className="btn btn-primary btn-sm">{t('importPage.goMembers')}</Link></>}>
          {result.message && <p style={{ marginBottom: 16 }}>{result.message}</p>}
          <div className="kpi-row">
            <KpiTile label={t('importPage.created')} value={fmtInt(result.created || 0, lang)} />
            <KpiTile label={t('importPage.updated')} value={fmtInt(result.updated || 0, lang)} />
            <KpiTile label={t('importPage.skipped')} value={fmtInt(result.skipped || 0, lang)} />
            <KpiTile label={t('importPage.failed')} value={fmtInt(result.failed || 0, lang)} tone={result.failed ? 'high' : undefined} />
          </div>
          {result.rowErrors?.length > 0 && (
            <>
              <div className="section-label" style={{ marginTop: 20 }}>{t('importPage.errorsTitle')}</div>
              <div className="card" style={{ maxHeight: 320, overflow: 'auto' }}>
                <table className="table">
                  <thead><tr><th className="is-num">{t('importPage.colLine')}</th><th>{t('field.fullName')}</th><th>{t('importPage.colError')}</th></tr></thead>
                  <tbody>
                    {result.rowErrors.map((r) => (
                      <tr key={`${r.line}-${r.fullName}`}><td className="is-num num">{r.line}</td><td>{r.fullName || '–'}</td><td className="muted">{r.message}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      )}

      <div className="grid-2">
        <Card title={<><span className="step-num">1</span>{t('importPage.step1')}</>} description={t('importPage.step1Text')}
          actions={<Button size="sm" icon={Download} onClick={() => downloadTemplate(market)}>{t('importPage.template', { m })}</Button>}
          padded={false}>
          <table className="table">
            <thead><tr><th>{t('importPage.colName')}</th><th>{t('importPage.colMeaning')}</th></tr></thead>
            <tbody>
              {guide.map(([col, meaning]) => (
                <tr key={col}><td style={{ whiteSpace: 'nowrap', fontWeight: 500 }}>{col}</td><td className="muted">{meaning}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={<><span className="step-num">2</span>{t('importPage.step2')}</>} description={t('importPage.step2Text', { m })}>
          <div className="stack" style={{ gap: 16 }}>
            {error && <ErrorState message={error} />}
            <div
              className={`dropzone${over ? ' is-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
            >
              <Upload size={20} aria-hidden />
              <div className="dropzone-title">{t('importPage.drop')}</div>
              <div className="field-hint">{t('importPage.dropOr')}</div>
              <Button size="sm" onClick={() => inputRef.current?.click()}>{t('importPage.browse')}</Button>
              <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              <div className="field-hint">{t('importPage.fileLimit')}</div>
            </div>
            {file && (
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="file-chip">
                  <FileText size={14} aria-hidden /> {file.name} <span className="subtle num">{fmtInt(file.size / 1024, lang)} KB</span>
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
          <ul className="muted" style={{ paddingLeft: 18, maxHeight: 220, overflow: 'auto', fontSize: 13 }}>
            {(dup.duplicates || []).map((n) => <li key={n}>{n}</li>)}
          </ul>
        </Dialog>
      )}
    </div>
  );
}
