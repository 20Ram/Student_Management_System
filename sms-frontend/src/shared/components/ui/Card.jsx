export function Card({ children, className = '', as: Tag = 'section', ...rest }) {
  return (
    <Tag className={`min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * Title on the left, `actions` on the right from `sm` up. On phones the actions stack full width
 * so search boxes and selects are comfortable to tap.
 */
export function CardHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:px-5">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center [&>*]:w-full sm:[&>*]:w-auto [&_.field-input]:w-full sm:[&_.field-input]:w-auto">
          {actions}
        </div>
      )}
    </div>
  );
}
