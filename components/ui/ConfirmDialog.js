'use client';

import { TriangleAlert, CircleHelp } from 'lucide-react';
import Modal from './Modal';
import { useT } from '@/lib/prefs';

export default function ConfirmDialog({ state, onResult }) {
  const t = useT();
  if (!state) return null;
  const { title, message, confirmLabel, cancelLabel, danger } = state;
  return (
    <Modal
      title={title || t('common.confirmTitle')}
      icon={danger ? TriangleAlert : CircleHelp}
      onClose={() => onResult(false)}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => onResult(false)}>
            {cancelLabel || t('common.cancel')}
          </button>
          <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => onResult(true)} data-autofocus>
            {confirmLabel || t('common.confirm')}
          </button>
        </>
      }
    >
      <p className="confirm-message">{message}</p>
    </Modal>
  );
}
