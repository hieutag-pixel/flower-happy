// Nút phân trang 1 2 3 ... (ẩn khi chỉ có 1 trang)
export default function Pagination({ page, totalPages, onGo }) {
  if (!totalPages || totalPages <= 1) return <div className="pagination" />;
  return (
    <div className="pagination">
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          className={n === page ? 'active' : ''}
          aria-current={n === page ? 'page' : undefined}
          aria-label={`Trang ${n}`}
          onClick={() => onGo(n)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
