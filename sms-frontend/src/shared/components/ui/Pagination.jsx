import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from './Button';

export default function Pagination({ pageNumber, totalPage, totalRecord, pageSize, pageSizes = [10, 20, 50, 100], onPage, onPageSize, disabled }) {
  const from = totalRecord === 0 ? 0 : (pageNumber - 1) * pageSize + 1;
  const to = Math.min(pageNumber * pageSize, totalRecord);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-600">
      <p>
        {from}-{to} of {totalRecord}
      </p>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-slate-500">Rows</span>
          <select
            className="field-input !w-auto !py-1"
            value={pageSize}
            disabled={disabled}
            onChange={(e) => onPageSize(Number(e.target.value))}
          >
            {pageSizes.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={disabled || pageNumber <= 1} onClick={() => onPage(pageNumber - 1)} aria-label="Previous page" />
          <span className="px-2 tabular-nums">
            {pageNumber} / {Math.max(totalPage, 1)}
          </span>
          <Button variant="secondary" size="sm" icon={ChevronRight} disabled={disabled || pageNumber >= totalPage} onClick={() => onPage(pageNumber + 1)} aria-label="Next page" />
        </div>
      </div>
    </div>
  );
}
