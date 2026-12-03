import { Link } from "@tanstack/react-router";
import { Home } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useBreadcrumbs } from "@/hooks/useBreadcrumbs";

export function AppBreadcrumbs() {
  const { t } = useTranslation();
  const crumbs = useBreadcrumbs();

  if (crumbs.length === 0 || (crumbs.length === 1 && crumbs[0].href === "/dashboard")) {
    return null;
  }

  const middle = crumbs.slice(0, -1).filter((c) => !c.isVirtual);
  const last = crumbs[crumbs.length - 1];

  return (
    <Breadcrumb className="border-b border-border bg-muted/30 px-3 py-2 sm:px-4">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link
              to="/dashboard"
              className="flex items-center gap-1"
              aria-label={t("breadcrumbs.homeAria")}
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("breadcrumbs.home")}</span>
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>

        {middle.map((crumb) => (
          <Fragment key={crumb.href}>
            <BreadcrumbSeparator className="hidden sm:flex" />
            <BreadcrumbItem className="hidden sm:flex">
              <BreadcrumbLink asChild>
                <Link to={crumb.href}>{crumb.label}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Fragment>
        ))}

        {last && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{last.label}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
