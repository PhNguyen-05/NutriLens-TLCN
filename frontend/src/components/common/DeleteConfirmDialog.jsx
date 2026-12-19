import { useEffect, useId, useRef } from 'react'

export default function DeleteConfirmDialog({ title, children, note, deleting, error, onCancel, onConfirm }) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)
  const confirmRef = useRef(null)

  useEffect(() => {
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cancelRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  useEffect(() => {
    if (deleting) dialogRef.current?.focus()
  }, [deleting])

  function handleKeyDown(event) {
    if (event.key === 'Escape' && !deleting) {
      event.preventDefault()
      onCancel()
    }
    if (event.key !== 'Tab') return
    if (deleting) {
      event.preventDefault()
    } else if (document.activeElement === dialogRef.current) {
      event.preventDefault()
      const nextFocus = event.shiftKey ? confirmRef.current : cancelRef.current
      nextFocus?.focus()
    } else if (event.shiftKey && document.activeElement === cancelRef.current) {
      event.preventDefault()
      confirmRef.current?.focus()
    } else if (!event.shiftKey && document.activeElement === confirmRef.current) {
      event.preventDefault()
      cancelRef.current?.focus()
    }
  }

  return (
    <div className="ex-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) onCancel() }}>
      <section ref={dialogRef} className="ex-dialog ex-dialog--confirm delete-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} tabIndex={-1} onKeyDown={handleKeyDown}>
        <div className="ex-confirm-icon" aria-hidden="true"><i className="bi bi-trash3" /></div>
        <h3 id={titleId}>{title}</h3>
        <p id={descriptionId}>{children}</p>
        {note && <p>{note}</p>}
        {error && <p className="delete-confirm-error" role="alert">{error}</p>}
        <div className="ex-dialog-foot ex-dialog-foot--center">
          <button ref={cancelRef} type="button" className="ex-btn ex-btn--ghost" onClick={onCancel} disabled={deleting}>Hủy</button>
          <button ref={confirmRef} type="button" className="ex-btn ex-btn--danger" onClick={onConfirm} disabled={deleting}>
            <i className={`bi ${deleting ? 'bi-hourglass-split' : 'bi-trash3'}`} aria-hidden="true" /> {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
          </button>
        </div>
      </section>
    </div>
  )
}
