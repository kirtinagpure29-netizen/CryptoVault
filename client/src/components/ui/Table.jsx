import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Inbox } from 'lucide-react';
import { LoadingState } from './LoadingState';
import { Button } from './Button';

export function Table({
  columns,
  data,
  rowKey,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try clearing your search or filter to see results.',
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
      <div className="py-10 px-4 text-center rounded-[8px] bg-[#0E1117] border border-white/8">
        <div className="w-10 h-10 rounded-[8px] bg-[#131720] border border-white/10 flex items-center justify-center mx-auto mb-3 text-[#64748B]">
          <Inbox className="w-4 h-4" />
        </div>
        <h3 className="text-sm font-medium text-[#F8FAFC]">{emptyTitle}</h3>
        <p className="text-xs text-[#94A3B8] mt-1 max-w-sm mx-auto">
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
    <div className="w-full overflow-x-auto rounded-[8px] border border-white/8 bg-[#0E1117]">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-white/8 bg-[#131720]">
            {columns.map((col) => {
              const isSorted = sortKey === col.key;
              return (
                <th
                  key={col.key}
                  scope="col"
                  className={`py-2.5 px-4 text-xs font-medium text-[#94A3B8] whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col)}
                      className={`inline-flex items-center gap-1.5 hover:text-[#F8FAFC] transition-colors cursor-pointer ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-[#3B82F6]" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-[#3B82F6]" />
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
        <tbody className="divide-y divide-white/6">
          {sortedData.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors duration-150 ${
                onRowClick
                  ? 'cursor-pointer hover:bg-white/[0.04]'
                  : 'hover:bg-white/[0.02]'
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-3 px-4 text-sm text-[#F8FAFC] ${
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