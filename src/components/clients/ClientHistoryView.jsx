import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAppData } from '../../context/AppDataContext'
import { useAuth } from '../../context/AuthContext'
import { apiRequest } from '../../lib/api'
import { money } from '../../lib/format'
import { subscribeWhatsappStatus } from '../../lib/whatsappStatusSocket'
import { ROUTES } from '../../lib/routes'
import {
  HistoryCollectionPanel,
  MarkPaidDialog,
  ScreenshotLightbox,
  applyWhatsappStatus,
} from '../history/HistoryCollectionPanel'
import { IconBack } from '../icons/NavIcons'

function clientName(client) {
  return `${client.firstName} ${client.lastName ?? ''}`.trim()
}

export function ClientHistoryView() {
  const { clientId } = useParams()
  const { currentUser } = useAuth()
  const { clients, setError, setSuccess, reloadData } = useAppData()
  const [historyData, setHistoryData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [preview, setPreview] = useState(null)
  const [pendingPaid, setPendingPaid] = useState(null)
  const [markingPaid, setMarkingPaid] = useState(false)
  const [historyVersion, setHistoryVersion] = useState(0)

  const client = clients.find((item) => item.id === clientId) || historyData?.client

  useEffect(() => {
    let cancelled = false

    async function loadHistory() {
      setError('')
      setLoading(true)
      try {
        const data = await apiRequest(`clients/${clientId}/payment-history`)
        if (!cancelled) {
          setHistoryData(data)
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadHistory()
    return () => {
      cancelled = true
    }
  }, [clientId, setError, historyVersion])

  async function handleMarkPaid() {
    if (!pendingPaid || markingPaid) return
    setMarkingPaid(true)
    setError('')
    setSuccess('')
    try {
      const result = await apiRequest(`collections/${pendingPaid.id}/mark-paid`, {
        method: 'POST',
        body: JSON.stringify({ installmentNumber: Number(pendingPaid.currentInstallment) }),
      })
      await reloadData()
      setSuccess(`Cuota ${result.installmentNumber} marcada como pagada (${money.format(result.amountUsd)}).`)
      setPendingPaid(null)
      setHistoryVersion((version) => version + 1)
    } catch (requestError) {
      setError(requestError.message)
      setPendingPaid(null)
    } finally {
      setMarkingPaid(false)
    }
  }

  useEffect(() => {
    if (!currentUser?.id || !clientId) return undefined

    return subscribeWhatsappStatus(currentUser.id, (update) => {
      if (update?.clientId !== clientId) return
      setHistoryData((current) => applyWhatsappStatus(current, update))
    })
  }, [clientId, currentUser?.id])

  useEffect(() => {
    if (!preview) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setPreview(null)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [preview])

  return (
    <div className="workspace workspace-stack">
      <section className="panel">
        <div className="panel-head panel-head-with-back">
          <Link to={ROUTES.clients} className="back-link" aria-label="Volver a clientes">
            <IconBack className="back-icon" />
          </Link>
          <div>
            <h2>Historial de pagos</h2>
            <p>{client ? clientName(client) : 'Cargando cliente...'}</p>
          </div>
        </div>
      </section>

      {loading ? (
        <section className="panel">
          <p className="empty-hint">Cargando historial...</p>
        </section>
      ) : !historyData?.collections?.length ? (
        <section className="panel">
          <p className="empty-hint">Este cliente todavía no tiene cobranzas.</p>
        </section>
      ) : (
        historyData.collections.map((collection) => (
          <HistoryCollectionPanel
            key={collection.id}
            collection={collection}
            onMarkPaid={setPendingPaid}
            onOpenScreenshot={setPreview}
          />
        ))
      )}

      <MarkPaidDialog
        collection={pendingPaid}
        loading={markingPaid}
        onConfirm={handleMarkPaid}
        onCancel={() => {
          if (!markingPaid) setPendingPaid(null)
        }}
      />
      <ScreenshotLightbox preview={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
