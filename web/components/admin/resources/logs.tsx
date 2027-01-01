"use client";

import {
  BulkDeleteButton,
  Datagrid,
  DateField,
  DeleteButton,
  List,
  Pagination,
  SearchInput,
  SelectInput,
  Show,
  SimpleShowLayout,
  TextField,
  TopToolbar,
} from "react-admin";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { Link } from "react-router-dom";
import { ServerExportButtons } from "@/components/admin/ServerExportButtons";

const LEVEL_CHOICES = [
  { id: "Verbose", name: "Verbose" },
  { id: "Debug", name: "Debug" },
  { id: "Information", name: "Information" },
  { id: "Warning", name: "Warning" },
  { id: "Error", name: "Error" },
  { id: "Fatal", name: "Fatal" },
];

const SERVICE_CHOICES = [
  { id: "GatewayService", name: "GatewayService" },
  { id: "BookService", name: "BookService" },
  { id: "AuthorService", name: "AuthorService" },
  { id: "CategoryService", name: "CategoryService" },
  { id: "BookingService", name: "BookingService" },
  { id: "WorkersService", name: "WorkersService" },
  { id: "AuthService", name: "AuthService" },
  { id: "AdminService", name: "AdminService" },
  { id: "EmailService", name: "EmailService" },
  { id: "RoleService", name: "RoleService" },
  { id: "CacheService", name: "CacheService" },
  { id: "MessagingService", name: "MessagingService" },
  { id: "LogService", name: "LogService" },
  { id: "AnalyticsService", name: "AnalyticsService" },
];

const logFilters = [
  <SearchInput key="q" source="q" alwaysOn placeholder="Hľadať v správe…" />,
  <SelectInput
    key="level"
    source="level"
    label="Úroveň"
    choices={LEVEL_CHOICES}
    emptyText="Všetky"
  />,
  <SelectInput
    key="sourceService"
    source="sourceService"
    label="Služba"
    choices={SERVICE_CHOICES}
    emptyText="Všetky"
  />,
];

function LogListActions() {
  return (
    <TopToolbar>
      <ServerExportButtons
        path="/api/logs/export"
        fileStem="application-logs"
      />
      <Button
        component={Link}
        to="/tools/retention"
        size="small"
        variant="outlined"
        sx={{ borderRadius: 0 }}
      >
        Retencia (purge)
      </Button>
    </TopToolbar>
  );
}

const LogShowActions = () => (
  <TopToolbar>
    <DeleteButton mutationMode="pessimistic" confirmTitle="Zmazať tento log?" />
  </TopToolbar>
);

export function LogList() {
  return (
    <List
      filters={logFilters}
      actions={<LogListActions />}
      perPage={25}
      sort={{ field: "occurredAt", order: "DESC" }}
      pagination={<Pagination rowsPerPageOptions={[10, 25, 50, 100]} />}
      title="Aplikačné logy"
    >
      <Datagrid
        rowClick="show"
        bulkActionButtons={
          <BulkDeleteButton
            mutationMode="pessimistic"
            confirmTitle="Zmazať vybrané logy?"
          />
        }
      >
        <DateField source="occurredAt" label="Čas" showTime />
        <TextField source="level" label="Úroveň" />
        <TextField source="sourceService" label="Služba" />
        <TextField source="category" label="Kategória" />
        <TextField source="message" label="Správa" />
        <TextField source="traceId" label="Trace" />
      </Datagrid>
    </List>
  );
}

export function LogShow() {
  return (
    <Show title="Detail logu" actions={<LogShowActions />}>
      <SimpleShowLayout>
        <TextField source="id" />
        <DateField source="occurredAt" label="Čas" showTime />
        <TextField source="level" label="Úroveň" />
        <TextField source="sourceService" label="Služba" />
        <TextField source="category" label="Kategória" />
        <TextField source="traceId" label="Trace" />
        <TextField source="message" label="Správa" />
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            Exception
          </Typography>
          <TextField source="exception" emptyText="—" />
        </Box>
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            Properties
          </Typography>
          <TextField source="propertiesJson" emptyText="—" />
        </Box>
      </SimpleShowLayout>
    </Show>
  );
}