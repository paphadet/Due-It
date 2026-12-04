import { cn } from '../../lib/cn';
import { dismissToast, useConfirmRequest, useToasts } from '../../lib/feedback';
import { AlertIcon, CheckIcon, XIcon } from '../icons';
import Button from './Button';
import Modal, { ModalActions } from './Modal';

/** Renders the toasts and the confirm dialog from lib/feedback. */
export default function FeedbackHost() {
  const toasts = useToasts();
  const request = useConfirmRequest();

  return (
    <>
      <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(380px,calc(100%-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white px-4 py-3 text-[13px] font-medium shadow-[0_12px_32px_rgb(15_35_70/0.16)]',
              t.tone === 'error' ? 'border-danger/30 text-danger' : 'border-line text-ink',
            )}
          >
            <span className={cn('mt-px', t.tone === 'success' ? 'text-done' : t.tone === 'error' ? 'text-danger' : 'text-primary')}>
              {t.tone === 'error' ? <AlertIcon size={18} /> : <CheckIcon size={18} />}
            </span>
            <p className="min-w-0 flex-1">{t.message}</p>
            <button type="button" onClick={() => dismissToast(t.id)} className="text-muted hover:text-ink" aria-label="Dismiss">
              <XIcon size={16} />
            </button>
          </div>
        ))}
      </div>

      <Modal open={Boolean(request)} onClose={() => request?.resolve(false)} title={request?.title ?? ''} size="sm">
        {request?.message && <p className="text-[15px] leading-relaxed text-body">{request.message}</p>}
        <ModalActions className="mt-6">
          <Button variant={request?.danger ? 'destructive' : 'primary'} onClick={() => request?.resolve(true)}>
            {request?.confirmLabel ?? 'Confirm'}
          </Button>
          <Button variant="outline" onClick={() => request?.resolve(false)}>
            Cancel
          </Button>
        </ModalActions>
      </Modal>
    </>
  );
}
