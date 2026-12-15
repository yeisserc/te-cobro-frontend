import { useState } from 'react'
import { useAppData } from '../../context/AppDataContext'
import { apiRequest } from '../../lib/api'
import { canMarkInstallmentPaid, money, skippedInstallmentList } from '../../lib/format'
import { AsyncButton } from '../ui/AsyncButton'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { useAsyncAction } from '../ui/useAsyncAction'

function canSendCollection(collection) {
  return (
    Number(collection.currentDebt) > 0 &&
    Number(collection.currentInstallment) <= Number(collection.installments)
  )
}

export function CollectionSendActions({ collection }) {
  const { setError, setSuccess, reloadData } = useAppData()
  const [sending, runSend] = useAsyncAction()
  const [marking, runMark] = useAsyncAction()
  const [confirmPaid, setConfirmPaid] = useState(false)
  const currentSkipped = skippedInstallmentList(collection.skippedInstallments).includes(
    Number(collection.currentInstallment),
  )
  const canSend = canSendCollection(collection) && !currentSkipped
  const canMarkPaid = canMarkInstallmentPaid(collection)

  async function handleSendCharge() {
    setError('')
    setSuccess('')

    await runSend(async () => {
      try {
        const result = await apiRequest(`collections/${collection.id}/send-charge`, {
          method: 'POST',
        })

        setSuccess(
          `Cobro enviado por WhatsApp (cuota ${result.installmentNumber}: ${money.format(result.amountUsd)} / ${Number(result.amountBs).toFixed(2)} Bs).`,
        )
      } catch (requestError) {
        setError(requestError.message)
      }
    })
  }

  async function handleMarkPaid() {
    setError('')
    setSuccess('')

    await runMark(async () => {
      try {
        const result = await apiRequest(`collections/${collection.id}/mark-paid`, {
          method: 'POST',
          body: JSON.stringify({ installmentNumber: Number(collection.currentInstallment) }),
        })
        await reloadData()
        setSuccess(
          `Cuota ${result.installmentNumber} marcada como pagada (${money.format(result.amountUsd)}).`,
        )
        setConfirmPaid(false)
      } catch (requestError) {
        setError(requestError.message)
        setConfirmPaid(false)
      }
    })
  }

  return (
    <div className="collection-send-actions">
      <AsyncButton
        type="button"
        className="table-btn accent"
        disabled={!canSend}
        loading={sending}
        onClick={handleSendCharge}
      >
        {currentSkipped ? 'Cuota sin cobro' : 'Enviar cobro'}
      </AsyncButton>
      <button
        type="button"
        className="table-btn quiet"
        disabled={!canMarkPaid || marking}
        onClick={() => setConfirmPaid(true)}
      >
        Marcar pagado
      </button>
      <ConfirmDialog
        open={confirmPaid}
        title="Marcar como pagado"
        tone="primary"
        confirmLabel="Marcar pagado"
        message={`Se registrará la cuota ${collection.currentInstallment} de ${collection.concept || 'esta cobranza'} como pagada. Úsalo cuando el cliente te envió el comprobante directo y no por el bot.`}
        loading={marking}
        onConfirm={handleMarkPaid}
        onCancel={() => {
          if (!marking) setConfirmPaid(false)
        }}
      />
    </div>
  )
}

export { canSendCollection }
