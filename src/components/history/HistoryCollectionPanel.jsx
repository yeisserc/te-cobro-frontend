import { useState } from 'react'
import { createPortal } from 'react-dom'
import { API_URL } from '../../lib/constants'
import {
  canMarkInstallmentPaid,
  formatCollectionDay,
  formatDateTime,
  isManualPayment,
  money,
  sendStatus,
} from '../../lib/format'
import { PaymentStatus } from '../clients/PaymentStatus'
import { WhatsappDeliveryStatus } from '../whatsapp/WhatsappDeliveryStatus'
import { ConfirmDialog } from '../ui/ConfirmDialog'

function paymentScreenshotSrc(paymentId) {
  const base = String(API_URL || '').replace(/\/$/, '')
  return `${base}/payments/${paymentId}/screenshot`
}

function sendScreenshots(send) {
  return (send.payments ?? [])
    .map((payment) => ({
      id: payment.id,
      src: payment.screenshotUrl ? paymentScreenshotSrc(payment.id) : null,
      alt: `Comprobante de la cuota ${send.installmentNumber}`,
    }))
    .filter((item) => item.src)
}

function ScreenshotThumb({ src, alt, onOpen }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return <span className="screenshot-empty">No se pudo cargar</span>
  }

  return (
    <button type="button" className="screenshot-thumb" onClick={() => onOpen({ src, alt })}>
      <img src={src} alt={alt} onError={() => setFailed(true)} />
    </button>
  )
}

function ScreenshotList({ send, onOpen }) {
  const screenshots = sendScreenshots(send)

  if (screenshots.length === 0) {
    return <span className="screenshot-empty">Sin comprobante</span>
  }

  return (
    <div className="screenshot-list">
      {screenshots.map((screenshot) => (
        <ScreenshotThumb key={screenshot.id} src={screenshot.src} alt={screenshot.alt} onOpen={onOpen} />
      ))}
    </div>
  )
}

export function applyWhatsappStatus(history, update) {
  if (!history?.collections) return history

  let changed = false
  const collections = history.collections.map((collection) => {
    if (collection.id !== update.collectionId) return collection

    const sends = collection.sends.map((send) => {
      if (send.id !== update.collectionSendId) return send
      changed = true
      return {
        ...send,
        whatsappStatus: update.whatsappStatus,
        whatsappStatusAt: update.whatsappStatusAt,
        whatsappError: update.whatsappError,
      }
    })

    return changed ? { ...collection, sends } : collection
  })

  return changed ? { ...history, collections } : history
}

function SendCards({ collection, onOpenScreenshot }) {
  return (
    <div className="mobile-list">
      {collection.sends.map((send) => {
        const latestPayment = send.payments?.[0]
        return (
          <article key={send.id} className="data-card">
            <div className="data-card-header">
              <div className="data-card-title">
                <h3>Cuota {send.installmentNumber}</h3>
                <p className="data-card-concept">{formatDateTime(send.sentAt)}</p>
              </div>
              <PaymentStatus status={sendStatus(send)} manual={isManualPayment(latestPayment)} />
            </div>
            <dl className="data-card-fields data-card-fields-grid">
              <div>
                <dt>Monto USD</dt>
                <dd>{money.format(send.amountUsd)}</dd>
              </div>
              <div>
                <dt>Monto Bs</dt>
                <dd>{Number(send.amountBs).toFixed(2)}</dd>
              </div>
              <div>
                <dt>Referencia</dt>
                <dd>{latestPayment?.referenceNumber || '-'}</dd>
              </div>
              <div>
                <dt>Pago</dt>
                <dd>
                  {latestPayment
                    ? `${money.format(latestPayment.amount)} · ${formatDateTime(latestPayment.createdAt)}`
                    : 'Sin pago registrado'}
                </dd>
              </div>
              <div className="history-proof">
                <dt>Comprobante</dt>
                <dd>
                  <ScreenshotList send={send} onOpen={onOpenScreenshot} />
                </dd>
              </div>
              <div className="history-whatsapp">
                <WhatsappDeliveryStatus
                  status={send.whatsappStatus}
                  error={send.whatsappError}
                  sentAt={send.sentAt}
                />
              </div>
            </dl>
          </article>
        )
      })}
    </div>
  )
}

function SendTable({ collection, onOpenScreenshot }) {
  return (
    <div className="table-wrap desktop-only">
      <table>
        <thead>
          <tr>
            <th>Cuota</th>
            <th>Enviado</th>
            <th>Monto USD</th>
            <th>Monto Bs</th>
            <th>Estado</th>
            <th>Referencia</th>
            <th>Pago</th>
            <th>Comprobante</th>
            <th>WhatsApp</th>
          </tr>
        </thead>
        <tbody>
          {collection.sends.map((send) => {
            const latestPayment = send.payments?.[0]
            return (
              <tr key={send.id}>
                <td>{send.installmentNumber}</td>
                <td>{formatDateTime(send.sentAt)}</td>
                <td>{money.format(send.amountUsd)}</td>
                <td>{Number(send.amountBs).toFixed(2)}</td>
                <td>
                  <PaymentStatus status={sendStatus(send)} manual={isManualPayment(latestPayment)} />
                </td>
                <td>{latestPayment?.referenceNumber || '-'}</td>
                <td>
                  {latestPayment
                    ? `${money.format(latestPayment.amount)} · ${formatDateTime(latestPayment.createdAt)}`
                    : 'Sin pago'}
                </td>
                <td className="screenshot-cell">
                  <ScreenshotList send={send} onOpen={onOpenScreenshot} />
                </td>
                <td>
                  <WhatsappDeliveryStatus
                    status={send.whatsappStatus}
                    error={send.whatsappError}
                    sentAt={send.sentAt}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function HistoryCollectionPanel({ collection, onMarkPaid, onOpenScreenshot }) {
  return (
    <section className="panel history-collection">
      <div className="panel-head history-collection-head">
        <div>
          <h2>{collection.concept}</h2>
          <p>
            {collection.frequency}
            {collection.collectionDay
              ? collection.collectionDay.trim().toLowerCase() === 'ultimo'
                ? ' · Último del mes'
                : ` · Día ${formatCollectionDay(collection.collectionDay)}`
              : ''}
          </p>
        </div>
        {canMarkInstallmentPaid(collection) ? (
          <button type="button" className="table-btn quiet history-mark-paid" onClick={() => onMarkPaid(collection)}>
            Marcar cuota {collection.currentInstallment} como pagada
          </button>
        ) : null}
      </div>
      <dl className="data-card-fields data-card-fields-grid history-summary">
        <div>
          <dt>Deuda total</dt>
          <dd>{money.format(collection.totalDebt)}</dd>
        </div>
        <div>
          <dt>Deuda actual</dt>
          <dd className="accent-value">{money.format(collection.currentDebt)}</dd>
        </div>
        <div>
          <dt>Cuotas Pagadas</dt>
          <dd>
            {collection.currentInstallment - 1} / {collection.installments}
          </dd>
        </div>
        <div>
          <dt>Cobros Enviados</dt>
          <dd>{collection.sends.length}</dd>
        </div>
      </dl>

      {collection.sends.length === 0 ? (
        <p className="empty-hint">Aún no se ha enviado ninguna cuota de esta cobranza.</p>
      ) : (
        <>
          <SendCards collection={collection} onOpenScreenshot={onOpenScreenshot} />
          <SendTable collection={collection} onOpenScreenshot={onOpenScreenshot} />
        </>
      )}
    </section>
  )
}

export function MarkPaidDialog({ collection, loading, onConfirm, onCancel }) {
  return (
    <ConfirmDialog
      open={Boolean(collection)}
      title="Marcar como pagado"
      tone="primary"
      confirmLabel="Marcar pagado"
      message={
        collection
          ? `Se registrará la cuota ${collection.currentInstallment} de ${collection.concept || 'esta cobranza'} como pagada. Úsalo cuando el cliente te envió el comprobante directo y no por el bot.`
          : ''
      }
      loading={loading}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  )
}

export function ScreenshotLightbox({ preview, onClose }) {
  if (!preview) return null

  return createPortal(
    <div className="screenshot-lightbox" role="dialog" aria-modal="true" aria-label={preview.alt} onClick={onClose}>
      <button type="button" className="screenshot-lightbox-close" aria-label="Cerrar comprobante" onClick={onClose}>
        ×
      </button>
      <img src={preview.src} alt={preview.alt} onClick={(event) => event.stopPropagation()} />
    </div>,
    document.body,
  )
}
