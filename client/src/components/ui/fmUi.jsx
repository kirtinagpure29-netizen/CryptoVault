import React from 'react';
import { X, Loader2 } from 'lucide-react';

export const Button = ({
  variant = 'primary',
  children,
  className = '',
  loading = false,
  disabled = false,
  ...props
}) => (
  <button
    className={`cv-btn cv-btn-${variant} ${className}`}
    disabled={disabled || loading}
    {...props}
  >
    {loading && <Loader2 size={17} className="cv-spin" />}
    {children}
  </button>
);

export const Card = ({ children, active = false, className = '', ...props }) => (
  <div className={`cv-card ${active ? 'active' : ''} ${className}`} {...props}>
    {children}
  </div>
);

export const Input = ({ label, rightElement, className = '', ...props }) => (
  <div className="cv-field">
    {label && <label className="cv-label">{label}</label>}
    <div className="cv-input-wrap">
      <input
        className={`cv-input ${className}`}
        style={rightElement ? { paddingRight: '42px' } : undefined}
        {...props}
      />
      {rightElement && (
        <div style={{ position: 'absolute', right: '12px', display: 'flex' }}>
          {rightElement}
        </div>
      )}
    </div>
  </div>
);

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="cv-page-header">
    <div>
      <h1 className="cv-page-title">{title}</h1>
      {subtitle && <p className="cv-page-subtitle">{subtitle}</p>}
    </div>
    {actions && <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>{actions}</div>}
  </div>
);

export const Badge = ({ variant = 'purple', children }) => (
  <span className={`cv-badge cv-badge-${variant}`}>{children}</span>
);

export const Table = ({ columns, data, emptyMessage = 'No records found.' }) => (
  <div className="cv-table-wrap">
    <table className="cv-table">
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col.key}>{col.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.length === 0 ? (
          <tr>
            <td colSpan={columns.length} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
              {emptyMessage}
            </td>
          </tr>
        ) : (
          data.map((row, idx) => (
            <tr key={row.id || idx}>
              {columns.map((col) => (
                <td key={col.key}>{col.render ? col.render(row) : row[col.key]}</td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

export const Modal = ({ open, title, onClose, children, footer }) => {
  if (!open) return null;
  return (
    <div className="cv-modal-backdrop" onClick={onClose}>
      <div className="cv-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '1.15rem' }}>{title}</h3>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>
        <div>{children}</div>
        {footer && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const Loader = ({ label = 'Processing cryptographic operation...' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--accent-cyan)', fontSize: '0.9rem' }}>
    <Loader2 size={18} className="cv-spin" />
    {label && <span>{label}</span>}
  </div>
);

// Passthrough wrapper because App.jsx already renders Teammate's Sidebar + Navbar
export const AppLayout = ({ children }) => <>{children}</>;