"use client";

import { Menu, usePermissions } from "react-admin";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import DownloadIcon from "@mui/icons-material/Download";
import StorageIcon from "@mui/icons-material/Storage";
import HubIcon from "@mui/icons-material/Hub";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import QueueIcon from "@mui/icons-material/Queue";
import BadgeIcon from "@mui/icons-material/Badge";
import RouterIcon from "@mui/icons-material/Router";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import DnsIcon from "@mui/icons-material/Dns";
import LinkIcon from "@mui/icons-material/Link";
import PolicyIcon from "@mui/icons-material/Policy";
import HourglassTopIcon from "@mui/icons-material/HourglassTop";
import LockIcon from "@mui/icons-material/Lock";
import EmailIcon from "@mui/icons-material/Email";
import ReplayIcon from "@mui/icons-material/Replay";
import DeskIcon from "@mui/icons-material/DesktopWindows";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import GroupIcon from "@mui/icons-material/Group";
import InventoryIcon from "@mui/icons-material/Inventory2";
import SearchIcon from "@mui/icons-material/Search";
import AssessmentIcon from "@mui/icons-material/Assessment";
import GroupsIcon from "@mui/icons-material/Groups";
import NotificationImportantIcon from "@mui/icons-material/NotificationImportant";
import ConfirmationNumberIcon from "@mui/icons-material/ConfirmationNumber";
import InsightsIcon from "@mui/icons-material/Insights";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import { hasAdminRole } from "@/lib/admin/roles";
import { AdminSidebarToggle } from "@/components/admin/AdminSidebarToggle";

export function AdminMenu() {
  const { permissions } = usePermissions();
  const isAdmin = hasAdminRole(permissions);

  return (
    <Menu data-tour="admin-menu" aria-label="Menu správy">
      <AdminSidebarToggle />
      <Menu.DashboardItem />
      <Menu.ResourceItems />
      <Menu.Item
        to="/tools/desk"
        primaryText="Denný pult"
        leftIcon={<DeskIcon />}
      />
      <Menu.Item
        to="/tools/barcode"
        primaryText="Skener / kód"
        leftIcon={<QrCodeScannerIcon />}
      />
      <Menu.Item
        to="/tools/lookup"
        primaryText="Dohľadať knihu"
        leftIcon={<SearchIcon />}
      />
      <Menu.Item
        to="/tools/inventory"
        primaryText="Inventúra"
        leftIcon={<InventoryIcon />}
      />
      <Menu.Item
        to="/tools/reports"
        primaryText="Reporty"
        leftIcon={<AssessmentIcon />}
      />
      <Menu.Item
        to="/tools/class-history"
        primaryText="História triedy"
        leftIcon={<GroupsIcon />}
      />
      <Menu.Item
        to="/tools/fines"
        primaryText="Pokuty"
        leftIcon={<AssessmentIcon />}
      />
      <Menu.Item
        to="/tools/labels"
        primaryText="Štítky"
        leftIcon={<InventoryIcon />}
      />
      <Menu.Item
        to="/tools/alerts"
        primaryText="Alerty"
        leftIcon={<NotificationImportantIcon />}
      />
      <Menu.Item
        to="/tools/tickets"
        primaryText="Tikety"
        leftIcon={<ConfirmationNumberIcon />}
      />
      <Menu.Item
        to="/tools/analytics"
        primaryText="Analytika"
        leftIcon={<InsightsIcon />}
      />
      <Menu.Item
        to="/tools/import"
        primaryText="Import kníh"
        leftIcon={<UploadFileIcon />}
      />
      <Menu.Item
        to="/tools/export"
        primaryText="Export dát"
        leftIcon={<DownloadIcon />}
      />
      <Menu.Item
        to="/tools/gateway"
        primaryText="API brána"
        leftIcon={<RouterIcon />}
      />
      <Menu.Item
        to="/tools/health"
        primaryText="Kontrola zdravia"
        leftIcon={<MonitorHeartIcon />}
      />
      <Menu.Item
        to="/tools/seo"
        primaryText="SEO / AI discovery"
        leftIcon={<TravelExploreIcon />}
      />
      <Menu.Item
        to="/tools/services"
        primaryText="Služby"
        leftIcon={<DnsIcon />}
      />
      {isAdmin ? (
        <Menu.Item
          to="/tools/cache"
          primaryText="Vyrovnávacia pamäť"
          leftIcon={<StorageIcon />}
        />
      ) : null}
      {isAdmin ? (
        <Menu.Item
          to="/tools/messaging"
          primaryText="Správy a fronty"
          leftIcon={<HubIcon />}
        />
      ) : null}
      {isAdmin ? (
        <Menu.Item
          to="/tools/roles"
          primaryText="Lokálne role"
          leftIcon={<GroupIcon />}
        />
      ) : null}
      {isAdmin ? (
        <Menu.Item
          to="/tools/retention"
          primaryText="Retencia"
          leftIcon={<DeleteSweepIcon />}
        />
      ) : null}
      {isAdmin ? (
        <Menu.Item
          to="/tools/appearance"
          primaryText="Vzhľad webu"
          leftIcon={<AcUnitIcon />}
        />
      ) : null}
      <Menu.Item
        to="/tools/relations"
        primaryText="Relácie"
        leftIcon={<AccountTreeIcon />}
      />
      <Menu.Item
        to="/tools/orders"
        primaryText="Fronta úloh"
        leftIcon={<QueueIcon />}
      />
      <Menu.Item
        to="/tools/emails"
        primaryText="E-maily"
        leftIcon={<EmailIcon />}
      />
      <Menu.Item
        to="/tools/lifecycle"
        primaryText="Životný cyklus"
        leftIcon={<ReplayIcon />}
      />
      <Menu.Item
        to="/tools/outbox"
        primaryText="Outbox"
        leftIcon={<QueueIcon />}
      />
      <Menu.Item
        to="/tools/waitlist"
        primaryText="Čakací zoznam"
        leftIcon={<HourglassTopIcon />}
      />
      <Menu.Item
        to="/tools/loan-policy"
        primaryText="Pravidlá výpožičiek"
        leftIcon={<PolicyIcon />}
      />
      <Menu.Item
        to="/tools/links"
        primaryText="Odkazy"
        leftIcon={<LinkIcon />}
      />
      <Menu.Item
        to="/tools/auth-settings"
        primaryText="Auth nastavenia"
        leftIcon={<LockIcon />}
      />
      <Menu.Item
        to="/tools/account"
        primaryText="Účet"
        leftIcon={<BadgeIcon />}
      />
    </Menu>
  );
}
