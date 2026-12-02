import { useCallback, useEffect, useState } from 'react';
import { api, errorText } from './api';
import { useT } from './prefs';

/**
 * Tải dữ liệu GET: { data, error, loading, reload, setData }.
 * - Đổi url / params / key (vd. đổi thị trường) -> data về null tới khi có kết quả mới (không lẫn số liệu thị trường khác).
 * - reload() -> giữ dữ liệu cũ trên màn hình trong lúc tải lại.
 */
export function useApi(url, params, key = '') {
  const t = useT();
  const paramsKey = JSON.stringify(params || {});
  const baseKey = `${url}|${paramsKey}|${key}`;
  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ baseKey: null, doneKey: null, data: null, error: '' });
  const requestKey = `${baseKey}|${tick}`;

  useEffect(() => {
    if (!url) return undefined;
    let alive = true;
    api.get(url, { params: JSON.parse(paramsKey) })
      .then((res) => { if (alive) setState({ baseKey, doneKey: requestKey, data: res.data, error: '' }); })
      .catch((err) => {
        if (!alive || err.sessionExpired) return;
        setState((s) => ({ ...s, doneKey: requestKey, error: errorText(err, t) }));
      });
    return () => { alive = false; };
  }, [url, paramsKey, baseKey, requestKey, t]);

  const reload = useCallback(() => setTick((x) => x + 1), []);
  const setData = useCallback((updater) => setState((s) => ({
    ...s, data: typeof updater === 'function' ? updater(s.data) : updater,
  })), []);

  const sameBase = state.baseKey === baseKey;
  return {
    data: sameBase ? state.data : null,
    error: state.doneKey === requestKey ? state.error : '',
    loading: state.doneKey !== requestKey,
    reload,
    setData,
  };
}
