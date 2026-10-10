'use client';

import { useCallback, useMemo, useState } from 'react';
import { PrefsProvider } from '@/lib/prefs';
import { StoreProvider } from '@/lib/store';
import { UIContext } from '@/lib/ui';
import { ToastProvider } from './Toast';
import TransactionModal from './TransactionModal';
import ConfirmDialog from './ui/ConfirmDialog';

function UIProvider({ children }) {
  const [txModal, setTxModal] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const openTransaction = useCallback((opts = {}) => setTxModal({ ...opts, key: Date.now() }), []);
  const closeTransaction = useCallback(() => setTxModal(null), []);
  const confirm = useCallback((opts) => new Promise((resolve) => setConfirmState({ ...opts, resolve })), []);

  const value = useMemo(() => ({ openTransaction, closeTransaction, confirm }), [openTransaction, closeTransaction, confirm]);

  return (
    <UIContext.Provider value={value}>
      {children}
      {txModal && <TransactionModal key={txModal.key} tx={txModal.tx} initial={txModal.initial} onClose={closeTransaction} />}
      <ConfirmDialog
        state={confirmState}
        onResult={(result) => {
          confirmState?.resolve(result);
          setConfirmState(null);
        }}
      />
    </UIContext.Provider>
  );
}

export default function Providers({ children }) {
  return (
    <PrefsProvider>
      <ToastProvider>
        <StoreProvider>
          <UIProvider>{children}</UIProvider>
        </StoreProvider>
      </ToastProvider>
    </PrefsProvider>
  );
}
