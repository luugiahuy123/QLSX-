import React from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  actions,
}) => {
  return (
    <div className="vg-page-header">
      <div>
        <h1 className="vg-page-header__title">{title}</h1>
        {subtitle && <p className="vg-page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="vg-page-header__actions">{actions}</div>}
    </div>
  );
};
