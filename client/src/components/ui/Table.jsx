import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Inbox } from 'lucide-react';
import { LoadingState } from './LoadingState';
import { Button } from './Button';

export function Table({
  columns,
  data,
  rowKey,
  loading = false,
  emptyTitle = 'No matching records',
  emptyDescription = 'Adjust active filters or perform an action to populate this view.',
  emptyActionLabel,
  onEmptyAction,
  onRowClick,
}) {
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  const handleSort = (col) => {
    if (!col.sortable) return;
    if (sortKey === col.key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
  };

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return data;
    const getVal = col.sortValue;
    return [...data].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, columns, sortKey, sortDir]);

  if (loading) {
    return <LoadingState variant="table" rows={5} />;
  }

  if (data.length === 0) {
    return (
      <div className="py-12 px-4 text-center rounded-[12px] bg-[#1B1C2E]/60 border border-[rgba(168,85,247,0.16)]">
        <div className="w-11 h-11 rounded-[12px] bg-[#24243B] border border-[rgba(168,85,247,0.22)] flex items-center justify-center mx-auto mb-3 text-[#06B6D4]">
          <Inbox className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-semibold text-[#F3F4F6]">{emptyTitle}</h3>
        <p className="text-xs text-[#A1A1B8] mt-1 max-w-sm mx-auto">
          {emptyDescription}
        </p>
        {emptyActionLabel && onEmptyAction && (
          <div className="mt-4">
            <Button variant="secondary" size="sm" onClick={onEmptyAction}>
              {emptyActionLabel}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto rounded-[12px] border border-[rgba(168,85,247,0.18)] bg-[#1B1C2E]/50">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[rgba(168,85,247,0.20)] bg-[#1B1C2E]">
            {columns.map((col) => {
              const isSorted = sortKey === col.key;
              return (
                <th
                  key={col.key}
                  scope="col"
                  className={`py-3 px-4 text-xs font-semibold text-[#A1A1B8] whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col)}
                      className={`inline-flex items-center gap-1.5 hover:text-[#F3F4F6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:text-[#06B6D4] ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-[#A855F7]" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-[#A855F7]" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 opacity-45" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-[rgba(168,85,247,0.12)]">
          {sortedData.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors duration-150 ${
                onRowClick
                  ? 'cursor-pointer hover:bg-[#24243B]/90'
                  : 'hover:bg-[#24243B]/50'
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-3 px-4 text-sm text-[#F3F4F6] ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
