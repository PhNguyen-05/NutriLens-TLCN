/**
 * @param {boolean}  loading   
 * @param {string}   className 
 * @param {string}   loadingText 
 * @param {ReactNode} children 
 *
 * @example
 */
export default function LoadingButton({
  loading = false,
  loadingText = 'Đang xử lý...',
  className = 'btn btn-brand w-100',
  children,
  ...rest
}) {
  return (
    <button className={className} disabled={loading || rest.disabled} {...rest}>
      {loading ? (
        <>
          <span
            className="spinner-border spinner-border-sm me-2"
            role="status"
            aria-hidden="true"
          />
          {loadingText}
        </>
      ) : (
        children
      )}
    </button>
  )
}
