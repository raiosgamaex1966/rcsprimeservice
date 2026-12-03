import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  LogOut,
  Users,
  Settings,
  UserCircle,
  Palette,
  Search,
  Briefcase,
  Store,
  ContactRound,
  ClipboardList,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/auth/AuthProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { useBranding, DEFAULT_PRODUCT_NAME } from "@/branding/BrandingProvider";
import { ThemeSegmented } from "@/components/theme/ThemeSegmented";
import { cn } from "@/lib/utils";

type NavItem = {
  titleKey: string;
  fallback?: string;
  url: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
};

const baseNavItems: readonly NavItem[] = [
  { titleKey: "nav.dashboard", url: "/dashboard", icon: LayoutDashboard, exact: true },
  { titleKey: "nav.search", url: "/buscar", icon: Search },
  { titleKey: "nav.jobs", fallback: "Pedidos em aberto", url: "/pedidos", icon: ClipboardList },
  { titleKey: "nav.profile", url: "/profile", icon: UserCircle, exact: true },
] as const;

const professionalNavItem: NavItem = {
  titleKey: "nav.myProfessionalProfile",
  url: "/meu-perfil-profissional",
  icon: Briefcase,
};
const customerSignupItem: NavItem = {
  titleKey: "nav.customerSignup",
  url: "/cadastro-cliente",
  icon: ContactRound,
};
const brandingNavItem: NavItem = {
  titleKey: "nav.branding",
  url: "/settings/branding",
  icon: Palette,
};

const adminItems: readonly NavItem[] = [
  { titleKey: "nav.marketplace", url: "/admin/marketplace", icon: Store },
  { titleKey: "nav.users", url: "/admin/users", icon: Users },
  { titleKey: "nav.branding", url: "/settings/branding", icon: Palette },
  { titleKey: "nav.settings", url: "/admin/settings", icon: Settings },
] as const;

export function AppSidebar() {
  const { t } = useTranslation();
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const location = useLocation();
  const { user, profile, signOut, isGlobalAdmin, kind } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();

  const navItems: readonly NavItem[] = [
    ...baseNavItems,
    ...(kind === "professional" && !isGlobalAdmin ? [professionalNavItem] : []),
    ...(kind === "client" && !isGlobalAdmin ? [customerSignupItem] : []),
  ];

  const isActive = (path: string, exact?: boolean) => {
    const p = location.pathname;
    if (exact) return p === path;
    return p === path || p.startsWith(path + "/");
  };

  const handleLogout = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  const handleNavClick = () => {
    if (isMobile) setOpenMobile(false);
  };

  const displayName = profile?.fullName || user?.email || "";
  const companyName = branding?.companyName || DEFAULT_PRODUCT_NAME;
  const initial = companyName.trim().charAt(0).toUpperCase() || "W";

  const renderNavItem = (item: NavItem) => {
    const active = isActive(item.url, item.exact);
    const title = item.fallback
      ? t(item.titleKey, { defaultValue: item.fallback })
      : t(item.titleKey);
    return (
      <SidebarMenuItem key={item.titleKey}>
        <SidebarMenuButton
          asChild
          isActive={active}
          tooltip={collapsed ? title : undefined}
          className="group/nav transition-all duration-200 ease-out hover:translate-x-0.5 data-[active=true]:font-medium data-[active=true]:shadow-[var(--shadow-sm)]"
        >
          <Link
            to={item.url}
            onClick={handleNavClick}
            aria-current={active ? "page" : undefined}
            className="relative"
          >
            <span
              aria-hidden="true"
              className={
                active
                  ? "absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-sidebar-primary"
                  : "absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-transparent"
              }
            />
            <item.icon
              className={
                "h-4 w-4 shrink-0 transition-transform duration-200 " +
                (active ? "scale-110" : "group-hover/nav:scale-110")
              }
            />
            {!collapsed && <span className="truncate">{title}</span>}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader
        className={cn(
          "flex h-14 flex-row items-center border-b border-sidebar-border py-0",
          collapsed ? "justify-center px-0" : "px-4",
        )}
      >
        <Link
          to="/dashboard"
          onClick={handleNavClick}
          className={cn(
            "flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            collapsed ? "justify-center" : "gap-2.5",
          )}
          aria-label={t("nav.openProfile", { name: companyName })}
          title={collapsed ? companyName : undefined}
        >
          {branding?.logoUrl ? (
            <img
              src={branding.logoUrl}
              alt=""
              className="h-9 w-9 shrink-0 rounded-lg bg-card object-contain p-0.5 shadow-[var(--shadow-sm)] transition-transform duration-200 group-hover/sidebar-wrapper:scale-105"
            />
          ) : (
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-primary-foreground shadow-[var(--shadow-sm)] transition-transform duration-200 group-hover/sidebar-wrapper:scale-105"
              style={{ background: "var(--gradient-brand)" }}
              aria-hidden="true"
            >
              <span className="text-sm font-bold">{initial}</span>
            </div>
          )}
          {!collapsed && (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-sidebar-foreground">
                {companyName}
              </span>
              <span className="text-xs text-muted-foreground">{t("nav.panel")}</span>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent
        className="scroll-smooth [scrollbar-width:thin] [scrollbar-color:var(--sidebar-border)_transparent]"
        aria-label={t("nav.navigation")}
      >
        <SidebarGroup>
          <SidebarGroupLabel>{t("nav.navigation")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{navItems.map(renderNavItem)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isGlobalAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>{t("nav.administration")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{adminItems.map(renderNavItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter
        className={cn("border-t border-sidebar-border", collapsed ? "items-center p-2" : "p-3")}
      >
        {!collapsed && <ThemeSegmented className="mb-3" />}
        {user && (
          <Link
            to="/profile"
            onClick={handleNavClick}
            className={cn(
              "rounded-md outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              collapsed
                ? "mb-1 flex h-9 w-9 items-center justify-center"
                : "mb-2 flex items-center gap-2.5 px-2 py-1.5",
            )}
            aria-label={t("nav.openProfile", { name: displayName })}
            title={collapsed ? displayName : undefined}
          >
            <UserAvatar
              name={profile?.fullName}
              email={user.email}
              url={profile?.avatarUrl}
              className={cn("shrink-0", collapsed ? "h-7 w-7" : "h-8 w-8")}
            />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-sidebar-foreground">
                  {displayName}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("admin.users.role.owner")}
                  </span>
                  {isGlobalAdmin && (
                    <Badge
                      variant="outline"
                      className="h-4 border-primary/30 bg-primary-soft px-1.5 text-[9px] uppercase tracking-wide text-primary"
                    >
                      {t("admin.users.role.admin")}
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </Link>
        )}
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "sm"}
          onClick={handleLogout}
          aria-label={t("nav.logoutAria")}
          title={collapsed ? t("nav.logout") : undefined}
          className={cn(
            "text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive",
            collapsed ? "h-9 w-9" : "w-full justify-start",
          )}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && <span className="ml-2">{t("nav.logout")}</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
