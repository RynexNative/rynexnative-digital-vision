import { Suspense, useEffect, useState, type ReactNode } from "react"
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom"
import {
  Activity,
  Archive,
  ArrowLeftRight,
  ClipboardList,
  BarChart3,
  Bird,
  Egg,
  HandCoins,
  PieChart,
  Receipt,
  Briefcase,
  HeartHandshake,
  History,
  KeyRound,
  Quote,
  UserCog,
  FileText,
  Settings,
  Building2,
  Calculator,
  CreditCard,
  Globe,
  LifeBuoy,
  Server,
  CalendarDays,
  ExternalLink,
  Gem,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  MoreHorizontal,
  Newspaper,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Users,
  Syringe,
  Home,
  FolderKanban,
} from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useCurrentUser, useLogout, useStats } from "@/features/dashboard/api"
import { usePermissions } from "@/features/dashboard/access"
import { ErrorState } from "@/features/dashboard/ui"
import { ErrorBoundary } from "@/components/layout/error-boundary"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { lazyWithReload } from "@/lib/lazy-with-reload"
import { cn } from "@/lib/utils"
import { excludeThisBrowser } from "@/lib/track"
import { useNotificationAlerts } from "@/features/notifications/alerts"
import { NotificationBell, PushInvite } from "@/features/notifications/NotificationBell"
import LoginPage from "./LoginPage"

const OverviewPage = lazyWithReload(() => import("./OverviewPage"))
const AlertsAdminPage = lazyWithReload(() => import("./AlertsAdminPage"))
const EstimatesAdminPage = lazyWithReload(() => import("./EstimatesAdminPage"))
const MessagesAdminPage = lazyWithReload(() => import("./MessagesAdminPage"))
const SubscribersAdminPage = lazyWithReload(() => import("./SubscribersAdminPage"))
const NewsAdminPage = lazyWithReload(() => import("./NewsAdminPage"))
const EventsAdminPage = lazyWithReload(() => import("./EventsAdminPage"))
const EventRegistrationsPage = lazyWithReload(() => import("./EventRegistrationsPage"))
const CheckInPage = lazyWithReload(() => import("./CheckInPage"))
const PackagesAdminPage = lazyWithReload(() => import("./PackagesAdminPage"))
const PackageRequestsPage = lazyWithReload(() => import("./PackageRequestsPage"))
const OperationsPage = lazyWithReload(() => import("./OperationsPage"))
const ClientsPage = lazyWithReload(() => import("./ClientsPage"))
const SupportPage = lazyWithReload(() => import("./SupportPage"))
const DomainsPage = lazyWithReload(() => import("./DomainsPage"))
const ServersPage = lazyWithReload(() => import("./ServersPage"))
const SubscriptionsPage = lazyWithReload(() => import("./SubscriptionsPage"))
const BillingPage = lazyWithReload(() => import("./BillingPage"))
const DeliveryPage = lazyWithReload(() => import("./delivery/DeliveryPage"))
const DeliveryProjectPage = lazyWithReload(() => import("./delivery/ProjectPage"))
const DeliveryReportPage = lazyWithReload(() => import("./delivery/ReportPrintPage"))
const DeliveryTemplatesPage = lazyWithReload(() => import("./delivery/TemplatesPage"))
const DeliveryTemplatePage = lazyWithReload(() => import("./delivery/TemplatePage"))
const DeliveryRisksPage = lazyWithReload(() => import("./delivery/RisksPage"))
const DeliveryCommonRiskPage = lazyWithReload(() => import("./delivery/CommonRiskPage"))
const DocumentPage = lazyWithReload(() => import("./DocumentPage"))
const InsightsPage = lazyWithReload(() => import("./InsightsPage"))
const SettingsPage = lazyWithReload(() => import("./SettingsPage"))
const ProjectsAdminPage = lazyWithReload(() => import("./ProjectsAdminPage"))
const WhyChooseUsAdminPage = lazyWithReload(() => import("./WhyChooseUsAdminPage"))
const HeroAdminPage = lazyWithReload(() => import("./HeroAdminPage"))
const TestimonialsAdminPage = lazyWithReload(() => import("./TestimonialsAdminPage"))
const UsersPage = lazyWithReload(() => import("./UsersPage"))
const ActivityPage = lazyWithReload(() => import("./ActivityPage"))
const AccountPage = lazyWithReload(() => import("./AccountPage"))
const FarmOverviewPage = lazyWithReload(() => import("./farm/FarmOverviewPage"))
const MedicinePage = lazyWithReload(() => import("./farm/MedicinePage"))
const HousesPage = lazyWithReload(() => import("./farm/HousesPage"))
const MedicineReportPage = lazyWithReload(() => import("./farm/MedicineReportPage"))
const BatchesPage = lazyWithReload(() => import("./farm/BatchesPage"))
const BatchDetailPage = lazyWithReload(() => import("./farm/BatchDetailPage"))
const CostsPage = lazyWithReload(() => import("./farm/CostsPage"))
const SalesPage = lazyWithReload(() => import("./farm/SalesPage"))
const FarmReportsPage = lazyWithReload(() => import("./farm/FarmReportsPage"))
const CustomersPage = lazyWithReload(() => import("./farm/CustomersPage"))
const CustomerDetailPage = lazyWithReload(() => import("./farm/CustomerDetailPage"))
const CustomerListPrintPage = lazyWithReload(() => import("./farm/CustomerListPrintPage"))
const CustomerStatementPage = lazyWithReload(() => import("./farm/CustomerStatementPage"))
const OrdersPage = lazyWithReload(() => import("./farm/OrdersPage"))
const TrashPage = lazyWithReload(() => import("./farm/TrashPage"))

type Workspace = "rynexnative" | "chickenpoint"
const FARM = "/admin/chicken-point"
const WORKSPACES: Record<Workspace, { name: string; home: string }> = {
  rynexnative: { name: "RynexNative", home: "/admin" },
  chickenpoint: { name: "Chicken Point", home: FARM },
}
// Every Chicken Point permission that opens a part of its dashboard
const FARM_VIEW = ["cp_flocks.view", "cp_costs.view", "cp_sales.view", "cp_reports.view"]

type NavItem = { to: string; label: string; icon: ReactNode; badge?: number; group: string; /** For the narrow mobile bar */ short?: string; /** Permission needed to see it */ perm?: string }

function FullScreenSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  )
}

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta")
    meta.name = "robots"
    meta.content = "noindex, nofollow"
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

/** A page the role does not cover: say so instead of showing errors (the server refuses its data anyway). */
function Guard({ perm, children }: { perm: string | string[]; children: ReactNode }) {
  const { canAny, user } = usePermissions()
  if (canAny(...(Array.isArray(perm) ? perm : [perm]))) return <>{children}</>
  return (
    <div className="max-w-md mx-auto text-center py-20">
      <ShieldAlert className="h-12 w-12 text-foreground/30 mx-auto mb-4" />
      <h1 className="text-2xl font-bold font-poppins mb-2">No access</h1>
      <p className="text-foreground/65">
        Your role{user?.role || user?.farm_role ? ` (${[user.role, user.farm_role].filter(Boolean).join(", ")})` : ""} does not include this part of the dashboard. Ask an administrator if you need it.
      </p>
    </div>
  )
}

/** RynexNative ⇄ Chicken Point, for people who work in both. */
function WorkspaceSwitch({ current, compact }: { current: Workspace; compact?: boolean }) {
  const { data: user } = useCurrentUser()
  const navigate = useNavigate()
  const available = (user?.workspaces ?? (user?.is_superuser ? ["rynexnative", "chickenpoint"] : ["rynexnative"])) as Workspace[]
  if (available.length < 2) return null
  if (compact) {
    const other: Workspace = current === "chickenpoint" ? "rynexnative" : "chickenpoint"
    return (
      <button
        type="button"
        onClick={() => navigate(WORKSPACES[other].home)}
        className="h-9 px-2.5 rounded-lg glass inline-flex items-center gap-1.5 text-xs font-semibold"
        aria-label={`Switch to ${WORKSPACES[other].name}`}
      >
        <ArrowLeftRight className="h-3.5 w-3.5" />
        {other === "chickenpoint" ? "Farm" : "RynexNative"}
      </button>
    )
  }
  return (
    <div role="tablist" aria-label="Business" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-foreground/5 mb-4">
      {(["rynexnative", "chickenpoint"] as Workspace[]).map((w) => (
        <button
          key={w}
          type="button"
          role="tab"
          aria-selected={current === w}
          onClick={() => current !== w && navigate(WORKSPACES[w].home)}
          className={cn(
            "h-8 rounded-lg text-xs font-semibold transition-colors",
            current === w ? (w === "chickenpoint" ? "bg-amber-500 text-white" : "bg-primary text-primary-foreground") : "text-foreground/60 hover:text-foreground",
          )}
        >
          {WORKSPACES[w].name}
        </button>
      ))}
    </div>
  )
}

function Shell() {
  const { data: user } = useCurrentUser()
  const { data: stats } = useStats()
  const { can } = usePermissions()
  const logout = useLogout()
  const { pathname } = useLocation()

  // Which business's dashboard is open: from the address, so links and the back button just work.
  // "My account" belongs to both and keeps the one you came from.
  const available = (user?.workspaces ?? (user?.is_superuser ? ["rynexnative", "chickenpoint"] : ["rynexnative"])) as Workspace[]
  const neutral = pathname === "/admin/account"
  const [lastWorkspace, setLastWorkspace] = useState<Workspace>(available.includes("rynexnative") ? "rynexnative" : "chickenpoint")
  const workspace: Workspace = pathname.startsWith(FARM) ? "chickenpoint" : neutral ? lastWorkspace : "rynexnative"
  useEffect(() => {
    if (!neutral) setLastWorkspace(workspace)
  }, [neutral, workspace])
  const farm = workspace === "chickenpoint"

  // Braces matter: newer browsers return a Promise from scrollTo, and an effect must
  // return nothing or a cleanup function (React would call the Promise and crash)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  // Toasts, a chime, pop-ups and the unread count in the tab title for new notifications
  useNotificationAlerts()

  // The team's own visits to the website should not count in Insights
  useEffect(() => {
    excludeThisBrowser()
  }, [])

  const farmItems: NavItem[] = [
    { group: "", to: FARM, label: "Overview", icon: <LayoutDashboard className="h-5 w-5" /> },
    { group: "Farm", to: `${FARM}/batches`, label: "Batches", perm: "cp_flocks.view", icon: <Bird className="h-5 w-5" /> },
    { group: "Farm", to: `${FARM}/houses`, label: "Houses (mabanda)", short: "Houses", perm: "cp_flocks.view", icon: <Home className="h-5 w-5" /> },
    { group: "Farm", to: `${FARM}/medicine`, label: "Medicine & vaccines", short: "Medicine", perm: "cp_flocks.view", icon: <Syringe className="h-5 w-5" /> },
    { group: "Farm", to: `${FARM}/costs`, label: "Costs & receipts", short: "Costs", perm: "cp_costs.view", icon: <Receipt className="h-5 w-5" /> },
    { group: "Farm", to: `${FARM}/sales`, label: "Sales", perm: "cp_sales.view", icon: <HandCoins className="h-5 w-5" /> },
    { group: "Customers", to: `${FARM}/customers`, label: "Customers", perm: "cp_sales.view", icon: <Users className="h-5 w-5" /> },
    { group: "Customers", to: `${FARM}/orders`, label: "Orders & deposits", short: "Orders", perm: "cp_sales.view", icon: <ClipboardList className="h-5 w-5" /> },
    { group: "Farm", to: `${FARM}/reports`, label: "Profit & reports", short: "Reports", perm: "cp_reports.view", icon: <PieChart className="h-5 w-5" /> },
    { group: "Team & settings", to: `${FARM}/deleted`, label: "Deleted items", short: "Deleted", icon: <Archive className="h-5 w-5" /> },
    { group: "Team & settings", to: "/admin/account", label: "My account", icon: <KeyRound className="h-5 w-5" /> },
  ]
  const allItems: NavItem[] = farm ? farmItems : [
    { group: "", to: "/admin", label: "Overview", icon: <LayoutDashboard className="h-5 w-5" /> },
    { group: "Sales", to: "/admin/requests", label: "Requests", perm: "requests.view", icon: <Inbox className="h-5 w-5" />, badge: stats?.packages?.inquiries_new },
    { group: "Sales", to: "/admin/billing", label: "Quotes & invoices", short: "Invoices", perm: "billing.view", icon: <FileText className="h-5 w-5" /> },
    { group: "Operations", to: "/admin/operations", label: "Operations", perm: "operations.view", icon: <Activity className="h-5 w-5" />, badge: stats?.operations?.attention },
    { group: "Operations", to: "/admin/delivery", label: "Project delivery", short: "Delivery", perm: "delivery.view", icon: <FolderKanban className="h-5 w-5" /> },
    { group: "", to: "/admin/insights", label: "Insights", perm: "insights.view", icon: <BarChart3 className="h-5 w-5" /> },
    { group: "Content & events", to: "/admin/events", label: "Events", perm: "events.view", icon: <CalendarDays className="h-5 w-5" />, badge: stats?.events?.to_verify },
    { group: "Sales", to: "/admin/estimates", label: "Estimates", perm: "requests.view", icon: <Calculator className="h-5 w-5" />, badge: stats?.estimates?.new },
    { group: "Sales", to: "/admin/messages", label: "Messages", perm: "requests.view", icon: <Mail className="h-5 w-5" />, badge: stats?.messages?.new },
    { group: "Sales", to: "/admin/packages", label: "Packages", perm: "content.view", icon: <Gem className="h-5 w-5" /> },
    { group: "Operations", to: "/admin/clients", label: "Clients", perm: "operations.view", icon: <Building2 className="h-5 w-5" /> },
    { group: "Operations", to: "/admin/support", label: "Support", perm: "operations.view", icon: <LifeBuoy className="h-5 w-5" /> },
    { group: "Operations", to: "/admin/domains", label: "Domains", perm: "operations.view", icon: <Globe className="h-5 w-5" /> },
    { group: "Operations", to: "/admin/servers", label: "Servers", perm: "operations.view", icon: <Server className="h-5 w-5" /> },
    { group: "Operations", to: "/admin/subscriptions", label: "Subscriptions", perm: "operations.view", icon: <CreditCard className="h-5 w-5" /> },
    { group: "Content & events", to: "/admin/projects", label: "Projects", perm: "content.view", icon: <Briefcase className="h-5 w-5" /> },
    { group: "Content & events", to: "/admin/hero", label: "Hero section", perm: "content.view", icon: <Sparkles className="h-5 w-5" /> },
    { group: "Content & events", to: "/admin/why-choose-us", label: "Why choose us", perm: "content.view", icon: <HeartHandshake className="h-5 w-5" /> },
    { group: "Content & events", to: "/admin/testimonials", label: "Testimonials", perm: "content.view", icon: <Quote className="h-5 w-5" /> },
    { group: "Content & events", to: "/admin/news", label: "News", perm: "content.view", icon: <Newspaper className="h-5 w-5" />, badge: stats?.news?.drafts },
    { group: "Content & events", to: "/admin/alerts", label: "Alerts", perm: "content.view", icon: <ShieldAlert className="h-5 w-5" />, badge: stats?.alerts?.drafts },
    { group: "Content & events", to: "/admin/subscribers", label: "Subscribers", perm: "content.view", icon: <Users className="h-5 w-5" /> },
    { group: "Content & events", to: "/admin/scan", label: "Scan tickets", perm: "events.checkin", icon: <ScanLine className="h-5 w-5" /> },
    { group: "Team & settings", to: "/admin/users", label: "Users & roles", perm: "users.view", icon: <UserCog className="h-5 w-5" /> },
    { group: "Team & settings", to: "/admin/activity", label: "Activity log", perm: "audit.view", icon: <History className="h-5 w-5" /> },
    { group: "Team & settings", to: "/admin/settings", label: "Settings", perm: "settings.view", icon: <Settings className="h-5 w-5" /> },
    { group: "Team & settings", to: "/admin/account", label: "My account", icon: <KeyRound className="h-5 w-5" /> },
  ]
  // Only what the role allows (the server refuses the rest anyway)
  const items = allItems.filter((item) => !item.perm || can(item.perm))
  // The sidebar and the "More" sheet show the items grouped
  const GROUPS = ["", "Farm", "Customers", "Sales", "Operations", "Content & events", "Team & settings"]
  const grouped = (list: NavItem[]) => GROUPS.map((g) => ({ group: g, items: list.filter((i) => i.group === g) })).filter((g) => g.items.length)
  // Mobile bottom bar shows the first four; the rest live under "More"
  const primaryItems = items.slice(0, 4)
  const moreItems = items.slice(4)
  const moreBadge = moreItems.reduce((sum, item) => sum + (item.badge ?? 0), 0)
  const [moreOpen, setMoreOpen] = useState(false)
  useEffect(() => {
    setMoreOpen(false)
  }, [pathname])

  const navClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium transition-colors",
      isActive ? (farm ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-primary/15 text-primary") : "text-foreground/70 hover:text-foreground hover:bg-foreground/5",
    )
  const accent = farm ? "text-amber-600 dark:text-amber-400" : "text-primary"

  // Someone who only works at Chicken Point lands there
  if (user && !farm && !neutral && !available.includes("rynexnative") && available.includes("chickenpoint")) return <Navigate to={FARM} replace />

  const badge = (count?: number) =>
    count ? (
      <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center">
        {count > 99 ? "99+" : count}
      </span>
    ) : null

  return (
    <div className="min-h-screen section-muted font-inter lg:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden print:!hidden lg:flex lg:flex-col w-64 flex-shrink-0 border-r border-border bg-background sticky top-0 h-screen p-4">
        <div className="flex items-center gap-2.5 px-2 mb-5 mt-1">
          {farm ? (
            <span className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
              <Egg className="h-5 w-5" />
            </span>
          ) : (
            <img src="/logo-64.webp" alt="" className="w-8 h-8" />
          )}
          <div>
            <p className="font-bold font-poppins leading-tight">{WORKSPACES[workspace].name}</p>
            <p className={cn("text-xs font-semibold", accent)}>Dashboard</p>
          </div>
          <NotificationBell className="ml-auto" />
        </div>
        <WorkspaceSwitch current={workspace} />
        <nav className="flex-1 overflow-y-auto -mx-1 px-1 space-y-3 pb-2" aria-label="Dashboard">
          {grouped(items).map(({ group, items: groupItems }) => (
            <div key={group || "main"} className="space-y-0.5">
              {group && <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.15em] text-foreground/40">{group}</p>}
              {groupItems.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === "/admin" || item.to === FARM} className={navClass}>
                  {item.icon}
                  {item.label}
                  {badge(item.badge)}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-border pt-3">
          <p className="px-3 pb-2 text-xs text-foreground/50 truncate">Signed in as {user?.name}</p>
          <div className="grid grid-cols-2 gap-1">
            <a href="/" target="_blank" rel="noopener" className={cn(navClass({ isActive: false }), "gap-2")}>
              <ExternalLink className="h-4 w-4" />
              Website
            </a>
            <button type="button" onClick={() => logout.mutate()} className={cn(navClass({ isActive: false }), "gap-2")}>
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>
      </aside>

      {/* Top bar (mobile) */}
      <header className="lg:hidden print:hidden sticky top-0 z-30 glass backdrop-blur-xl flex items-center justify-between h-14 px-4">
        <div className="flex items-center gap-2 min-w-0">
          {farm ? (
            <span className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center flex-shrink-0">
              <Egg className="h-4 w-4" />
            </span>
          ) : (
            <img src="/logo-64.webp" alt="" className="w-7 h-7" />
          )}
          <span className="font-bold font-poppins truncate">{farm ? "Chicken Point" : "Dashboard"}</span>
        </div>
        <div className="flex items-center gap-2">
          <WorkspaceSwitch current={workspace} compact />
          <NotificationBell />
          <button type="button" onClick={() => logout.mutate()} aria-label="Log out" className="h-9 px-2.5 sm:px-3 rounded-lg glass inline-flex items-center gap-1.5 text-sm">
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 lg:py-10 pb-28 lg:pb-10 print:p-0">
        <div className="max-w-5xl mx-auto">
          <div className="print:hidden">
            <PushInvite />
          </div>
          {/* Keyed by page so moving to another section clears an earlier error */}
          <ErrorBoundary key={pathname} compact>
          <Suspense
            fallback={
              <div className="py-20 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            }
          >
            <Routes>
              <Route index element={<OverviewPage />} />
              <Route path="alerts" element={<Guard perm="content.view"><AlertsAdminPage /></Guard>} />
              <Route path="estimates" element={<Guard perm="requests.view"><EstimatesAdminPage /></Guard>} />
              <Route path="messages" element={<Guard perm="requests.view"><MessagesAdminPage /></Guard>} />
              <Route path="subscribers" element={<Guard perm="content.view"><SubscribersAdminPage /></Guard>} />
              <Route path="news" element={<Guard perm="content.view"><NewsAdminPage /></Guard>} />
              <Route path="events" element={<Guard perm="events.view"><EventsAdminPage /></Guard>} />
              <Route path="events/:id" element={<Guard perm="events.view"><EventRegistrationsPage /></Guard>} />
              <Route path="scan" element={<Guard perm="events.checkin"><CheckInPage /></Guard>} />
              <Route path="packages" element={<Guard perm="content.view"><PackagesAdminPage /></Guard>} />
              <Route path="requests" element={<Guard perm="requests.view"><PackageRequestsPage /></Guard>} />
              <Route path="operations" element={<Guard perm="operations.view"><OperationsPage /></Guard>} />
              <Route path="clients" element={<Guard perm="operations.view"><ClientsPage /></Guard>} />
              <Route path="delivery" element={<Guard perm="delivery.view"><DeliveryPage /></Guard>} />
              <Route path="delivery/risks" element={<Guard perm="delivery.view"><DeliveryRisksPage /></Guard>} />
              <Route path="delivery/risks/common/:id" element={<Guard perm="delivery.view"><DeliveryCommonRiskPage /></Guard>} />
              <Route path="delivery/templates" element={<Guard perm="delivery.view"><DeliveryTemplatesPage /></Guard>} />
              <Route path="delivery/templates/:id" element={<Guard perm="delivery.view"><DeliveryTemplatePage /></Guard>} />
              <Route path="delivery/standards" element={<Navigate to="/admin/delivery/templates" replace />} />
              <Route path="delivery/reports/:id" element={<Guard perm="delivery.view"><DeliveryReportPage /></Guard>} />
              <Route path="delivery/:id" element={<Guard perm="delivery.view"><DeliveryProjectPage /></Guard>} />
              <Route path="support" element={<Guard perm="operations.view"><SupportPage /></Guard>} />
              <Route path="domains" element={<Guard perm="operations.view"><DomainsPage /></Guard>} />
              <Route path="servers" element={<Guard perm="operations.view"><ServersPage /></Guard>} />
              <Route path="subscriptions" element={<Guard perm="operations.view"><SubscriptionsPage /></Guard>} />
              <Route path="billing" element={<Guard perm="billing.view"><BillingPage /></Guard>} />
              <Route path="billing/:id" element={<Guard perm="billing.view"><DocumentPage /></Guard>} />
              <Route path="insights" element={<Guard perm="insights.view"><InsightsPage /></Guard>} />
              <Route path="settings" element={<Guard perm="settings.view"><SettingsPage /></Guard>} />
              <Route path="projects" element={<Guard perm="content.view"><ProjectsAdminPage /></Guard>} />
              <Route path="hero" element={<Guard perm="content.view"><HeroAdminPage /></Guard>} />
              <Route path="why-choose-us" element={<Guard perm="content.view"><WhyChooseUsAdminPage /></Guard>} />
              <Route path="testimonials" element={<Guard perm="content.view"><TestimonialsAdminPage /></Guard>} />
              <Route path="users" element={<Guard perm="users.view"><UsersPage /></Guard>} />
              <Route path="activity" element={<Guard perm="audit.view"><ActivityPage /></Guard>} />
              <Route path="account" element={<AccountPage />} />
              <Route path="chicken-point" element={<Guard perm={FARM_VIEW}><FarmOverviewPage /></Guard>} />
              <Route path="chicken-point/batches" element={<Guard perm="cp_flocks.view"><BatchesPage /></Guard>} />
              <Route path="chicken-point/batches/:id" element={<Guard perm="cp_flocks.view"><BatchDetailPage /></Guard>} />
              <Route path="chicken-point/houses" element={<Guard perm="cp_flocks.view"><HousesPage /></Guard>} />
              <Route path="chicken-point/medicine" element={<Guard perm="cp_flocks.view"><MedicinePage /></Guard>} />
              <Route path="chicken-point/medicine/report" element={<Guard perm="cp_flocks.view"><MedicineReportPage /></Guard>} />
              <Route path="chicken-point/costs" element={<Guard perm="cp_costs.view"><CostsPage /></Guard>} />
              <Route path="chicken-point/sales" element={<Guard perm="cp_sales.view"><SalesPage /></Guard>} />
              <Route path="chicken-point/reports" element={<Guard perm="cp_reports.view"><FarmReportsPage /></Guard>} />
              <Route path="chicken-point/customers" element={<Guard perm="cp_sales.view"><CustomersPage /></Guard>} />
              <Route path="chicken-point/customers/print" element={<Guard perm="cp_sales.view"><CustomerListPrintPage /></Guard>} />
              <Route path="chicken-point/customers/:id" element={<Guard perm="cp_sales.view"><CustomerDetailPage /></Guard>} />
              <Route path="chicken-point/customers/:id/statement" element={<Guard perm="cp_sales.view"><CustomerStatementPage /></Guard>} />
              <Route path="chicken-point/orders" element={<Guard perm="cp_sales.view"><OrdersPage /></Guard>} />
              <Route path="chicken-point/deleted" element={<Guard perm={FARM_VIEW}><TrashPage /></Guard>} />
              <Route path="*" element={<OverviewPage />} />
            </Routes>
          </Suspense>
          </ErrorBoundary>
        </div>
      </main>

      {/* Bottom navigation (mobile) */}
      <nav
        aria-label="Dashboard"
        className="lg:hidden print:hidden fixed bottom-0 inset-x-0 z-30 border-t border-foreground/10 bg-background/95 backdrop-blur-xl grid grid-cols-5 pb-[env(safe-area-inset-bottom)]"
      >
        {primaryItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/admin" || item.to === FARM}
            className={({ isActive }) =>
              cn(
                "relative flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-medium",
                isActive ? accent : "text-foreground/60",
              )
            }
          >
            {item.icon}
            {item.short ?? item.label}
            {item.badge ? (
              <span className="absolute top-2 left-1/2 ml-2 min-w-4 h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {item.badge > 9 ? "9+" : item.badge}
              </span>
            ) : null}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn(
            "relative flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-medium",
            moreItems.some((i) => pathname.startsWith(i.to)) ? "text-primary" : "text-foreground/60",
          )}
        >
          <MoreHorizontal className="h-5 w-5" />
          More
          {moreBadge > 0 && (
            <span className="absolute top-2 left-1/2 ml-2 min-w-4 h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
              {moreBadge > 9 ? "9+" : moreBadge}
            </span>
          )}
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="lg:hidden rounded-t-3xl max-h-[85svh] overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <SheetHeader className="text-left mb-4">
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <nav className="grid grid-cols-2 gap-2" aria-label="More">
            {grouped(moreItems).map(({ group, items: groupItems }) => (
              <div key={group} className="col-span-2 grid grid-cols-2 gap-2">
                <p className="col-span-2 pt-1 text-[11px] font-bold uppercase tracking-[0.15em] text-foreground/40">{group}</p>
                {groupItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn("flex items-center gap-3 h-14 px-4 rounded-2xl glass text-sm font-medium", isActive && "text-primary border-primary/40")
                    }
                  >
                    {item.icon}
                    <span className="flex-1">{item.label}</span>
                    {item.badge ? (
                      <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center">
                        {item.badge}
                      </span>
                    ) : null}
                  </NavLink>
                ))}
              </div>
            ))}
            <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 h-14 px-4 rounded-2xl glass text-sm font-medium">
              <ExternalLink className="h-5 w-5" />
              Website
            </a>
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function DashboardApp() {
  useDocumentTitle("Dashboard")
  useNoIndex()
  const { data: user, isLoading, isError, refetch } = useCurrentUser()

  if (isLoading) return <FullScreenSpinner />
  if (isError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="max-w-sm w-full">
          <ErrorState onRetry={() => refetch()} />
        </div>
      </div>
    )
  }
  return user ? <Shell /> : <LoginPage />
}
