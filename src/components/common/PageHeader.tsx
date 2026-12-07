import React from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  hint?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  icon,
  hint,
  actions,
}) => {
  return (
    <div className="vg-page-header">
      <div className="vg-page-header__left">
        {icon && <div className="vg-page-header__icon">{icon}</div>}
        <div style={{ minWidth: 0 }}>
          <div className="vg-page-header__title-row">
            <h1 className="vg-page-header__title">{title}</h1>
            {hint && <span className="vg-page-header__hint">{hint}</span>}
          </div>
          {subtitle && <p className="vg-page-header__subtitle">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="vg-page-header__actions">{actions}</div>}
    </div>
  );
};
