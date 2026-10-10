'use client';

import { useRef, useState } from 'react';
import { FileUp, Upload, Download, CircleCheck, TriangleAlert, FileWarning } from 'lucide-react';
import Modal from './ui/Modal';
import { useStore } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from './Toast';
import { validateImport, downloadTextFile } from '@/lib/csv';
import { allTranslations } from '@/lib/i18n';
import { uid } from '@/lib/storage';

const MAX_FILE_BYTES = 2 * 1024 * 1024;

const TEMPLATE = [
  'type,amount,title,category,date,method,note',
  'expense,35000,Обед,food,2026-10-01,card,',
  'income,4200000,Зарплата,salary,2026-10-05,transfer,Октябрь',
  'expense,18000,Такси,transport,05.10.2026,ewallet,',
].join('\r\n');

export default function CsvImportModal({ onClose }) {
  const { data, today, actions } = useStore();
  const { t } = usePrefs();
  const toast = useToast();
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const labelLookup = (id) => (id.startsWith('method:') ? allTranslations(`method.${id.slice(7)}`) : allTranslations(`cat.${id}`));

  const onFile = async (file) => {
    setError('');
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    if (file.size > MAX_FILE_BYTES) {
      setError(t('csv.errTooBig'));
      return;
    }
    if (!/\.(csv|txt)$/i.test(file.name) && !/csv|text/.test(file.type)) {
      setError(t('csv.errType'));
      return;
    }
    try {
      const text = await file.text();
      const res = validateImport(text, {
        today,
        currency: data.settings.currency,
        existingIds: data.transactions.map((x) => x.id),
        labelLookup,
        makeId: () => uid('t_'),
      });
      if (res.fatal) {
        setError(t(res.fatal, { columns: (res.missingColumns || []).join(', ') }));
        return;
      }
      setResult(res);
    } catch {
      setError(t('csv.errRead'));
    }
  };

  const confirmImport = () => {
    if (!result?.valid.length) return;
    const res = actions.importTransactions(result.valid);
    if (res.ok) {
      toast.success(t('toast.imported', { count: res.count }));
      onClose();
    }
  };

  return (
    <Modal
      title={t('csv.importTitle')}
      subtitle={t('csv.importSubtitle')}
      icon={FileUp}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost mr-auto" onClick={() => downloadTextFile('moneyflow-template.csv', TEMPLATE)}>
            <Download size={16} /> {t('csv.template')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" disabled={!result?.valid.length} onClick={confirmImport}>
            <Upload size={16} /> {t('csv.importN', { count: result?.valid.length || 0 })}
          </button>
        </>
      }
    >
      <div className="stack">
        <button
          type="button"
          className="dropzone"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onFile(e.dataTransfer.files?.[0]);
          }}
        >
          <FileUp size={26} />
          <strong>{fileName || t('csv.choose')}</strong>
          <span className="muted small">{t('csv.formatHint')}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          hidden
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <p className="muted small">{t('csv.columns')}</p>

        {error && (
          <div className="alert alert-danger">
            <FileWarning size={18} /> {error}
          </div>
        )}

        {result && (
          <div className="stack">
            <div className="csv-summary">
              <div className="csv-stat tone-income">
                <CircleCheck size={18} />
                <strong>{result.valid.length}</strong>
                <span>{t('csv.valid')}</span>
              </div>
              <div className="csv-stat tone-expense">
                <TriangleAlert size={18} />
                <strong>{result.errors.length}</strong>
                <span>{t('csv.invalid')}</span>
              </div>
              <div className="csv-stat">
                <strong>{result.duplicates}</strong>
                <span>{t('csv.duplicates')}</span>
              </div>
            </div>
            {result.warnings > 0 && <div className="alert alert-info">{t('csv.warnCategories', { count: result.warnings })}</div>}
            {result.errors.length > 0 && (
              <div className="csv-errors">
                <div className="small muted">{t('csv.errorsTitle')}</div>
                <ul>
                  {result.errors.slice(0, 12).map((e) => (
                    <li key={`${e.line}-${e.field}`}>
                      <span className="badge badge-danger">{t('csv.line', { line: e.line })}</span> {t(e.message)}
                      {e.value ? <span className="muted"> — «{String(e.value).slice(0, 40)}»</span> : null}
                    </li>
                  ))}
                </ul>
                {result.errors.length > 12 && <div className="muted small">{t('csv.moreErrors', { count: result.errors.length - 12 })}</div>}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
