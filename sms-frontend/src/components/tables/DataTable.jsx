import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import Alert from '../common/Alert';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';
import { Skeleton } from '../common/Skeleton';

/**
 * Responsive table: a real <table> from `md` up, a stack of cards below it.
 *
 * Column props: key, header, render(row), className, sortKey,
 *   hideOnMobile  - leave the field out of the card
 *   key === 'actions' is treated as the card's action row; the first other column is the card title.
 * Card labels come from `header` when it is a string (or `mobileLabel`).
 */
export default function DataTable({
  columns, rows, rowKey = 'id', loading = false, error = null, onRetry,
  emptyTitle = 'Nothing here yet', emptyDescription, emptyAction,
  sort, onSort, caption,
}) {
  if (error && rows.length === 0) {
    return (
      <div className="p-4 sm:p-5">
        <Alert type="error" title="Couldn't load this list" action={onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button>}>
          {error}
        </Alert>
      </div>
    );
  }

  const cell = (c, row) => (c.render ? c.render(row) : row[c.key] ?? '-');
  const actionCol = columns.find((c) => c.key === 'actions');
  const dataCols = columns.filter((c) => c.key !== 'actions');
  const [titleCol, ...fieldCols] = dataCols;
  const labelOf = (c) => c.mobileLabel ?? (typeof c.header === 'string' ? c.header : c.key);
  const sortable = columns.filter((c) => c.sortKey && typeof c.header === 'string');
  const showSkeleton = loading && rows.length === 0;

  return (
    <div aria-busy={loading || undefined}>
      {/* Mobile sort control (the table headers are hidden below md) */}
      {sort && onSort && sortable.length > 0 && rows.length > 1 && (
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 md:hidden">
          <label htmlFor="mobile-sort" className="text-xs font-medium text-slate-500">Sort by</label>
          <select id="mobile-sort" className="field-input !w-auto flex-1 !py-1.5" value={sort.by} onChange={(e) => onSort(e.target.value, true)}>
            {sortable.map((c) => <option key={c.sortKey} value={c.sortKey}>{c.header}</option>)}
          </select>
          <Button size="sm" variant="secondary" onClick={() => onSort(sort.by)} aria-label={sort.order === 'desc' ? 'Descending, switch to ascending' : 'Ascending, switch to descending'}
            icon={sort.order === 'desc' ? ArrowDown : ArrowUp} />
        </div>
      )}

      {/* Cards (< md) */}
      <div className="divide-y divide-slate-100 md:hidden" role="list" aria-label={caption}>
        {showSkeleton
          ? Array.from({ length: 3 }).map((_, i) => (
              <div key={`msk-${i}`} className="space-y-2 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-5/6" />
              </div>
            ))
          : rows.map((row) => (
              <article key={row[rowKey]} role="listitem" className={`space-y-3 p-4 ${loading ? 'opacity-60' : ''}`}>
                {titleCol && <div className="min-w-0 break-words text-sm font-medium text-slate-900">{cell(titleCol, row)}</div>}
                {fieldCols.some((c) => !c.hideOnMobile) && (
                  <dl className="space-y-1.5 text-sm">
                    {fieldCols.filter((c) => !c.hideOnMobile).map((c) => (
                      <div key={c.key} className="flex items-start justify-between gap-4">
                        <dt className="shrink-0 text-slate-500">{labelOf(c)}</dt>
                        <dd className="min-w-0 break-words text-right text-slate-800">{cell(c, row)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {actionCol && (
                  <div className="[&>*]:!justify-start [&>*]:flex-wrap border-t border-slate-100 pt-3">{cell(actionCol, row)}</div>
                )}
              </article>
            ))}
      </div>

      {/* Table (>= md) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              {columns.map((c) => {
                const active = sort && c.sortKey && sort.by === c.sortKey;
                return (
                  <th key={c.key} scope="col" className={`whitespace-nowrap px-4 py-3 lg:px-5 ${c.className ?? ''}`} aria-sort={active ? (sort.order === 'desc' ? 'descending' : 'ascending') : undefined}>
                    {c.sortKey && onSort ? (
                      <button type="button" onClick={() => onSort(c.sortKey)} className="inline-flex items-center gap-1 rounded hover:text-indigo-700">
                        {c.header}
                        {active ? (sort.order === 'desc' ? <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />) : <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
                      </button>
                    ) : c.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {showSkeleton
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3.5 lg:px-5"><Skeleton className="h-4 w-full max-w-[10rem]" /></td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr key={row[rowKey]} className={`hover:bg-slate-50/70 ${loading ? 'opacity-60' : ''}`}>
                    {columns.map((c) => (
                      <td key={c.key} className={`px-4 py-3 align-middle lg:px-5 ${c.className ?? ''}`}>{cell(c, row)}</td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {!loading && rows.length === 0 && <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />}
    </div>
  );
}
